import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpenText,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Eye,
  FileText,
  GripVertical,
  Layers,
  MessageSquare,
  PenSquare,
  PlayCircle,
  Plus,
  Settings2,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { Assessment, Chapter, ContentPage, Course, CourseModule, ModuleCertRule } from '../../types/course';
import { MODULE_CERT_RULE_LABEL } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { cloneChapter, cloneModule, createAssessment, createChapter, createModule, createPage } from '../../services/course/factories';
import { updateChapter, updateModule } from '../../services/course/courseMutations';
import { assessmentMarks, feedbackOwnerPath, formatDuration } from '../../services/course/courseValidation';
import { FEEDBACK_POLICY } from '../../services/course/feedback';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { ActionMenu } from '../../components/course/ui/ActionMenu';
import type { ActionMenuItem } from '../../components/course/ui/ActionMenu';
import { ConfirmDialog, Modal } from '../../components/course/ui/Modal';
import { NumberField, TextAreaField, Toggle } from '../../components/course/ui/Fields';
import { moveItem, useDragReorder } from '../../components/course/ui/useDragReorder';
import { PageRenderer } from '../../components/course/PageRenderer';
import { PageIntro } from '../../components/course/StepIntro';
import { useWorkspace } from './workspaceContext';

type DragHandle = ReturnType<ReturnType<typeof useDragReorder>['handleProps']>;

type PendingDelete = { kind: 'module'; module: CourseModule } | { kind: 'chapter'; module: CourseModule; chapter: Chapter } | null;

