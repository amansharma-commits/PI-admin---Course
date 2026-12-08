import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, Hammer, Rocket, Settings2, XCircle } from 'lucide-react';
import { COURSES_ROUTE } from '../../layout/navigation';
import { hasUnpublishedChanges, liveCourse } from '../../services/course/courseStore';
import { chapterCount, formatDate, formatDateTime, formatDuration } from '../../services/course/courseValidation';
import { allFeedback } from '../../services/course/feedback';
import { Button } from '../../components/ui/Button';
import { AudienceTags } from '../../components/course/ui/CourseBadges';
import { SETTINGS_SECTIONS, issueSection, useWorkspace } from './workspaceContext';

/** BRD 6.2 - Course Overview: the central workspace for settings and builder. */
export function OverviewPage() {
  const { course, issues, publish, dirty, save } = useWorkspace();
  const navigate = useNavigate();
  const base = `${COURSES_ROUTE}/${course.id}`;
  const errors = issues.filter((issue) => issue.severity === 'error');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  const count = (section: ReturnType<typeof issueSection>) => errors.filter((issue) => issueSection(issue) === section).length;
  const isPublished = course.status === 'published';
  const live = isPublished ? liveCourse(course) : null;
  const changesToPublish = !isPublished || dirty || hasUnpublishedChanges(course);
  const feedbackCount = allFeedback(course).length;
  const quizCount = course.modules.reduce((sum, m) => sum + (m.postAssessment ? 1 : 0) + m.chapters.filter((c) => c.assessment).length, 0) + (course.preAssessment ? 1 : 0) + (course.finalAssessment ? 1 : 0);

  const settingsStatus: Record<string, number> = {
    general: count('general'),
    progression: count('progression'),
    certificates: count('certificates'),
    availability: count('availability'),
  };

  return (
    <div className="cm-stack cm-stack--lg cm-overview">
      <section className="cm-overview-hero" aria-labelledby="overview-title">
        <div>
          <p className="cm-eyebrow">Course overview</p>
          <h2 className="cm-overview-hero__title" id="overview-title">
            {course.name || 'Untitled course'}
          </h2>
          <p className="cm-overview-hero__text">{course.description || 'Add a description in General information.'}</p>
          <div className="cm-overview-hero__facts">
            <span>{formatDuration(course.durationMinutes)}</span>
            <span>{course.modules.length} module{course.modules.length === 1 ? '' : 's'}</span>
            <span>{chapterCount(course)} chapter{chapterCount(course) === 1 ? '' : 's'}</span>
            <span>{quizCount} quiz{quizCount === 1 ? '' : 'zes'}</span>
            <AudienceTags audiences={course.audiences} empty="No audience yet" />
          </div>
        </div>
        <dl className="cm-overview-hero__status">
          <div>
            <dt>Status</dt>
            <dd>{isPublished ? `Live · version ${course.version}` : 'Draft, not published'}</dd>
          </div>
          <div>
            <dt>Published</dt>
            <dd>{isPublished ? formatDate(course.publishedAt) : '—'}</dd>
          </div>
          <div>
            <dt>Last saved</dt>
            <dd>{formatDateTime(course.updatedAt)}</dd>
          </div>
        </dl>
      </section>

      <div className="cm-overview-grid">
        {/* Course Settings (BRD 6.3) */}
        <section className="cm-card cm-workspace-card" aria-labelledby="settings-card-title">
          <header className="cm-card__head">
            <div>
              <p className="cm-eyebrow">
                <Settings2 size={13} aria-hidden="true" /> Workspace 1
              </p>
              <h3 className="cm-card__title" id="settings-card-title">
                Course settings
              </h3>
              <p className="cm-card__description">How the course behaves: progression, assessment rules, feedback policy, certificates and availability.</p>
            </div>
            <Link className="btn btn--secondary cm-btn-sm" to={`${base}/settings`}>
              Open settings
            </Link>
          </header>
          <ul className="cm-workspace-list">
            {SETTINGS_SECTIONS.map((section) => {
              const problems = section.id in settingsStatus ? settingsStatus[section.id] ?? 0 : 0;
              return (
                <li key={section.id}>
                  <Link to={`${base}/settings/${section.id}`} className="cm-workspace-list__item">
                    <section.icon size={17} aria-hidden="true" />
                    <span className="cm-workspace-list__text">
                      <span className="cm-workspace-list__label">{section.label}</span>
                      <span className="cm-workspace-list__hint">{section.hint}</span>
                    </span>
                    {problems > 0 ? (
                      <span className="cm-todo-pill">
                        <XCircle size={13} aria-hidden="true" /> {problems} to fix
                      </span>
                    ) : (
                      <span className="cm-ready-pill">
                        <CheckCircle2 size={13} aria-hidden="true" /> Ready
                      </span>
                    )}
                    <ArrowRight size={15} aria-hidden="true" className="cm-workspace-list__go" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Course Builder (BRD 6.4) */}
        <section className="cm-card cm-workspace-card" aria-labelledby="builder-card-title">
          <header className="cm-card__head">
            <div>
              <p className="cm-eyebrow">
                <Hammer size={13} aria-hidden="true" /> Workspace 2
              </p>
              <h3 className="cm-card__title" id="builder-card-title">
                Course builder
              </h3>
              <p className="cm-card__description">What is in the course: welcome page, modules, chapters, pages, quizzes and feedback.</p>
            </div>
            <Link className="btn btn--primary cm-btn-sm" to={`${base}/builder`}>
              Open builder
            </Link>
          </header>
          <dl className="cm-builder-stats">
            <div>
              <dt>Welcome page</dt>
              <dd>{course.introduction.title ? 'Written' : 'Empty'}</dd>
            </div>
            <div>
              <dt>Modules</dt>
              <dd>{course.modules.length}</dd>
            </div>
            <div>
              <dt>Chapters</dt>
              <dd>{chapterCount(course)}</dd>
            </div>
            <div>
              <dt>Quizzes</dt>
              <dd>{quizCount}</dd>
            </div>
            <div>
              <dt>Feedback forms</dt>
              <dd>{feedbackCount}</dd>
            </div>
          </dl>
          <div className="cm-builder-actions">
            <Link to={`${base}/builder/welcome`} className="link-button">
              Edit welcome page
            </Link>
            <Link to={`${base}/builder/feedback/course`} className="link-button">
              Course feedback
            </Link>
          </div>
          {count('builder') > 0 ? (
            <p className="cm-todo-line">
              <XCircle size={14} aria-hidden="true" /> {count('builder')} item{count('builder') === 1 ? '' : 's'} in the builder to fix before publishing.
            </p>
          ) : (
            <p className="cm-ready-line">
              <CheckCircle2 size={14} aria-hidden="true" /> The builder has nothing blocking publishing.
            </p>
          )}
        </section>
      </div>

      {/* Publishing and validation (BRD 6.10, BR-022) */}
      <section className="cm-card" aria-labelledby="publish-title">
        <header className="cm-card__head">
          <div>
            <p className="cm-eyebrow">
              <Rocket size={13} aria-hidden="true" /> Publishing
            </p>
            <h3 className="cm-card__title" id="publish-title">
              {!isPublished ? 'Ready to publish?' : changesToPublish ? `Version ${course.version + 1} is ready to publish` : 'The live version is up to date'}
            </h3>
            <p className="cm-card__description">
              {isPublished
                ? `Learners see version ${course.version} (published ${formatDate(course.publishedAt)}). Changes you save here stay hidden until you publish.`
                : 'Learners cannot see this course until you publish it. Saving never publishes.'}
            </p>
          </div>
          <div className="cm-row">
            <Button variant="secondary" icon={<Eye size={16} aria-hidden="true" />} onClick={() => navigate(`${base}/preview`)}>
              Preview as learner
            </Button>
            {dirty ? (
              <Button variant="secondary" onClick={save}>
                Save
              </Button>
            ) : null}
            <Button icon={<Rocket size={16} aria-hidden="true" />} onClick={() => publish()} disabled={!changesToPublish || errors.length > 0}>
              {!isPublished ? 'Publish course' : `Publish version ${course.version + 1}`}
            </Button>
          </div>
        </header>
        <div className="cm-card__body cm-publish-body">
          <div>
            {errors.length === 0 ? (
              <p className="cm-callout cm-callout--success cm-small">
                <CheckCircle2 size={15} aria-hidden="true" /> Nothing is blocking publishing.
              </p>
            ) : (
              <div className="cm-callout cm-callout--danger">
                <XCircle size={15} aria-hidden="true" />
                <div>
                  <p className="cm-callout__title">
                    {errors.length} item{errors.length === 1 ? '' : 's'} blocking publishing
                  </p>
                  <ul>
                    {errors.slice(0, 8).map((issue) => (
                      <li key={issue.id}>
                        {issue.message}{' '}
                        {issue.to ? (
                          <Link to={`${base}/${issue.to}`} className="link-button">
                            Fix
                          </Link>
                        ) : null}
                      </li>
                    ))}
                    {errors.length > 8 ? <li>…and {errors.length - 8} more</li> : null}
                  </ul>
                </div>
              </div>
            )}
            {warnings.length > 0 ? (
              <details className="cm-warnings cm-warnings--block">
                <summary>
                  <AlertTriangle size={14} aria-hidden="true" /> {warnings.length} suggestion{warnings.length === 1 ? '' : 's'} (these do not block publishing)
                </summary>
                <ul>
                  {warnings.map((warning) => (
                    <li key={warning.id}>
                      {warning.message}{' '}
                      {warning.to ? (
                        <Link to={`${base}/${warning.to}`} className="link-button">
                          Look
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
          {live ? (
            <div className="cm-live-box">
              <p className="cm-eyebrow">Live now</p>
              <p className="cm-small">
                <strong>Version {course.version}</strong> · {live.modules.length} module{live.modules.length === 1 ? '' : 's'} · published {formatDate(course.publishedAt)}
              </p>
              <p className="cm-small cm-muted">{changesToPublish ? 'Your working copy has changes that learners will see after you publish.' : 'Learners see exactly what you see in the builder.'}</p>
            </div>
          ) : null}
        </div>
      </section>

      {/* History (BRD: auditability) */}
      <section className="cm-card" aria-labelledby="history-title">
        <header className="cm-card__head">
          <div>
            <h3 className="cm-card__title" id="history-title">
              Recent activity
            </h3>
            <p className="cm-card__description">Every save and publish is recorded, so you can see who changed what and when.</p>
          </div>
        </header>
        <div className="cm-card__body">
          {course.history.length === 0 ? (
            <p className="cm-muted cm-small">No activity yet.</p>
          ) : (
            <ol className="cm-history">
              {course.history.slice(0, 10).map((entry) => (
                <li key={entry.id}>
                  <span className="cm-history__time">{formatDateTime(entry.at)}</span>
                  <span>{entry.summary}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
