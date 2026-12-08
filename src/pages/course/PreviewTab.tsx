import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BookOpenText,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardCheck,
  ClipboardList,
  FastForward,
  FileText,
  Lock,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Assessment, Audience, Chapter, Course, CourseModule, FeedbackForm, FeedbackOwner, FeedbackQuestion } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { liveCourse } from '../../services/course/courseStore';
import { FEEDBACK_POLICY, feedbackFor, ownerKey } from '../../services/course/feedback';
import type { LearnerProgress } from '../../services/course/progressionEngine';
import {
  assessmentEligibility,
  bestScore,
  emptyProgress,
  evaluateCourse,
  hasPassed,
  issuePendingModuleCertificates,
} from '../../services/course/progressionEngine';
import { finalAttemptEligibility, recordFinalAttempt, resolveBand } from '../../services/course/certificateRules';
import { audienceName, formatDate, formatDuration } from '../../services/course/courseValidation';
import type { GradeResult } from '../../services/course/grading';
import { Button } from '../../components/ui/Button';
import { SelectField } from '../../components/ui/SelectField';
import { RichTextView } from '../../components/course/ui/RichTextEditor';
import { NumberField } from '../../components/course/ui/Fields';
import { PageRenderer } from '../../components/course/PageRenderer';
import { AssessmentPlayer } from '../../components/course/AssessmentPlayer';
import { CertificatePreview } from '../../components/course/CertificatePreview';
import { VideoPlayer } from '../../components/course/VideoPlayer';
import { useWorkspace } from './workspaceContext';

type View =
  | { kind: 'intro' }
  | { kind: 'assessment'; assessmentId: string }
  | { kind: 'page'; moduleId: string; chapterId: string; pageId: string }
  | { kind: 'module'; moduleId: string }
  | { kind: 'certificates' }
  | { kind: 'feedback'; owner: FeedbackOwner };

const PREVIEW_LEARNER = 'Preview Learner';