/** BRD 4.2 / section 5 - the course builder: welcome page, modules, chapters, pages, quizzes and feedback. */
export function StructureTab() {
  const { course, update } = useWorkspace();
  const base = `${COURSES_ROUTE}/${course.id}`;
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [editingModule, setEditingModule] = useState<CourseModule | null>(null);
  const [editingChapter, setEditingChapter] = useState<{ moduleId: string; chapter: Chapter } | null>(null);
  const [previewPage, setPreviewPage] = useState<ContentPage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const moduleDrag = useDragReorder('module', (from, to) => update((c) => ({ ...c, modules: moveItem(c.modules, from, to) })));

  const addModule = () => update((c) => ({ ...c, modules: [...c.modules, createModule(c.modules.length + 1)] }));

  const totals = {
    chapters: course.modules.reduce((sum, m) => sum + m.chapters.length, 0),
    pages: course.modules.reduce((sum, m) => sum + m.chapters.reduce((s, ch) => s + ch.pages.length, 0), 0),
    quizzes:
      (course.preAssessment ? 1 : 0) +
      (course.finalAssessment ? 1 : 0) +
      course.modules.reduce((sum, m) => sum + (m.postAssessment ? 1 : 0) + m.chapters.filter((c) => c.assessment).length, 0),
    minutes: course.modules.reduce((sum, m) => sum + m.chapters.reduce((s, c) => s + (c.settings.estimatedMinutes || 0), 0), 0),
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind === 'module') {
      update((c) => ({ ...c, modules: c.modules.filter((m) => m.id !== pendingDelete.module.id) }));
    } else {
      update((c) => updateModule(c, pendingDelete.module.id, (m) => ({ ...m, chapters: m.chapters.filter((ch) => ch.id !== pendingDelete.chapter.id) })));
    }
    setPendingDelete(null);
  };

  const toggleCollapsed = (moduleId: string) =>
    setCollapsed((current) => (current.includes(moduleId) ? current.filter((id) => id !== moduleId) : [...current, moduleId]));

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course builder"
        title="Build the course"
        text={
          <>
            Work from the top down: a <strong>welcome page</strong>, then <strong>modules</strong> (big topics), <strong>chapters</strong> inside them, and{' '}
            <strong>pages</strong> with text, video or files. Add <strong>quizzes</strong> and <strong>feedback</strong> wherever you need them. Drag{' '}
            <GripVertical size={13} className="cm-inline-icon" aria-label="the handle" /> to change the order.
          </>
        }
      />

      <div className="cm-split">
        <div className="cm-split__main">
          <section className="cm-card cm-tree" aria-labelledby="outline-title">
            <header className="cm-card__head">
              <div>
                <h2 className="cm-card__title" id="outline-title">
                  Course outline
                </h2>
                <p className="cm-card__description">Learners go through it from top to bottom.</p>
              </div>
              <Button icon={<Plus size={16} aria-hidden="true" />} onClick={addModule}>
                Add module
              </Button>
            </header>

            <div className="cm-tree__body">
              <FixedNode
                icon={BookOpenText}
                tone="intro"
                title="Welcome page"
                meta={course.introduction.title || 'Not written yet'}
                action={
                  <Link className="btn btn--secondary cm-btn-sm" to={`${base}/builder/welcome`}>
                    <PenSquare size={14} aria-hidden="true" />
                    <span>Edit</span>
                  </Link>
                }
              />

              <AssessmentNode
                icon={ClipboardList}
                title="Starting quiz"
                hint="Optional check of what learners already know"
                assessment={course.preAssessment}
                badge={course.progression.preAssessment === 'disabled' ? 'Off' : course.progression.preAssessment === 'required' ? 'Must pass' : 'Diagnostic'}
                editTo={course.preAssessment ? `${base}/builder/assessments/${course.preAssessment.id}` : ''}
                onAdd={() =>
                  update((c) => ({
                    ...c,
                    preAssessment: createAssessment('pre'),
                    progression: { ...c.progression, preAssessment: c.progression.preAssessment === 'disabled' ? 'optional' : c.progression.preAssessment },
                  }))
                }
                onRemove={() => update((c) => ({ ...c, preAssessment: null, progression: { ...c.progression, preAssessment: 'disabled' } }))}
              />

              {course.modules.length === 0 ? (
                <div className="cm-tree__empty">
                  <Layers size={24} aria-hidden="true" />
                  <p className="cm-empty__title">Start with your first module</p>
                  <p>A module is a big topic, for example "Understanding inclusion". It starts with one chapter.</p>
                  <Button icon={<Plus size={16} aria-hidden="true" />} onClick={addModule}>
                    Add the first module
                  </Button>
                </div>
              ) : (
                <ol className="cm-tree__modules" aria-label="Modules">
                  {course.modules.map((module, index) => (
                    <li key={module.id} className="cm-module" {...moduleDrag.itemProps(index)}>
                      <ModuleNode
                        module={module}
                        index={index}
                        count={course.modules.length}
                        course={course}
                        base={base}
                        expanded={!collapsed.includes(module.id)}
                        onToggle={() => toggleCollapsed(module.id)}
                        handleProps={moduleDrag.handleProps(index)}
                        onEdit={() => setEditingModule(module)}
                        onEditChapter={(chapter) => setEditingChapter({ moduleId: module.id, chapter })}
                        onDelete={() => setPendingDelete({ kind: 'module', module })}
                        onDeleteChapter={(chapter) => setPendingDelete({ kind: 'chapter', module, chapter })}
                        onPreviewPage={setPreviewPage}
                      />
                    </li>
                  ))}
                </ol>
              )}

              {course.modules.length > 0 ? (
                <button type="button" className="cm-tree__add-module" onClick={addModule}>
                  <Plus size={16} aria-hidden="true" />
                  Add another module
                </button>
              ) : null}

              <AssessmentNode
                icon={Trophy}
                title="Final exam"
                hint="Decides the course certificate"
                assessment={course.finalAssessment}
                badge={course.progression.completion.requireFinalAssessmentPass ? 'Required to finish' : 'Optional'}
                editTo={course.finalAssessment ? `${base}/builder/assessments/${course.finalAssessment.id}` : ''}
                onAdd={() => update((c) => ({ ...c, finalAssessment: createAssessment('final') }))}
                onRemove={() => update((c) => ({ ...c, finalAssessment: null }))}
              />

              <FeedbackNode
                title="Course feedback"
                enabled={Boolean(course.feedback?.enabled)}
                questions={course.feedback?.questions.length ?? null}
                to={`${base}/${feedbackOwnerPath({ kind: 'course' })}`}
              />
            </div>
          </section>
        </div>

        <aside className="cm-split__side" aria-label="Outline summary">
          <div className="cm-sticky cm-stack">
            <section className="cm-card">
              <div className="cm-card__body">
                <p className="cm-eyebrow">This course has</p>
                <dl className="cm-stats">
                  <div>
                    <dt>Modules</dt>
                    <dd>{course.modules.length}</dd>
                  </div>
                  <div>
                    <dt>Chapters</dt>
                    <dd>{totals.chapters}</dd>
                  </div>
                  <div>
                    <dt>Pages</dt>
                    <dd>{totals.pages}</dd>
                  </div>
                  <div>
                    <dt>Quizzes</dt>
                    <dd>{totals.quizzes}</dd>
                  </div>
                </dl>
                <p className="cm-small cm-muted">About {formatDuration(totals.minutes)} of chapter time</p>
              </div>
            </section>
            <div className="cm-callout">
              <MessageSquare size={16} aria-hidden="true" />
              <div className="cm-small">
                <p className="cm-callout__title">Feedback</p>
                <p>{FEEDBACK_POLICY}</p>
              </div>
            </div>
            <div className="cm-callout">
              <Layers size={16} aria-hidden="true" />
              <div className="cm-small">
                <p className="cm-callout__title">Good to know</p>
                <ul>
                  <li>Click a chapter name to write its pages.</li>
                  <li>A module can have a quiz. Use its menu to add one.</li>
                  <li>Pass marks, unlocking and certificates are set in Course settings.</li>
                </ul>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {editingModule ? (
        <ModuleSettingsModal
          module={editingModule}
          onClose={() => setEditingModule(null)}
          onSave={(next) => {
            update((c) => updateModule(c, next.id, () => next));
            setEditingModule(null);
          }}
        />
      ) : null}
      {editingChapter ? (
        <ChapterSettingsModal
          chapter={editingChapter.chapter}
          onClose={() => setEditingChapter(null)}
          onSave={(next) => {
            update((c) => updateChapter(c, editingChapter.moduleId, next.id, () => next));
            setEditingChapter(null);
          }}
        />
      ) : null}
      <Modal open={previewPage !== null} title="Page preview" description="This is how learners see the page." onClose={() => setPreviewPage(null)} size="lg">
        {previewPage ? <PageRenderer page={previewPage} /> : null}
      </Modal>
      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'module' ? 'Delete this module?' : 'Delete this chapter?'}
        message={
          pendingDelete?.kind === 'module' ? (
            <>
              <strong>{pendingDelete.module.title}</strong> with its {pendingDelete.module.chapters.length} chapter(s), pages and quiz will be removed.
            </>
          ) : pendingDelete?.kind === 'chapter' ? (
            <>
              <strong>{pendingDelete.chapter.title}</strong> with its {pendingDelete.chapter.pages.length} page(s){pendingDelete.chapter.assessment ? ' and quiz' : ''} will be removed.
            </>
          ) : null
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

/* --- Fixed course-level rows ----------------------------------------------- */

function FixedNode({ icon: Icon, tone, title, meta, action }: { icon: LucideIcon; tone: 'intro' | 'feedback'; title: string; meta: string; action: ReactNode }) {
  return (
    <div className={`cm-node cm-node--${tone}`}>
      <span className="cm-node__icon" aria-hidden="true">
        <Icon size={17} />
      </span>
      <div className="cm-node__text">
        <p className="cm-node__title">{title}</p>
        <p className="cm-node__meta">{meta}</p>
      </div>
      <div className="cm-node__actions">{action}</div>
    </div>
  );
}

function FeedbackNode({ title, enabled, questions, to }: { title: string; enabled: boolean; questions: number | null; to: string }) {
  const meta =
    questions === null ? 'Not added. Optional, learners can skip it.' : `${enabled ? 'On' : 'Off'} · ${questions} question${questions === 1 ? '' : 's'} · optional`;
  return (
    <div className="cm-node cm-node--feedback">
      <span className="cm-node__icon" aria-hidden="true">
        <MessageSquare size={17} />
      </span>
      <div className="cm-node__text">
        <p className="cm-node__title">{title}</p>
        <p className="cm-node__meta">{meta}</p>
      </div>
      <div className="cm-node__actions">
        <Link className="btn btn--secondary cm-btn-sm" to={to}>
          <span>{questions === null ? 'Add feedback' : 'Edit feedback'}</span>
        </Link>
      </div>
    </div>
  );
}

/* --- Quizzes ----------------------------------------------------------------- */

function assessmentMeta(assessment: Assessment): string {
  const marks = assessmentMarks(assessment);
  return `${assessment.questions.length} question${assessment.questions.length === 1 ? '' : 's'} · ${marks} mark${marks === 1 ? '' : 's'} · pass ${assessment.passingPercent}%`;
}

function AssessmentNode({
  icon,
  title,
  hint,
  assessment,
  badge,
  editTo,
  onAdd,
  onRemove,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  assessment: Assessment | null;
  badge?: string;
  editTo: string;
  onAdd: () => void;
  onRemove: () => void;
  compact?: boolean;
}) {
  const Icon = icon;
  if (!assessment) {
    return (
      <div className={`cm-node cm-node--assessment is-muted${compact ? ' cm-node--compact' : ''}`}>
        <span className="cm-node__icon" aria-hidden="true">
          <Icon size={compact ? 15 : 17} />
        </span>
        <div className="cm-node__text">
          <p className="cm-node__title">{title}</p>
          <p className="cm-node__meta">{hint ? `${hint} · not added` : 'Not added'}</p>
        </div>
        <div className="cm-node__actions">
          <button type="button" className="btn btn--secondary cm-btn-sm" onClick={onAdd}>
            <Plus size={14} aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>
    );
  }
  const empty = assessment.questions.length === 0;
  return (
    <div className={`cm-node cm-node--assessment${compact ? ' cm-node--compact' : ''}`}>
      <span className="cm-node__icon" aria-hidden="true">
        <Icon size={compact ? 15 : 17} />
      </span>
      <div className="cm-node__text">
        <p className="cm-node__title">
          {compact ? assessment.title || title : title}
          {badge ? <span className="cm-pill">{badge}</span> : null}
        </p>
        <p className={`cm-node__meta${empty ? ' is-warning' : ''}`}>{empty ? 'No questions yet' : assessmentMeta(assessment)}</p>
      </div>
      <div className="cm-node__actions">
        <Link className="btn btn--secondary cm-btn-sm" to={editTo}>
          <PenSquare size={14} aria-hidden="true" />
          <span>{empty ? 'Add questions' : 'Edit'}</span>
        </Link>
        <ActionMenu label={`${title} actions`} items={[{ id: 'remove', label: 'Remove quiz', icon: Trash2, tone: 'danger', onSelect: onRemove }]} />
      </div>
    </div>
  );
}

/* --- Module ---------------------------------------------------------------------- */

interface ModuleNodeProps {
  module: CourseModule;
  index: number;
  count: number;
  course: Course;
  base: string;
  expanded: boolean;
  onToggle: () => void;
  handleProps: DragHandle;
  onEdit: () => void;
  onEditChapter: (chapter: Chapter) => void;
  onDelete: () => void;
  onDeleteChapter: (chapter: Chapter) => void;
  onPreviewPage: (page: ContentPage) => void;
}

function ModuleNode({ module, index, count, course, base, expanded, onToggle, handleProps, onEdit, onEditChapter, onDelete, onDeleteChapter, onPreviewPage }: ModuleNodeProps) {
  const { update } = useWorkspace();
  const navigate = useNavigate();
  const chapterDrag = useDragReorder(`chapter-${module.id}`, (from, to) =>
    update((c) => updateModule(c, module.id, (m) => ({ ...m, chapters: moveItem(m.chapters, from, to) }))),
  );
  const bodyId = `module-body-${module.id}`;
  const moveModule = (to: number) => update((c) => ({ ...c, modules: moveItem(c.modules, index, to) }));
  const addChapter = () => update((c) => updateModule(c, module.id, (m) => ({ ...m, chapters: [...m.chapters, createChapter(m.chapters.length + 1)] })));
  const otherModules = course.modules.filter((m) => m.id !== module.id);
  const certLabel = MODULE_CERT_RULE_LABEL[module.settings.certificateRule];

  return (
    <div className="cm-module__inner">
      <div className="cm-module__head">
        <button type="button" className="cm-drag-handle" aria-label={`Drag to reorder ${module.title}`} title="Drag to reorder" {...handleProps}>
          <GripVertical size={16} aria-hidden="true" />
        </button>
        <button type="button" className="cm-module__toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle}>
          <ChevronDown size={16} aria-hidden="true" className="cm-module__chevron" />
          <span className="cm-module__index">Module {index + 1}</span>
          <span className="cm-module__title">{module.title || 'Untitled module'}</span>
        </button>
        <div className="cm-module__meta">
          <span className="cm-small cm-muted">
            {module.chapters.length} chapter{module.chapters.length === 1 ? '' : 's'}
          </span>
          {!module.settings.required ? <span className="cm-pill">Optional</span> : null}
          {module.settings.certificateRule === 'unset' ? (
            <span className="cm-todo-pill">
              <AlertTriangle size={12} aria-hidden="true" /> Certificate not chosen
            </span>
          ) : (
            <span className="cm-pill" title="Certificate rule">
              {certLabel}
            </span>
          )}
        </div>
        <div className="cm-module__actions">
          <button type="button" className="btn btn--secondary cm-btn-sm" onClick={addChapter}>
            <Plus size={14} aria-hidden="true" />
            <span>Chapter</span>
          </button>
          <button type="button" className="cm-icon-btn" onClick={onEdit} aria-label={`${module.title} settings`} title="Module settings">
            <Settings2 size={16} aria-hidden="true" />
          </button>
          <ActionMenu
            label={`${module.title} actions`}
            items={[
              { id: 'edit', label: 'Module settings', icon: PenSquare, onSelect: onEdit },
              module.postAssessment
                ? { id: 'rm-quiz', label: 'Remove module quiz', icon: ClipboardCheck, onSelect: () => update((c) => updateModule(c, module.id, (m) => ({ ...m, postAssessment: null, settings: { ...m.settings, certificateRule: m.settings.certificateRule === 'on_pass' ? 'unset' : m.settings.certificateRule } }))) }
                : { id: 'add-quiz', label: 'Add module quiz', icon: ClipboardCheck, onSelect: () => update((c) => updateModule(c, module.id, (m) => ({ ...m, postAssessment: createAssessment('module_post', `${m.title} quiz`) }))) },
              { id: 'feedback', label: module.feedback ? 'Module feedback' : 'Add module feedback', icon: MessageSquare, onSelect: () => navigate(`${base}/${feedbackOwnerPath({ kind: 'module', moduleId: module.id })}`) },
              {
                id: 'duplicate',
                label: 'Duplicate module',
                icon: Copy,
                onSelect: () =>
                  update((c) => {
                    const modules = [...c.modules];
                    modules.splice(index + 1, 0, cloneModule(module));
                    return { ...c, modules };
                  }),
              },
              { id: 'up', label: 'Move up', icon: ArrowUp, disabled: index === 0, onSelect: () => moveModule(index - 1) },
              { id: 'down', label: 'Move down', icon: ArrowDown, disabled: index === count - 1, onSelect: () => moveModule(index + 1) },
              'divider',
              { id: 'delete', label: 'Delete module', icon: Trash2, tone: 'danger', onSelect: onDelete },
            ]}
          />
        </div>
      </div>

      {expanded ? (
        <div className="cm-module__body" id={bodyId}>
          {module.description ? <p className="cm-module__description">{module.description}</p> : null}
          {module.chapters.length === 0 ? (
            <div className="cm-tree__empty cm-tree__empty--inline">
              <p>No chapters yet.</p>
              <button type="button" className="link-button" onClick={addChapter}>
                Add a chapter
              </button>
            </div>
          ) : (
            <ol className="cm-chapters" aria-label={`Chapters in ${module.title}`}>
              {module.chapters.map((chapter, chapterIndex) => {
                const moveTargets: ActionMenuItem[] = otherModules.map((target) => ({
                  id: `move-${target.id}`,
                  label: `Move to ${target.title}`,
                  icon: Layers,
                  onSelect: () =>
                    update((c) => {
                      const removed = updateModule(c, module.id, (m) => ({ ...m, chapters: m.chapters.filter((ch) => ch.id !== chapter.id) }));
                      return updateModule(removed, target.id, (m) => ({ ...m, chapters: [...m.chapters, chapter] }));
                    }),
                }));
                return (
                  <li key={chapter.id} className="cm-chapter" {...chapterDrag.itemProps(chapterIndex)}>
                    <ChapterNode
                      chapter={chapter}
                      index={chapterIndex}
                      count={module.chapters.length}
                      moduleId={module.id}
                      base={base}
                      handleProps={chapterDrag.handleProps(chapterIndex)}
                      moveTargets={moveTargets}
                      onEdit={() => onEditChapter(chapter)}
                      onDelete={() => onDeleteChapter(chapter)}
                      onPreviewPage={onPreviewPage}
                    />
                  </li>
                );
              })}
            </ol>
          )}

          <AssessmentNode
            compact
            icon={ClipboardCheck}
            title="Module quiz"
            assessment={module.postAssessment}
            editTo={module.postAssessment ? `${base}/builder/assessments/${module.postAssessment.id}` : ''}
            onAdd={() => update((c) => updateModule(c, module.id, (m) => ({ ...m, postAssessment: createAssessment('module_post', `${m.title} quiz`) })))}
            onRemove={() =>
              update((c) =>
                updateModule(c, module.id, (m) => ({
                  ...m,
                  postAssessment: null,
                  settings: { ...m.settings, certificateRule: m.settings.certificateRule === 'on_pass' ? 'unset' : m.settings.certificateRule },
                })),
              )
            }
          />

          <FeedbackNode
            title={`Module feedback · ${module.title}`}
            enabled={Boolean(module.feedback?.enabled)}
            questions={module.feedback ? module.feedback.questions.length : null}
            to={`${base}/${feedbackOwnerPath({ kind: 'module', moduleId: module.id })}`}
          />
        </div>
      ) : null}
    </div>
  );
}

/* --- Chapter ------------------------------------------------------------------------ */

function ChapterNode({
  chapter,
  index,
  count,
  moduleId,
  base,
  handleProps,
  moveTargets,
  onEdit,
  onDelete,
  onPreviewPage,
}: {
  chapter: Chapter;
  index: number;
  count: number;
  moduleId: string;
  base: string;
  handleProps: DragHandle;
  moveTargets: ActionMenuItem[];
  onEdit: () => void;
  onDelete: () => void;
  onPreviewPage: (page: ContentPage) => void;
}) {
  const { update } = useWorkspace();
  const navigate = useNavigate();
  const builderPath = `${base}/builder/chapters/${chapter.id}`;
  const change = (recipe: (chapter: Chapter) => Chapter) => update((c) => updateChapter(c, moduleId, chapter.id, recipe));
  const moveChapter = (to: number) => update((c) => updateModule(c, moduleId, (m) => ({ ...m, chapters: moveItem(m.chapters, index, to) })));

  return (
    <div className="cm-chapter__inner">
      <div className="cm-chapter__head">
        <button type="button" className="cm-drag-handle" aria-label={`Drag to reorder ${chapter.title}`} title="Drag to reorder" {...handleProps}>
          <GripVertical size={15} aria-hidden="true" />
        </button>
        <span className="cm-chapter__index">Ch {index + 1}</span>
        <Link to={builderPath} className="cm-chapter__title">
          {chapter.title || 'Untitled chapter'}
        </Link>
        {!chapter.settings.required ? <span className="cm-pill">Optional</span> : null}
        {chapter.feedback ? <span className="cm-pill">Feedback</span> : null}
        <span className="cm-chapter__meta">
          {chapter.pages.length} page{chapter.pages.length === 1 ? '' : 's'} · {chapter.settings.estimatedMinutes} min
        </span>
        <div className="cm-chapter__actions">
          <Link className="btn btn--secondary cm-btn-sm" to={builderPath}>
            <PenSquare size={14} aria-hidden="true" />
            <span>Write</span>
          </Link>
          <ActionMenu
            label={`${chapter.title} actions`}
            items={[
              { id: 'settings', label: 'Chapter settings', icon: Settings2, onSelect: onEdit },
              { id: 'content', label: 'Add content page', icon: FileText, onSelect: () => change((ch) => ({ ...ch, pages: [...ch.pages, createPage('content')] })) },
              { id: 'video', label: 'Add video page', icon: PlayCircle, onSelect: () => change((ch) => ({ ...ch, pages: [...ch.pages, createPage('video')] })) },
              chapter.assessment
                ? {
                    id: 'rm-asmt',
                    label: 'Remove chapter quiz',
                    icon: ClipboardCheck,
                    onSelect: () => change((ch) => ({ ...ch, assessment: null, settings: { ...ch.settings, quizMustPass: false } })),
                  }
                : { id: 'add-asmt', label: 'Add chapter quiz', icon: ClipboardCheck, onSelect: () => change((ch) => ({ ...ch, assessment: createAssessment('chapter', `${ch.title} quiz`) })) },
              {
                id: 'feedback',
                label: chapter.feedback ? 'Chapter feedback' : 'Add chapter feedback',
                icon: MessageSquare,
                onSelect: () => navigate(`${base}/${feedbackOwnerPath({ kind: 'chapter', chapterId: chapter.id })}`),
              },
              {
                id: 'duplicate',
                label: 'Duplicate chapter',
                icon: Copy,
                onSelect: () =>
                  update((c) =>
                    updateModule(c, moduleId, (m) => {
                      const chapters = [...m.chapters];
                      chapters.splice(index + 1, 0, cloneChapter(chapter));
                      return { ...m, chapters };
                    }),
                  ),
              },
              { id: 'up', label: 'Move up', icon: ArrowUp, disabled: index === 0, onSelect: () => moveChapter(index - 1) },
              { id: 'down', label: 'Move down', icon: ArrowDown, disabled: index === count - 1, onSelect: () => moveChapter(index + 1) },
              ...(moveTargets.length ? (['divider'] as const) : []),
              ...moveTargets,
              'divider',
              { id: 'delete', label: 'Delete chapter', icon: Trash2, tone: 'danger', onSelect: onDelete },
            ]}
          />
        </div>
      </div>

      <ul className="cm-pages" aria-label={`Pages in ${chapter.title}`}>
        {chapter.pages.map((page) => (
          <li key={page.id} className="cm-page-row">
            {page.kind === 'video' ? <PlayCircle size={14} aria-hidden="true" /> : <FileText size={14} aria-hidden="true" />}
            <span className="cm-page-row__title">{page.title}</span>
            <span className="cm-page-row__kind">{page.kind === 'video' ? 'Video page' : 'Content page'}</span>
            <button type="button" className="cm-icon-btn cm-icon-btn--sm" aria-label={`Preview ${page.title}`} title="Preview" onClick={() => onPreviewPage(page)}>
              <Eye size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
        {chapter.assessment ? (
          <li className="cm-page-row cm-page-row--assessment">
            <ClipboardCheck size={14} aria-hidden="true" />
            <Link to={`${base}/builder/assessments/${chapter.assessment.id}`} className="cm-page-row__title">
              {chapter.assessment.title}
            </Link>
            <span className="cm-page-row__kind">
              {chapter.settings.quizMustPass ? 'Must pass to finish · ' : ''}
              {chapter.assessment.questions.length ? `${chapter.assessment.questions.length} questions` : 'no questions yet'}
            </span>
          </li>
        ) : null}
        <li className="cm-page-row cm-page-row--add">
          <button type="button" className="link-button" onClick={() => change((ch) => ({ ...ch, pages: [...ch.pages, createPage('content')] }))}>
            <Plus size={13} aria-hidden="true" /> Content page
          </button>
          <button type="button" className="link-button" onClick={() => change((ch) => ({ ...ch, pages: [...ch.pages, createPage('video')] }))}>
            <Plus size={13} aria-hidden="true" /> Video page
          </button>
          <Link className="link-button" to={`${base}/${feedbackOwnerPath({ kind: 'chapter', chapterId: chapter.id })}`}>
            <MessageSquare size={13} aria-hidden="true" /> {chapter.feedback ? 'Chapter feedback' : 'Add feedback'}
          </Link>
        </li>
      </ul>
    </div>
  );
}

/* --- Settings modals --------------------------------------------------------------- */

function ModuleSettingsModal({ module, onClose, onSave }: { module: CourseModule; onClose: () => void; onSave: (module: CourseModule) => void }) {
  const [draft, setDraft] = useState(module);
  const titleError = draft.title.trim() ? undefined : 'Enter a module title.';
  const rule = draft.settings.certificateRule;
  const hasQuiz = Boolean(draft.postAssessment);
  const choices: { id: ModuleCertRule; label: string; disabled?: boolean }[] = [
    { id: 'none', label: 'No certificate for this module' },
    { id: 'on_completion', label: 'Certificate when the module is finished' },
    { id: 'on_pass', label: hasQuiz ? 'Certificate when the module quiz is passed' : 'Certificate when the module quiz is passed (add a quiz first)', disabled: !hasQuiz },
  ];

  return (
    <Modal
      open
      title="Module settings"
      description="These settings apply to this module only."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave({ ...draft, title: draft.title.trim() })} disabled={Boolean(titleError)}>
            Save module
          </Button>
        </>
      }
    >
      <div className="cm-stack">
        <TextField label="Module title" required value={draft.title} error={titleError} onChange={(title) => setDraft({ ...draft, title })} />
        <TextAreaField label="Description" value={draft.description} rows={3} onChange={(description) => setDraft({ ...draft, description })} />
        <Toggle
          label="Required module"
          description="Required modules must be finished to complete the course."
          checked={draft.settings.required}
          onChange={(required) => setDraft({ ...draft, settings: { ...draft.settings, required } })}
        />
        <div className="field">
          <label className="field__label" htmlFor={`cert-${draft.id}`}>
            Module certificate <span className="field__required" aria-hidden="true">*</span>
          </label>
          <select
            id={`cert-${draft.id}`}
            className={`text-input${rule === 'unset' ? ' is-invalid' : ''}`}
            value={rule}
            onChange={(event) => setDraft({ ...draft, settings: { ...draft.settings, certificateRule: event.target.value as ModuleCertRule } })}
          >
            {rule === 'unset' ? <option value="unset">Choose…</option> : null}
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id} disabled={choice.disabled}>
                {choice.label}
              </option>
            ))}
          </select>
          <p className="field__hint">{hasQuiz ? 'This module has a quiz, so a certificate can depend on passing it.' : 'This module has no quiz. Choose whether it gives a certificate when finished.'}</p>
        </div>
      </div>
    </Modal>
  );
}

