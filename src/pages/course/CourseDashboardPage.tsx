import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  BookCheck,
  Copy,
  Eye,
  FilePen,
  GraduationCap,
  Library,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Audience, Course, CourseStatus } from '../../types/course';
import { AUDIENCES, COURSE_STATUSES } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import {
  deleteCourse,
  duplicateCourse,
  resetDemoCourses,
  setCourseStatus,
  useCourses,
} from '../../services/course/courseStore';
import { chapterCount, courseIssues, formatDate, formatDuration } from '../../services/course/courseValidation';
import { KpiCard } from '../../components/execution/KpiCard';
import { SelectField } from '../../components/ui/SelectField';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toastContext';
import { ActionMenu } from '../../components/course/ui/ActionMenu';
import { AudienceTags, CourseThumb, StatusBadge } from '../../components/course/ui/CourseBadges';
import { ConfirmDialog } from '../../components/course/ui/Modal';

const PAGE_SIZE = 8;
type SortKey = 'updated' | 'name';

export function CourseDashboardPage() {
  const courses = useCourses();
  const navigate = useNavigate();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CourseStatus | ''>('');
  const [audience, setAudience] = useState<Audience | ''>('');
  const [sort, setSort] = useState<SortKey>('updated');
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<Course | null>(null);
  const [pendingArchive, setPendingArchive] = useState<Course | null>(null);

  const counts = useMemo(
    () => ({
      total: courses.length,
      published: courses.filter((c) => c.status === 'published').length,
      draft: courses.filter((c) => c.status === 'draft').length,
      archived: courses.filter((c) => c.status === 'archived').length,
    }),
    [courses],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return courses
      .filter((course) => !term || course.name.toLowerCase().includes(term))
      .filter((course) => !status || course.status === status)
      .filter((course) => !audience || course.audiences.includes(audience))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)));
  }, [courses, query, status, audience, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasFilters = Boolean(query || status || audience);

  const clearFilters = () => {
    setQuery('');
    setStatus('');
    setAudience('');
    setPage(1);
  };

  const editPath = (course: Course) => `${COURSES_ROUTE}/${course.id}`;

  return (
    <div className="page cm-dashboard">
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Course Management</h1>
          <p className="page-header__subtitle">Create, configure and publish learning courses for educators and parents.</p>
        </div>
        <Button icon={<Plus size={17} aria-hidden="true" />} onClick={() => navigate(`${COURSES_ROUTE}/new`)}>
          Create New Course
        </Button>
      </header>

      <section className="kpi-grid cm-kpis" aria-label="Course totals">
        <KpiCard icon={Library} tone="blue" label="Total courses" value={counts.total} caption="All statuses" />
        <KpiCard icon={BookCheck} tone="green" label="Published" value={counts.published} caption="Visible to learners" />
        <KpiCard icon={FilePen} tone="purple" label="Drafts" value={counts.draft} caption="Being prepared" />
        <KpiCard icon={Archive} tone="slate" label="Archived" value={counts.archived} caption="Hidden from catalogue" />
      </section>

      <section className="exec-table-card cm-course-table-card" aria-labelledby="course-list-title">
        <div className="exec-table-card__head cm-toolbar">
          <h2 className="exec-table-card__title" id="course-list-title">
            Courses
          </h2>
          <div className="cm-toolbar__filters">
            <label className="exec-table-card__search cm-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search by course name</span>
              <input
                type="search"
                value={query}
                placeholder="Search by course name"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <SelectField
              label="Status"
              labelHidden
              className="cm-filter"
              value={status}
              options={COURSE_STATUSES}
              placeholder="All statuses"
              clearable
              onChange={(value) => {
                setStatus(value as CourseStatus | '');
                setPage(1);
              }}
            />
            <SelectField
              label="Target audience"
              labelHidden
              className="cm-filter"
              value={audience}
              options={AUDIENCES}
              placeholder="All audiences"
              clearable
              onChange={(value) => {
                setAudience(value as Audience | '');
                setPage(1);
              }}
            />
            <SelectField
              label="Sort by"
              labelHidden
              className="cm-filter cm-filter--sort"
              value={sort}
              options={[
                { id: 'updated', name: 'Last updated' },
                { id: 'name', name: 'Name (A–Z)' },
              ]}
              onChange={(value) => setSort((value || 'updated') as SortKey)}
            />
          </div>
        </div>

        <div className="exec-table-scroll">
          <table className="exec-table cm-course-table">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col" className="num">Modules</th>
                <th scope="col" className="num">Chapters</th>
                <th scope="col">Target audience</th>
                <th scope="col">Duration</th>
                <th scope="col">Status</th>
                <th scope="col">Last updated</th>
                <th scope="col" className="cm-col-actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="exec-table__empty">
                    {courses.length === 0 ? (
                      <div className="cm-empty">
                        <GraduationCap size={28} aria-hidden="true" />
                        <p className="cm-empty__title">No courses yet</p>
                        <p>Create your first course to get started.</p>
                        <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => navigate(`${COURSES_ROUTE}/new`)}>
                          Create New Course
                        </Button>
                      </div>
                    ) : (
                      <div className="cm-empty">
                        <p className="cm-empty__title">No courses match these filters</p>
                        <button type="button" className="link-button" onClick={clearFilters}>
                          Clear filters
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                visible.map((course) => (
                  <tr key={course.id} className="cm-course-row">
                    <td>
                      <div className="cm-course-cell">
                        <CourseThumb name={course.name} src={course.thumbnail} />
                        <div className="cm-course-cell__text">
                          <Link to={editPath(course)} className="cm-course-cell__name">
                            {course.name || 'Untitled course'}
                          </Link>
                          <p className="cm-course-cell__description">{course.description || 'No description yet.'}</p>
                          {course.status === 'draft' ? <SetupProgress course={course} /> : null}
                        </div>
                      </div>
                    </td>
                    <td className="num">{course.modules.length}</td>
                    <td className="num">{chapterCount(course)}</td>
                    <td>
                      <AudienceTags audiences={course.audiences} />
                    </td>
                    <td>{formatDuration(course.durationMinutes)}</td>
                    <td>
                      <StatusBadge status={course.status} />
                    </td>
                    <td>{formatDate(course.updatedAt)}</td>
                    <td className="cm-col-actions">
                      <ActionMenu
                        label={`Actions for ${course.name}`}
                        items={[
                          { id: 'view', label: 'View', icon: Eye, onSelect: () => navigate(`${COURSES_ROUTE}/${course.id}/preview`) },
                          { id: 'edit', label: 'Edit', icon: Pencil, onSelect: () => navigate(editPath(course)) },
                          {
                            id: 'duplicate',
                            label: 'Duplicate',
                            icon: Copy,
                            onSelect: () => {
                              const copy = duplicateCourse(course.id);
                              if (copy) toast.push({ variant: 'success', title: 'Course duplicated', description: `"${copy.name}" was created as a draft.` });
                            },
                          },
                          course.status === 'archived'
                            ? {
                                id: 'restore',
                                label: 'Restore as draft',
                                icon: RotateCcw,
                                onSelect: () => {
                                  setCourseStatus(course.id, 'draft');
                                  toast.push({ variant: 'success', title: 'Course restored as draft' });
                                },
                              }
                            : { id: 'archive', label: 'Archive', icon: Archive, onSelect: () => setPendingArchive(course) },
                          'divider',
                          { id: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => setPendingDelete(course) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="exec-table-card__foot">
          <p className="exec-table-card__count">
            {filtered.length === 0
              ? '0 courses'
              : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length} course${filtered.length === 1 ? '' : 's'}`}
            {hasFilters ? (
              <button type="button" className="link-button" onClick={clearFilters}>
                Clear filters
              </button>
            ) : null}
          </p>
          <div className="cm-pager">
            {pageCount > 1 ? (
              <>
                <Button variant="secondary" className="cm-btn-sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
                  Previous
                </Button>
                <span className="cm-small cm-muted">
                  Page {currentPage} of {pageCount}
                </span>
                <Button variant="secondary" className="cm-btn-sm" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>
                  Next
                </Button>
              </>
            ) : null}
            <button
              type="button"
              className="link-button link-button--muted"
              title="Restore the demo course catalogue"
              onClick={() => {
                resetDemoCourses();
                toast.push({ variant: 'info', title: 'Demo courses restored' });
              }}
            >
              Reset demo data
            </button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this course?"
        message={
          <>
            <strong>{pendingDelete?.name}</strong> and all of its modules, chapters, assessments and certificate settings will be permanently deleted. This cannot be undone.
            {pendingDelete?.status === 'published' ? <p className="cm-confirm__warn">This course is published. Consider archiving it instead to keep learner records.</p> : null}
          </>
        }
        confirmLabel="Delete permanently"
        onConfirm={() => {
          if (pendingDelete) {
            deleteCourse(pendingDelete.id);
            toast.push({ variant: 'success', title: 'Course deleted', description: pendingDelete.name });
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
      <ConfirmDialog
        open={pendingArchive !== null}
        title="Archive this course?"
        tone="primary"
        message={<>Learners will no longer see <strong>{pendingArchive?.name}</strong>. Progress and certificates already earned are kept, and you can restore it later.</>}
        confirmLabel="Archive"
        onConfirm={() => {
          if (pendingArchive) {
            setCourseStatus(pendingArchive.id, 'archived');
            toast.push({ variant: 'success', title: 'Course archived' });
          }
          setPendingArchive(null);
        }}
        onCancel={() => setPendingArchive(null)}
      />
    </div>
  );
}

/** Draft courses: how many of the five areas are ready, with a link to the overview. */
function SetupProgress({ course }: { course: Course }) {
  const errors = courseIssues(course).filter((issue) => issue.severity === 'error');
  const areas = ['basics', 'content', 'path', 'certificates', 'publish'] as const;
  const ready = areas.filter((area) => !errors.some((issue) => issue.area === area)).length;
  return (
    <p className="cm-setup-progress">
      <span className="cm-setup-progress__bar" aria-hidden="true">
        <span style={{ width: `${(ready / areas.length) * 100}%` }} />
      </span>
      <span>
        {errors.length === 0 ? 'Ready to publish' : `${errors.length} thing${errors.length === 1 ? '' : 's'} to fix`}
        {' · '}
        <Link to={`${COURSES_ROUTE}/${course.id}`}>Open overview</Link>
      </span>
    </p>
  );
}
