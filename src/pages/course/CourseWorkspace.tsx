import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Archive, ChevronRight, Eye, Rocket, RotateCcw, Save, Undo2, XCircle } from 'lucide-react';
import type { Course } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import {
  hasUnpublishedChanges,
  publishCourse,
  saveCourse,
  setCourseStatus,
  StorageFullError,
  useCourse,
} from '../../services/course/courseStore';
import { courseIssues } from '../../services/course/courseValidation';
import { withRules } from '../../services/course/rules';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toastContext';
import { StatusBadge } from '../../components/course/ui/CourseBadges';
import { ActionMenu } from '../../components/course/ui/ActionMenu';
import { ConfirmDialog, Modal } from '../../components/course/ui/Modal';
import type { WorkspaceApi } from './workspaceContext';

const draftKey = (courseId: string) => `pi.admin.lms.draft.${courseId}`;

function readDraft(courseId: string): Course | null {
  try {
    const raw = window.sessionStorage.getItem(draftKey(courseId));
    return raw ? (JSON.parse(raw) as Course) : null;
  } catch {
    return null;
  }
}

function writeDraft(courseId: string, draft: Course | null) {
  try {
    if (draft) window.sessionStorage.setItem(draftKey(courseId), JSON.stringify(draft));
    else window.sessionStorage.removeItem(draftKey(courseId));
  } catch {
    // Session storage full or unavailable - the draft still lives in memory.
  }
}

/** Top-level workspaces (BRD 6.2): Overview is the hub for Settings and Builder. */
const WORKSPACES = [
  { id: '', label: 'Overview' },
  { id: 'settings', label: 'Settings' },
  { id: 'builder', label: 'Builder' },
  { id: 'preview', label: 'Preview' },
] as const;

export function CourseWorkspace() {
  const { courseId = '' } = useParams();
  const saved = useCourse(courseId);

  if (!saved) {
    return (
      <div className="page">
        <div className="info-page">
          <h1>Course not found</h1>
          <p>This course may have been deleted.</p>
          <Link className="btn btn--primary" to={COURSES_ROUTE}>
            Back to Course Management
          </Link>
        </div>
      </div>
    );
  }
  // Keyed so switching courses resets the working copy.
  return <WorkspaceInner key={saved.id} saved={saved} />;
}