function ChapterSettingsModal({ chapter, onClose, onSave }: { chapter: Chapter; onClose: () => void; onSave: (chapter: Chapter) => void }) {
  const [draft, setDraft] = useState(chapter);
  const titleError = draft.title.trim() ? undefined : 'Enter a chapter title.';
  return (
    <Modal
      open
      title="Chapter settings"
      description="These settings apply to this chapter only."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave({ ...draft, title: draft.title.trim() })} disabled={Boolean(titleError)}>
            Save chapter
          </Button>
        </>
      }
    >
      <div className="cm-stack">
        <TextField label="Chapter title" required value={draft.title} error={titleError} onChange={(title) => setDraft({ ...draft, title })} />
        <TextAreaField label="Summary" value={draft.summary} rows={2} onChange={(summary) => setDraft({ ...draft, summary })} />
        <NumberField label="Estimated time" value={draft.settings.estimatedMinutes} min={1} suffix="min" onChange={(value) => setDraft({ ...draft, settings: { ...draft.settings, estimatedMinutes: Math.max(1, value ?? 1) } })} />
        <Toggle
          label="Required chapter"
          description="Optional chapters can be skipped and do not block completing the module."
          checked={draft.settings.required}
          onChange={(required) => setDraft({ ...draft, settings: { ...draft.settings, required } })}
        />
        <Toggle
          label="Quiz must be passed to finish this chapter"
          description={draft.assessment ? 'Learners must pass the chapter quiz before the chapter counts as finished.' : 'Add a chapter quiz first to use this.'}
          checked={draft.settings.quizMustPass}
          disabled={!draft.assessment}
          onChange={(quizMustPass) => setDraft({ ...draft, settings: { ...draft.settings, quizMustPass } })}
        />
      </div>
    </Modal>
  );
}