/** Screen 10 - interactive learner-side preview with simulated progress. */
export function PreviewTab() {
  const { course: draftCourse, dirty } = useWorkspace();
  const [source, setSource] = useState<'draft' | 'live'>('draft');
  // Learners see the live version; the admin can also preview the working copy.
  const course = useMemo(() => (source === 'live' ? liveCourse(draftCourse) : draftCourse), [source, draftCourse]);
  const isPublished = draftCourse.status === 'published' && Boolean(draftCourse.liveSnapshot);
  const [progress, setProgress] = useState<LearnerProgress>(emptyProgress);
  const [view, setView] = useState<View>({ kind: 'intro' });
  const [role, setRole] = useState<Audience | ''>(course.audiences[0] ?? '');
  const [attemptKey, setAttemptKey] = useState(0);
  const [lastNote, setLastNote] = useState<string>('');

  const state = useMemo(() => evaluateCourse(course, progress), [course, progress]);
  const audienceRule = course.access.audienceAccess.find((entry) => entry.audience === role);
  const roleAllowed = !course.access.roleBased || (role !== '' && course.audiences.includes(role));
  const certificatesAllowed = audienceRule ? audienceRule.certificateEligible : true;
  const preActive = course.progression.preAssessment !== 'disabled' && Boolean(course.preAssessment?.questions.length);

  // Rules fire on every progress change; module certificates are issued once,
  // and only to roles that are certificate-eligible.
  const commit = (next: LearnerProgress) => setProgress(certificatesAllowed ? issuePendingModuleCertificates(course, next) : next);

  const reset = () => {
    setProgress(emptyProgress());
    setView({ kind: 'intro' });
    setLastNote('');
  };

  const open = (next: View) => {
    setView(next);
    setAttemptKey((k) => k + 1);
    setLastNote('');
  };

  /* --- progress operations ------------------------------------------------ */

  const recordFeedback = (owner: FeedbackOwner, status: 'submitted' | 'skipped') =>
    setProgress((current) => ({ ...current, feedback: { ...current.feedback, [ownerKey(owner)]: status } }));

  const completePage = (pageId: string) => commit({ ...progress, completedPages: { ...progress.completedPages, [pageId]: true } });

  const completeChapter = (chapter: Chapter) =>
    commit({
      ...progress,
      completedPages: { ...progress.completedPages, ...Object.fromEntries(chapter.pages.map((p) => [p.id, true as const])) },
    });

  const recordAttempt = (assessment: Assessment, percent: number): string => {
    const passed = percent >= assessment.passingPercent;
    const attempts = { ...progress.attempts, [assessment.id]: [...(progress.attempts[assessment.id] ?? []), { score: percent, passed, at: new Date().toISOString() }] };
    if (assessment.kind === 'final' && course.certificates.final.enabled) {
      const result = recordFinalAttempt(course.certificates.final, progress.final, percent);
      // Ineligible roles still reach a score band (counts for completion) but receive no certificate.
      commit({ ...progress, attempts, final: certificatesAllowed ? result.state : { ...result.state, issued: progress.final.issued } });
      return certificatesAllowed ? result.outcome.message : `${result.outcome.band?.name ?? 'Result'} reached, but ${audienceName(role as Audience)} learners are not certificate eligible.`;
    }
    commit({ ...progress, attempts });
    return passed ? 'Passed.' : 'Not passed.';
  };

  /* --- outline helpers -------------------------------------------------------- */

  const firstOpenPage = (module: CourseModule) => {
    for (const chapter of module.chapters) {
      const chapterState = state.modules[module.id]?.chapters[chapter.id];
      if (!chapterState?.unlocked) continue;
      const page = chapter.pages.find((p) => !progress.completedPages[p.id] && chapterState.pagesUnlocked[p.id]) ?? chapter.pages[0];
      if (page && !chapterState.complete) return { chapter, page };
    }
    const chapter = module.chapters[0];
    return chapter?.pages[0] ? { chapter, page: chapter.pages[0] } : null;
  };

  const totalPages = course.modules.reduce((sum, m) => sum + m.chapters.reduce((s, c) => s + c.pages.length, 0), 0);
  const donePages = Object.keys(progress.completedPages).length;
  const percent = totalPages ? Math.round((donePages / totalPages) * 100) : 0;

  if (!roleAllowed) {
    return (
      <div className="cm-preview">
        <PreviewControls course={course} role={role} onRole={setRole} onReset={reset} dirty={dirty} percent={0} source={source} onSource={setSource} published={isPublished} />
        <div className="cm-preview__blocked">
          <Lock size={26} aria-hidden="true" />
          <p className="cm-empty__title">Not available for {role ? audienceName(role) : 'this role'}</p>
          <p>Role-based access is on and this course targets {course.audiences.length ? course.audiences.map(audienceName).join(', ') : 'no audience yet'}.</p>
          <Link className="link-button" to={`${COURSES_ROUTE}/${course.id}/publish`}>
            Change access settings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cm-preview">
      <PreviewControls
        course={course}
        role={role}
        onRole={setRole}
        onReset={reset}
        dirty={dirty}
        percent={percent}
        source={source}
        onSource={setSource}
        published={isPublished}
      />

      {!course.access.active ? (
        <p className="cm-callout cm-callout--warning cm-small">
          <Lock size={15} aria-hidden="true" /> The course is inactive, so learners would see everything locked.
        </p>
      ) : null}

      <div className="cm-preview__layout">
        {/* --- Outline --------------------------------------------------- */}
        <nav className="cm-outline" aria-label="Course outline">
          <p className="cm-outline__course">{course.name || 'Untitled course'}</p>
          <div className="cm-outline__progress" aria-label={`${percent}% of pages complete`}>
            <span style={{ width: `${percent}%` }} />
          </div>

          <OutlineItem icon={BookOpenText} label="Welcome" active={view.kind === 'intro'} done={progress.introSeen} onClick={() => open({ kind: 'intro' })} />

          {preActive && course.preAssessment ? (
            <OutlineItem
              icon={ClipboardList}
              label={`${course.preAssessment.title}${course.progression.preAssessment === 'optional' ? ' (optional)' : ''}`}
              active={view.kind === 'assessment' && view.assessmentId === course.preAssessment.id}
              done={Boolean(progress.attempts[course.preAssessment.id]?.length)}
              onClick={() => open({ kind: 'assessment', assessmentId: course.preAssessment!.id })}
            />
          ) : null}

          {course.modules.map((module, index) => {
            const moduleState = state.modules[module.id];
            const locked = !moduleState?.unlocked;
            return (
              <div key={module.id} className={`cm-outline__module${locked ? ' is-locked' : ''}`}>
                <button
                  type="button"
                  className={`cm-outline__module-head${view.kind === 'module' && view.moduleId === module.id ? ' is-active' : ''}`}
                  onClick={() => open({ kind: 'module', moduleId: module.id })}
                >
                  <span className="cm-outline__status">
                    {locked ? (
                      <Lock size={14} aria-label="Locked" />
                    ) : moduleState?.passed ? (
                      <Award size={14} aria-label="Passed" className="is-pass" />
                    ) : moduleState?.completed ? (
                      <CheckCircle2 size={14} aria-label="Completed" className="is-done" />
                    ) : (
                      <Circle size={14} aria-label="In progress" />
                    )}
                  </span>
                  <span className="cm-outline__module-text">
                    <span className="cm-outline__module-index">Module {index + 1}</span>
                    <span className="cm-outline__module-title">{module.title}</span>
                  </span>
                </button>
                {!locked ? (
                  <ul className="cm-outline__chapters">
                    {module.chapters.map((chapter) => {
                      const chapterState = moduleState?.chapters[chapter.id];
                      return (
                        <li key={chapter.id}>
                          <p className={`cm-outline__chapter${chapterState?.unlocked ? '' : ' is-locked'}`}>
                            {chapterState?.complete ? <CheckCircle2 size={12} className="is-done" aria-label="Complete" /> : chapterState?.unlocked ? <Circle size={12} aria-hidden="true" /> : <Lock size={12} aria-label="Locked" />}
                            {chapter.title}
                            {!chapter.settings.required ? <span className="cm-outline__optional">optional</span> : null}
                          </p>
                          <ul>
                            {chapter.pages.map((page) => {
                              const pageUnlocked = chapterState?.pagesUnlocked[page.id];
                              const active = view.kind === 'page' && view.pageId === page.id;
                              return (
                                <li key={page.id}>
                                  <button
                                    type="button"
                                    className={`cm-outline__page${active ? ' is-active' : ''}`}
                                    disabled={!pageUnlocked}
                                    onClick={() => open({ kind: 'page', moduleId: module.id, chapterId: chapter.id, pageId: page.id })}
                                  >
                                    {progress.completedPages[page.id] ? <CheckCircle2 size={12} className="is-done" aria-label="Done" /> : page.kind === 'video' ? <PlayCircle size={12} aria-hidden="true" /> : <FileText size={12} aria-hidden="true" />}
                                    <span>{page.title}</span>
                                  </button>
                                </li>
                              );
                            })}
                            {chapter.assessment && chapter.assessment.questions.length ? (
                              <li>
                                <button
                                  type="button"
                                  className={`cm-outline__page${view.kind === 'assessment' && view.assessmentId === chapter.assessment.id ? ' is-active' : ''}`}
                                  disabled={!chapterState?.contentComplete}
                                  title={chapterState?.contentComplete ? undefined : 'Finish the chapter pages first'}
                                  onClick={() => open({ kind: 'assessment', assessmentId: chapter.assessment!.id })}
                                >
                                  {hasPassed(progress, chapter.assessment.id) ? <CheckCircle2 size={12} className="is-done" aria-label="Passed" /> : <ClipboardCheck size={12} aria-hidden="true" />}
                                  <span>{chapter.assessment.title}</span>
                                </button>
                              </li>
                            ) : null}
                          </ul>
                        </li>
                      );
                    })}
                    {module.postAssessment && module.postAssessment.questions.length ? (
                      <li>
                        <button
                          type="button"
                          className={`cm-outline__page cm-outline__page--assessment${view.kind === 'assessment' && view.assessmentId === module.postAssessment.id ? ' is-active' : ''}`}
                          disabled={!moduleState?.completed}
                          title={moduleState?.completed ? undefined : 'Complete the module chapters first'}
                          onClick={() => open({ kind: 'assessment', assessmentId: module.postAssessment!.id })}
                        >
                          {hasPassed(progress, module.postAssessment.id) ? <CheckCircle2 size={12} className="is-done" aria-label="Passed" /> : <ClipboardCheck size={12} aria-hidden="true" />}
                          <span>{module.postAssessment.title}</span>
                        </button>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="cm-outline__lock-reason">{moduleState?.lockReason}</p>
                )}
              </div>
            );
          })}

          {course.finalAssessment && course.finalAssessment.questions.length ? (
            <OutlineItem
              icon={state.finalAvailable ? Trophy : Lock}
              label={course.finalAssessment.title}
              active={view.kind === 'assessment' && view.assessmentId === course.finalAssessment.id}
              done={progress.final.earnedBandId !== null}
              disabled={!state.finalAvailable}
              hint={state.finalAvailable ? undefined : state.finalLockReason ?? undefined}
              onClick={() => open({ kind: 'assessment', assessmentId: course.finalAssessment!.id })}
            />
          ) : null}

          {course.feedback?.enabled ? (
            <OutlineItem
              icon={MessageSquare}
              label="Course feedback (optional)"
              active={view.kind === 'feedback' && ownerKey(view.owner) === 'course'}
              done={Boolean(progress.feedback[ownerKey({ kind: 'course' })])}
              onClick={() => open({ kind: 'feedback', owner: { kind: 'course' } })}
            />
          ) : null}

          <OutlineItem
            icon={Award}
            label={`Certificates (${progress.moduleCertificates.length + progress.final.issued.length})`}
            active={view.kind === 'certificates'}
            onClick={() => open({ kind: 'certificates' })}
          />
        </nav>

        {/* --- Main ------------------------------------------------------- */}
        <div className="cm-preview__main">
          {state.courseComplete && (progress.final.earnedBandId || !course.finalAssessment?.questions.length) && donePages > 0 ? (
            <div className="cm-callout cm-callout--success">
              <Sparkles size={16} aria-hidden="true" />
              <p className="cm-small">
                <strong>Course complete.</strong> The completion conditions in Progression are met.
              </p>
            </div>
          ) : null}

          {view.kind === 'intro' ? (
            <IntroView
              course={course}
              onStart={() => {
                setProgress({ ...progress, introSeen: true });
                if (preActive && course.preAssessment) open({ kind: 'assessment', assessmentId: course.preAssessment.id });
                else if (course.modules[0]) open({ kind: 'module', moduleId: course.modules[0].id });
              }}
            />
          ) : null}

          {view.kind === 'module'
            ? (() => {
                const module = course.modules.find((m) => m.id === view.moduleId);
                if (!module) return null;
                const moduleState = state.modules[module.id];
                const next = firstOpenPage(module);
                const certificate = progress.moduleCertificates.find((c) => c.moduleId === module.id);
                return (
                  <section className="cm-preview__panel">
                    <p className="cm-eyebrow">Module {course.modules.indexOf(module) + 1}</p>
                    <h2 className="cm-preview__title">{module.title}</h2>
                    {module.description ? <p className="cm-muted">{module.description}</p> : null}
                    {!moduleState?.unlocked ? (
                      <LockedPanel reason={moduleState?.lockReason ?? 'Locked.'} />
                    ) : (
                      <>
                        <ul className="cm-module-facts">
                          <li>
                            {moduleState.completedChapters}/{module.chapters.length} chapters complete
                          </li>
                          {module.postAssessment ? (
                            <li>
                              Post-assessment: {bestScore(progress, module.postAssessment.id) === null ? 'not attempted' : `best ${bestScore(progress, module.postAssessment.id)}%`} (pass {module.postAssessment.passingPercent}%)
                            </li>
                          ) : null}
                          <li>Status: {moduleState.passed ? 'Passed' : moduleState.completed ? 'Completed' : 'In progress'}</li>
                        </ul>
                        {certificate ? (
                          <p className="cm-callout cm-callout--success cm-small">
                            <Award size={15} aria-hidden="true" /> Module certificate issued · {certificate.certificateId}
                          </p>
                        ) : null}
                        {module.feedback?.enabled ? (
                          <FeedbackLink owner={{ kind: 'module', moduleId: module.id }} label="Share feedback on this module (optional)" progress={progress} onOpen={(owner) => open({ kind: 'feedback', owner })} />
                        ) : null}
                        <div className="cm-row">
                          {next ? (
                            <Button onClick={() => open({ kind: 'page', moduleId: module.id, chapterId: next.chapter.id, pageId: next.page.id })}>
                              {moduleState.completedChapters ? 'Continue' : 'Start module'}
                              <ChevronRight size={16} aria-hidden="true" />
                            </Button>
                          ) : null}
                          {module.postAssessment?.questions.length && moduleState.completed ? (
                            <Button variant="secondary" onClick={() => open({ kind: 'assessment', assessmentId: module.postAssessment!.id })}>
                              Take the module quiz
                            </Button>
                          ) : null}
                        </div>
                        <AdminShortcut>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() =>
                              commit({
                                ...progress,
                                completedPages: {
                                  ...progress.completedPages,
                                  ...Object.fromEntries(module.chapters.flatMap((c) => c.pages.map((p) => [p.id, true as const]))),
                                },
                              })
                            }
                          >
                            <FastForward size={13} aria-hidden="true" /> Complete every page in this module
                          </button>
                        </AdminShortcut>
                      </>
                    )}
                  </section>
                );
              })()
            : null}

          {view.kind === 'page'
            ? (() => {
                const module = course.modules.find((m) => m.id === view.moduleId);
                const chapter = module?.chapters.find((c) => c.id === view.chapterId);
                const page = chapter?.pages.find((p) => p.id === view.pageId);
                if (!module || !chapter || !page) return <p className="cm-muted">This page no longer exists.</p>;
                const index = chapter.pages.indexOf(page);
                const nextPage = chapter.pages[index + 1];
                const done = Boolean(progress.completedPages[page.id]);
                const unlocked = state.modules[module.id]?.chapters[chapter.id]?.pagesUnlocked[page.id];
                return (
                  <section className="cm-preview__panel">
                    <p className="cm-eyebrow">
                      {module.title} · {chapter.title} · Page {index + 1} of {chapter.pages.length}
                    </p>
                    {!unlocked ? (
                      <LockedPanel reason="Complete the previous page first." />
                    ) : (
                      <>
                        <PageRenderer page={page} />
                        <footer className="cm-preview__page-foot">
                          {done ? (
                            <span className="cm-done-tag">
                              <CheckCircle2 size={15} aria-hidden="true" /> Completed
                            </span>
                          ) : (
                            <span />
                          )}
                          <Button
                            onClick={() => {
                              if (!done) completePage(page.id);
                              if (nextPage) open({ kind: 'page', moduleId: module.id, chapterId: chapter.id, pageId: nextPage.id });
                              else if (chapter.assessment?.questions.length) open({ kind: 'assessment', assessmentId: chapter.assessment.id });
                              else open({ kind: 'module', moduleId: module.id });
                            }}
                          >
                            {done ? 'Next' : 'Mark complete and continue'}
                            <ChevronRight size={16} aria-hidden="true" />
                          </Button>
                        </footer>
                        {chapter.feedback?.enabled && !nextPage ? (
                          <FeedbackLink owner={{ kind: 'chapter', chapterId: chapter.id }} label="Share feedback on this chapter (optional)" progress={progress} onOpen={(owner) => open({ kind: 'feedback', owner })} />
                        ) : null}
                        <AdminShortcut>
                          <button type="button" className="link-button" onClick={() => completeChapter(chapter)}>
                            <FastForward size={13} aria-hidden="true" /> Complete this whole chapter
                          </button>
                        </AdminShortcut>
                      </>
                    )}
                  </section>
                );
              })()
            : null}

          {view.kind === 'assessment'
            ? (() => {
                const assessment = [course.preAssessment, course.finalAssessment, ...course.modules.flatMap((m) => [m.postAssessment, ...m.chapters.map((c) => c.assessment)])].find(
                  (a) => a?.id === view.assessmentId,
                );
                if (!assessment) return <p className="cm-muted">This assessment no longer exists.</p>;
                return (
                  <AssessmentView
                    key={`${assessment.id}-${attemptKey}`}
                    course={course}
                    assessment={assessment}
                    progress={progress}
                    finalLocked={assessment.kind === 'final' && !state.finalAvailable ? state.finalLockReason : null}
                    lastNote={lastNote}
                    onRecord={(percent) => {
                      const note = recordAttempt(assessment, percent);
                      setLastNote(note);
                      return note;
                    }}
                    onRetry={() => {
                      setAttemptKey((k) => k + 1);
                      setLastNote('');
                    }}
                    onSkipDelay={() => {
                      const attempts = progress.attempts[assessment.id] ?? [];
                      const shifted = attempts.map((a) => ({ ...a, at: new Date(new Date(a.at).getTime() - assessment.retryDelayHours * 3_600_000).toISOString() }));
                      setProgress({ ...progress, attempts: { ...progress.attempts, [assessment.id]: shifted } });
                    }}
                  />
                );
              })()
            : null}

          {view.kind === 'feedback' ? <FeedbackView course={course} owner={view.owner} progress={progress} onRecord={recordFeedback} /> : null}

          {view.kind === 'certificates' ? <CertificatesView course={course} progress={progress} certificatesAllowed={certificatesAllowed} role={role} /> : null}

          {state.firedRuleIds.length ? (
            <details className="cm-rule-log">
              <summary>
                <Zap size={14} aria-hidden="true" /> {state.firedRuleIds.length} progression rule{state.firedRuleIds.length === 1 ? '' : 's'} fired
              </summary>
              <ul>
                {course.progression.rules
                  .filter((rule) => state.firedRuleIds.includes(rule.id))
                  .map((rule) => (
                    <li key={rule.id}>{rule.name}</li>
                  ))}
              </ul>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* --- Pieces ------------------------------------------------------------------ */

function PreviewControls({
  course,
  role,
  onRole,
  onReset,
  dirty,
  percent,
  source,
  onSource,
  published,
}: {
  course: Course;
  role: Audience | '';
  onRole: (role: Audience | '') => void;
  onReset: () => void;
  dirty: boolean;
  percent: number;
  source: 'draft' | 'live';
  onSource: (source: 'draft' | 'live') => void;
  published: boolean;
}) {
  const roles = (course.audiences.length ? course.audiences : (['special_educator', 'teacher', 'parent'] as Audience[])).map((id) => ({ id, name: audienceName(id) }));
  const allRoles = (['special_educator', 'teacher', 'parent'] as Audience[]).map((id) => ({
    id,
    name: `${audienceName(id)}${course.audiences.includes(id) ? '' : ' (not targeted)'}`,
  }));
  return (
    <div className="cm-preview__controls">
      <div className="cm-preview__controls-text">
        <p className="cm-eyebrow">Learner preview</p>
        <p className="cm-small cm-muted">
          {source === 'live' ? `Showing the live version ${course.version}.` : dirty ? 'Showing your working copy, including unsaved changes.' : 'Showing your working copy.'}{' '}
          Nothing is saved. {percent}% of pages complete.
        </p>
      </div>
      {published ? (
        <SelectField
          label="Version"
          className="cm-filter"
          value={source}
          options={[
            { id: 'draft', name: 'Working copy (draft)' },
            { id: 'live', name: 'Live version' },
          ]}
          onChange={(value) => onSource((value || 'draft') as 'draft' | 'live')}
        />
      ) : null}
      <SelectField label="View as" className="cm-filter" value={role} options={course.access.roleBased ? allRoles : roles} onChange={(value) => onRole(value as Audience | '')} />
      <Button variant="secondary" icon={<RotateCcw size={15} aria-hidden="true" />} onClick={onReset}>
        Reset progress
      </Button>
    </div>
  );
}

/** Link that opens an optional feedback form. Shows whether it was submitted or skipped. */
function FeedbackLink({
  owner,
  label,
  progress,
  onOpen,
}: {
  owner: FeedbackOwner;
  label: string;
  progress: LearnerProgress;
  onOpen: (owner: FeedbackOwner) => void;
}) {
  const status = progress.feedback[ownerKey(owner)];
  return (
    <div className="cm-feedback-link">
      <MessageSquare size={15} aria-hidden="true" />
      <span className="cm-small">{label}</span>
      {status ? (
        <span className="cm-pill">{status === 'submitted' ? 'Submitted' : 'Skipped'}</span>
      ) : null}
      <button type="button" className="link-button" onClick={() => onOpen(owner)}>
        {status ? 'Open again' : 'Open feedback'}
      </button>
    </div>
  );
}

/** One optional feedback form. Submitting or skipping never blocks anything. */
function FeedbackView({
  course,
  owner,
  progress,
  onRecord,
}: {
  course: Course;
  owner: FeedbackOwner;
  progress: LearnerProgress;
  onRecord: (owner: FeedbackOwner, status: 'submitted' | 'skipped') => void;
}) {
  const form: FeedbackForm | null = feedbackFor(course, owner);
  const status = progress.feedback[ownerKey(owner)];
  const [answers, setAnswers] = useState<Record<string, string>>({});

  if (!form || !form.enabled) {
    return (
      <section className="cm-preview__panel">
        <p className="cm-muted">There is no feedback here.</p>
      </section>
    );
  }

  const setAnswer = (question: FeedbackQuestion, value: string) => setAnswers((current) => ({ ...current, [question.id]: value }));

  return (
    <section className="cm-preview__panel cm-feedback-panel" aria-labelledby="feedback-title">
      <p className="cm-eyebrow">Optional</p>
      <h2 className="cm-preview__title" id="feedback-title">
        {form.title || 'Your feedback'}
      </h2>
      {form.intro ? <p className="cm-muted">{form.intro}</p> : null}
      <p className="cm-small cm-muted">{FEEDBACK_POLICY}</p>

      {status ? (
        <div className="cm-callout cm-callout--success cm-small">
          <CheckCircle2 size={15} aria-hidden="true" /> {status === 'submitted' ? 'Thank you. Your feedback was recorded.' : 'Skipped. That is fine.'}
        </div>
      ) : null}

      <ol className="cm-feedback-questions">
        {form.questions.map((question, index) => (
          <li key={question.id}>
            <fieldset disabled={Boolean(status)}>
              <legend className="cm-player__q-text">
                <span className="cm-player__q-index">{index + 1}.</span> {question.text || 'Question'}
              </legend>
              {question.type === 'rating' ? (
                <div className="cm-rating" role="radiogroup" aria-label={question.text}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={answers[question.id] === String(value)}
                      className={`cm-rating__star${Number(answers[question.id]) >= value ? ' is-on' : ''}`}
                      onClick={() => setAnswer(question, String(value))}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              ) : null}
              {question.type === 'single' ? (
                <div className="cm-player__options">
                  {question.options.filter((o) => o.trim()).map((option) => (
                    <label key={option} className={`cm-player__option${answers[question.id] === option ? ' is-picked' : ''}`}>
                      <input type="radio" name={`fb-${question.id}`} checked={answers[question.id] === option} onChange={() => setAnswer(question, option)} />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              ) : null}
              {question.type === 'yes_no' ? (
                <div className="cm-player__options">
                  {['Yes', 'No'].map((option) => (
                    <label key={option} className={`cm-player__option${answers[question.id] === option ? ' is-picked' : ''}`}>
                      <input type="radio" name={`fb-${question.id}`} checked={answers[question.id] === option} onChange={() => setAnswer(question, option)} />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              ) : null}
              {question.type === 'short_text' ? (
                <input className="text-input" value={answers[question.id] ?? ''} onChange={(event) => setAnswer(question, event.target.value)} aria-label={question.text} />
              ) : null}
              {question.type === 'long_text' ? (
                <textarea className="text-input cm-textarea" rows={5} value={answers[question.id] ?? ''} onChange={(event) => setAnswer(question, event.target.value)} aria-label={question.text} />
              ) : null}
            </fieldset>
          </li>
        ))}
      </ol>

      {!status ? (
        <div className="cm-row">
          <Button onClick={() => onRecord(owner, 'submitted')}>Submit feedback</Button>
          <Button variant="secondary" onClick={() => onRecord(owner, 'skipped')}>
            Skip
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function OutlineItem({
  icon: Icon,
  label,
  active,
  done,
  disabled,
  hint,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  done?: boolean;
  disabled?: boolean;
  hint?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`cm-outline__item${active ? ' is-active' : ''}${disabled ? ' is-locked' : ''}`} onClick={onClick} title={hint}>
      <span className="cm-outline__status">{done ? <CheckCircle2 size={14} className="is-done" aria-label="Done" /> : <Icon size={14} aria-hidden="true" />}</span>
      <span>{label}</span>
    </button>
  );
}

function LockedPanel({ reason }: { reason: string }) {
  return (
    <div className="cm-locked">
      <Lock size={22} aria-hidden="true" />
      <p>{reason}</p>
    </div>
  );
}

function AdminShortcut({ children }: { children: ReactNode }) {
  return (
    <div className="cm-admin-shortcut">
      <span className="cm-admin-shortcut__tag">Admin shortcut</span>
      {children}
    </div>
  );
}

function IntroView({ course, onStart }: { course: Course; onStart: () => void }) {
  const intro = course.introduction;
  return (
    <section className="cm-preview__panel">
      {intro.media.kind === 'image' && intro.media.url ? <img src={intro.media.url} alt="" className="cm-intro-preview__media" /> : null}
      {intro.media.kind === 'video' && intro.media.url ? <VideoPlayer url={intro.media.url} title="Introduction video" /> : null}
      <h2 className="cm-preview__title">{intro.title}</h2>
      {intro.bodyHtml ? <RichTextView html={intro.bodyHtml} /> : null}
      {intro.overview ? <p className="cm-intro-preview__overview">{intro.overview}</p> : null}
      <div className="cm-intro-grid">
        <IntroList title="You will learn" items={intro.objectives} />
        <IntroList title="By the end you can" items={intro.outcomes} />
        <IntroList title="You will need" items={intro.resources} />
        <div>
          <p className="cm-intro-preview__list-title">Duration</p>
          <p>{intro.durationLabel || formatDuration(course.durationMinutes)}</p>
        </div>
      </div>
      <Button onClick={onStart}>
        Start course <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </section>
  );
}

function IntroList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="cm-intro-preview__list-title">{title}</p>
      <ul className="cm-intro-preview__bullets">
        {items.map((item, index) => (
          <li key={`${index}-${item}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function AssessmentView({
  course,
  assessment,
  progress,
  finalLocked,
  lastNote,
  onRecord,
  onRetry,
  onSkipDelay,
}: {
  course: Course;
  assessment: Assessment;
  progress: LearnerProgress;
  finalLocked: string | null;
  lastNote: string;
  onRecord: (percent: number) => string;
  onRetry: () => void;
  onSkipDelay: () => void;
}) {
  const [simScore, setSimScore] = useState<number | null>(assessment.passingPercent || 60);
  const [submitted, setSubmitted] = useState(false);
  /** Score entered through the admin shortcut (shown instead of the question form). */
  const [recorded, setRecorded] = useState<number | null>(null);
  const attempts = progress.attempts[assessment.id] ?? [];
  const isFinal = assessment.kind === 'final';
  const eligibility = isFinal
    ? course.certificates.final.enabled
      ? finalAttemptEligibility(course.certificates.final, progress.final)
      : { allowed: true, reason: '', mode: null }
    : assessmentEligibility(assessment, progress);
  const isLastAttempt = !isFinal && assessment.maxAttempts !== null && attempts.length + 1 >= assessment.maxAttempts;
  const availableAt = 'availableAt' in eligibility ? eligibility.availableAt : undefined;

  if (finalLocked) {
    return (
      <section className="cm-preview__panel">
        <h2 className="cm-preview__title">{assessment.title}</h2>
        <LockedPanel reason={finalLocked} />
      </section>
    );
  }

  const band = isFinal && bestScore(progress, assessment.id) !== null ? resolveBand(course.certificates.final.bands, bestScore(progress, assessment.id) ?? 0) : null;

  return (
    <section className="cm-preview__panel">
      {attempts.length ? (
        <div className="cm-attempts">
          <p className="cm-eyebrow">Previous attempts</p>
          <ol>
            {attempts.map((attempt, index) => (
              <li key={attempt.at + index} className={attempt.passed ? 'is-pass' : 'is-fail'}>
                #{index + 1}: {attempt.score}% · {attempt.passed ? 'passed' : 'not passed'}
              </li>
            ))}
          </ol>
          {band && isFinal ? <p className="cm-small">Best score band: {band.name}</p> : null}
        </div>
      ) : null}

      {recorded !== null ? (
        <div className={`cm-result ${recorded >= assessment.passingPercent ? 'is-pass' : 'is-fail'}`} role="status">
          {recorded >= assessment.passingPercent ? <CheckCircle2 size={22} aria-hidden="true" /> : <XCircle size={22} aria-hidden="true" />}
          <div>
            <p className="cm-result__score">
              {recorded}% <span>(recorded by admin shortcut)</span>
            </p>
            <p>{recorded >= assessment.passingPercent ? assessment.feedback.passMessage : assessment.feedback.failMessage}</p>
            {lastNote ? <p className="cm-result__note">{lastNote}</p> : null}
          </div>
          <Button variant="secondary" className="cm-btn-sm" icon={<RotateCcw size={14} aria-hidden="true" />} onClick={onRetry}>
            Back to attempt options
          </Button>
        </div>
      ) : eligibility.allowed || submitted ? (
        <AssessmentPlayer
          assessment={assessment}
          isLastAttempt={isLastAttempt}
          resultNote={submitted ? lastNote : undefined}
          onSubmit={(result: GradeResult) => {
            setSubmitted(true);
            onRecord(result.percent);
          }}
          onRetry={submitted ? onRetry : undefined}
          retryLabel="Back to attempt options"
        />
      ) : (
        <div className="cm-locked">
          <Lock size={22} aria-hidden="true" />
          <p>{eligibility.reason}</p>
          {availableAt ? (
            <>
              <p className="cm-small cm-muted">Opens {new Date(availableAt).toLocaleString('en-IN')}</p>
              <AdminShortcut>
                <button type="button" className="link-button" onClick={onSkipDelay}>
                  <FastForward size={13} aria-hidden="true" /> Skip the waiting period
                </button>
              </AdminShortcut>
            </>
          ) : null}
        </div>
      )}

      {eligibility.allowed && !submitted ? (
        <>
          {eligibility.reason ? <p className="cm-small cm-muted">{eligibility.reason}</p> : null}
          <AdminShortcut>
            <div className="cm-sim-score">
              <NumberField label="Record a score without answering" value={simScore} min={0} max={100} step={0.5} suffix="%" onChange={setSimScore} />
              <Button
                variant="secondary"
                className="cm-btn-sm"
                disabled={simScore === null}
                onClick={() => {
                  const score = Math.max(0, Math.min(100, simScore ?? 0));
                  setSubmitted(true);
                  setRecorded(score);
                  onRecord(score);
                }}
              >
                Record score
              </Button>
            </div>
          </AdminShortcut>
        </>
      ) : null}
    </section>
  );
}

function CertificatesView({ course, progress, certificatesAllowed, role }: { course: Course; progress: LearnerProgress; certificatesAllowed: boolean; role: Audience | '' }) {
  const moduleSettings = course.certificates.module;
  const finalBands = course.certificates.final.bands;
  const issued = progress.final.issued;
  const current = issued[issued.length - 1];
  return (
    <section className="cm-preview__panel">
      <h2 className="cm-preview__title">My certificates</h2>
      {!certificatesAllowed ? (
        <p className="cm-callout cm-callout--warning cm-small">Certificates are switched off for {role ? audienceName(role) : 'this role'} in Access settings.</p>
      ) : null}
      {progress.moduleCertificates.length === 0 && issued.length === 0 ? <p className="cm-muted">No certificates yet. Pass a module assessment or the final assessment to earn one.</p> : null}

      {issued.length ? (
        <div className="cm-stack">
          <p className="cm-eyebrow">Course certificate</p>
          {current ? (
            (() => {
              const band = finalBands.find((b) => b.id === current.bandId);
              return band ? (
                <CertificatePreview
                  template={band.template}
                  heading={band.name}
                  description="has successfully completed the course"
                  courseName={course.name}
                  learnerName={PREVIEW_LEARNER}
                  achievement={`Final score ${current.score}%`}
                  date={formatDate(current.issuedAt)}
                  certificateId={current.certificateId}
                />
              ) : null;
            })()
          ) : null}
          {issued.length > 1 ? <p className="cm-small cm-muted">Earlier certificate(s) kept on record: {issued.slice(0, -1).map((c) => `${c.bandName} (${c.certificateId})`).join(', ')}</p> : null}
        </div>
      ) : null}

      {progress.moduleCertificates.length ? (
        <div className="cm-stack">
          <p className="cm-eyebrow">Module certificates</p>
          <div className="cm-cert-grid">
            {progress.moduleCertificates.map((certificate) => {
              const module = course.modules.find((m) => m.id === certificate.moduleId);
              return (
                <CertificatePreview
                  key={certificate.certificateId}
                  compact
                  template={moduleSettings.template}
                  heading={moduleSettings.title}
                  description={moduleSettings.description}
                  courseName={course.name}
                  achievement={moduleSettings.showModuleName ? module?.title : undefined}
                  learnerName={moduleSettings.showLearnerName ? PREVIEW_LEARNER : undefined}
                  date={moduleSettings.showCompletionDate ? formatDate(certificate.issuedAt) : undefined}
                  certificateId={moduleSettings.showCertificateId ? certificate.certificateId : undefined}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