function WorkspaceInner({ saved }: { saved: Course }) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [draft, setDraft] = useState<Course>(() => readDraft(saved.id) ?? saved);
  const [confirm, setConfirm] = useState<null | 'discard' | 'archive' | 'unpublish'>(null);
  const [publishIssues, setPublishIssues] = useState(false);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const issues = useMemo(() => courseIssues(draft), [draft]);
  const errors = issues.filter((issue) => issue.severity === 'error');
  const isPublished = saved.status === 'published';
  const pendingLive = isPublished && (dirty || hasUnpublishedChanges(saved));
  const changesToPublish = !isPublished || dirty || hasUnpublishedChanges(saved);

  // Unsaved work survives tab switches and reloads (session storage).
  useEffect(() => {
    writeDraft(saved.id, dirty ? draft : null);
  }, [draft, dirty, saved.id]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  // Every edit refreshes the rules derived from the settings (BRD 6.7 / 6.8).
  const update = useCallback((recipe: (course: Course) => Course) => setDraft((current) => withRules(recipe(current))), []);
  const patch = useCallback((value: Partial<Course>) => setDraft((current) => withRules({ ...current, ...value })), []);

  const save = useCallback((): boolean => {
    try {
      const result = saveCourse(draft);
      setDraft(result);
      writeDraft(result.id, null);
      toast.push({ variant: 'success', title: 'Saved', description: result.status === 'published' ? 'Learners still see the live version until you publish.' : undefined });
      return true;
    } catch (error) {
      toast.push({ variant: 'error', title: 'Could not save', description: error instanceof StorageFullError ? error.message : 'Please try again.' });
      return false;
    }
  }, [draft, toast]);

  const publish = useCallback((): boolean => {
    if (errors.length > 0) {
      setPublishIssues(true);
      return false;
    }
    try {
      const result = publishCourse(draft);
      setDraft(result);
      writeDraft(result.id, null);
      toast.push({ variant: 'success', title: `Version ${result.version} is live`, description: 'Learners can now see this version.' });
      return true;
    } catch (error) {
      toast.push({ variant: 'error', title: 'Could not publish', description: error instanceof StorageFullError ? error.message : 'Please try again.' });
      return false;
    }
  }, [draft, errors.length, toast]);

  const changeStatus = (status: Course['status'], message: string) => {
    if (dirty) save();
    setCourseStatus(saved.id, status);
    setDraft((current) => ({ ...current, status }));
    toast.push({ variant: 'success', title: message });
  };

  const discard = () => {
    setDraft(saved);
    writeDraft(saved.id, null);
    setConfirm(null);
    toast.push({ variant: 'info', title: 'Unsaved changes discarded' });
  };

  const base = `${COURSES_ROUTE}/${saved.id}`;
  const segment = location.pathname.slice(base.length + 1).split('/')[0] ?? '';
  const isPreview = segment === 'preview';
  const context: WorkspaceApi = { course: draft, update, patch, dirty, save, publish, issues };

  return (
    <div className="page cm-workspace">
      <nav className="cm-breadcrumb" aria-label="Breadcrumb">
        <Link to={COURSES_ROUTE}>Course Management</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{draft.name || 'Untitled course'}</span>
      </nav>

      <header className="cm-workspace__head">
        <div className="cm-workspace__title-wrap">
          <h1 className="page-header__title cm-workspace__title">{draft.name || 'Untitled course'}</h1>
          <div className="cm-workspace__meta">
            <StatusBadge status={draft.status} />
            {isPublished ? <span className="cm-version">Live · v{saved.version}</span> : <span className="cm-muted cm-small">Not published yet</span>}
            {dirty ? (
              <span className="cm-unsaved" role="status">
                <span className="cm-unsaved__dot" aria-hidden="true" />
                Unsaved changes
              </span>
            ) : pendingLive ? (
              <span className="cm-unsaved cm-unsaved--live" role="status">
                <span className="cm-unsaved__dot" aria-hidden="true" />
                Saved, not yet published
              </span>
            ) : (
              <span className="cm-muted cm-small">All changes saved</span>
            )}
          </div>
        </div>
        <div className="cm-workspace__actions">
          {!isPreview ? (
            <Button variant="secondary" icon={<Eye size={16} aria-hidden="true" />} onClick={() => navigate(`${base}/preview`)}>
              Preview
            </Button>
          ) : null}
          {dirty ? (
            <Button variant="secondary" icon={<Undo2 size={16} aria-hidden="true" />} onClick={() => setConfirm('discard')}>
              Discard
            </Button>
          ) : null}
          <Button variant={dirty ? 'primary' : 'secondary'} icon={<Save size={16} aria-hidden="true" />} onClick={save} disabled={!dirty}>
            Save
          </Button>
          {draft.status !== 'archived' ? (
            <Button
              icon={<Rocket size={16} aria-hidden="true" />}
              onClick={() => publish()}
              disabled={isPublished && !changesToPublish}
            >
              {!isPublished ? 'Publish' : changesToPublish ? `Publish v${saved.version + 1}` : 'Up to date'}
            </Button>
          ) : null}
          <ActionMenu
            label="More course actions"
            triggerClassName="cm-icon-btn cm-icon-btn--boxed"
            items={[
              ...(draft.status === 'published'
                ? [{ id: 'unpublish', label: 'Take offline (move to draft)', icon: RotateCcw, onSelect: () => setConfirm('unpublish') }]
                : []),
              ...(draft.status !== 'archived'
                ? [{ id: 'archive', label: 'Archive course', icon: Archive, onSelect: () => setConfirm('archive') }]
                : [{ id: 'restore', label: 'Restore as draft', icon: RotateCcw, onSelect: () => changeStatus('draft', 'Course restored as draft') }]),
            ]}
          />
        </div>
      </header>

      {isPreview ? null : (
        <nav className="cm-workspaces" aria-label="Course workspaces">
          {WORKSPACES.map((item) => {
            const active = item.id === '' ? segment === '' : segment === item.id;
            return (
              <NavLink
                key={item.label}
                to={item.id ? `${base}/${item.id}` : base}
                end={item.id === ''}
                className={`cm-workspace-tab${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      )}

      {isPreview ? (
        <div className="cm-preview-bar">
          <button type="button" className="cm-back-link" onClick={() => navigate(-1)}>
            ← Back to editing
          </button>
          <span className="cm-small cm-muted">Learner view. Nothing you do here is saved.</span>
        </div>
      ) : null}

      <div className="cm-workspace__body">
        <Outlet context={context} />
      </div>

      <Modal
        open={publishIssues}
        title="Fix these before publishing"
        description={`${errors.length} item(s) must be fixed. Suggestions below do not block publishing.`}
        onClose={() => setPublishIssues(false)}
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setPublishIssues(false)}>
            Close
          </Button>
        }
      >
        <ul className="cm-issue-list">
          {issues.map((issue) => (
            <li key={issue.id} className={`cm-issue cm-issue--${issue.severity}`}>
              {issue.severity === 'error' ? <XCircle size={16} aria-label="Must fix" /> : <span className="cm-issue__dot" aria-label="Suggestion" />}
              <span className="cm-issue__text">{issue.message}</span>
              {issue.to ? (
                <Link className="link-button" to={`${base}/${issue.to}`} onClick={() => setPublishIssues(false)}>
                  Fix
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </Modal>

      <ConfirmDialog
        open={confirm === 'discard'}
        title="Discard unsaved changes?"
        message="Everything changed since the last save will be lost."
        confirmLabel="Discard changes"
        onConfirm={discard}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        title="Archive this course?"
        message={
          <>
            Learners will no longer find or join <strong>{draft.name}</strong>. Progress and certificates already earned are kept. You can restore it later.
          </>
        }
        confirmLabel="Archive course"
        onConfirm={() => {
          setConfirm(null);
          changeStatus('archived', 'Course archived');
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'unpublish'}
        title="Take this course offline?"
        tone="primary"
        message="Learners will no longer see it. The live version is kept in history, and you can publish again later."
        confirmLabel="Take offline"
        onConfirm={() => {
          setConfirm(null);
          changeStatus('draft', 'Course is offline (draft)');
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
