import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarCheck,
  ChevronDown,
  CircleCheck,
  FileText,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import type {
  StudentObservation,
  StudentPlanDetail,
  TeacherPlanExecution,
} from '../../types/executionReport';
import { OBSERVATION_STATUS_CLASSES, OBSERVATION_STATUS_LABELS } from '../../types/executionReport';
import { getTeacherStudents } from '../../services/executionReportService';
import { toErrorMessage } from '../../services/config';

export interface TeacherDetailDrawerProps {
  teacher: TeacherPlanExecution | null;
  onClose: () => void;
}

/**
 * Intervention plan cell: clamps to two lines with a View more/less toggle
 * rendered right after the text.
 */
function PlanCell({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div>
      <p
        className={`obs-table__plan-text${expanded ? ' is-expanded' : ''}`}
      >
        {text}
      </p>
      <button
        type="button"
        className="link-button obs-plan-toggle"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
      >
        {expanded ? 'View less' : 'View more'}
      </button>
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Formats an ISO 'YYYY-MM-DD' date as "17 Sep 2026". Splitting the string
 * instead of using Date keeps the day exact regardless of timezone. Any other
 * shape falls through untouched.
 */
function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year}`;
}

/**
 * One flattened observation row: the observation plus the sub-domain/domain it
 * belongs to, in stable catalog order. The table numbers these 1..N.
 */
interface ObservationRow {
  domainName: string;
  subDomainName: string;
  observation: StudentObservation;
}

function flattenObservations(student: StudentPlanDetail): ObservationRow[] {
  return student.domains.flatMap((domain) =>
    domain.subDomains.flatMap((subDomain) =>
      subDomain.observations.map((observation) => ({
        domainName: domain.domainName,
        subDomainName: subDomain.subDomainName,
        observation,
      })),
    ),
  );
}

/** Every observation carries its own intervention plan — count them all. */
function countObservations(student: StudentPlanDetail): number {
  return student.domains.reduce(
    (sum, domain) =>
      sum +
      domain.subDomains.reduce(
        (sum, subDomain) => sum + subDomain.observations.length,
        0,
      ),
    0,
  );
}

const AVATAR_TONES = [
  'tone-purple',
  'tone-blue',
  'tone-green',
  'tone-orange',
  'tone-pink',
] as const;

/** Deterministic pastel avatar tone per student id. */
function avatarTone(studentId: string): string {
  let hash = 0;
  for (const char of studentId) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

/**
 * Right-hand detail panel for one teacher: profile, plan figures and the
 * lazily-loaded student list (accordion; all students collapsed by default).
 * Non-modal — it sits over the report without dimming or blocking it, so the
 * table behind stays usable and clicking another row switches the panel in
 * place. Closes on Escape or the close button.
 */
export function TeacherDetailDrawer({ teacher, onClose }: TeacherDetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const [loaded, setLoaded] = useState<{
    key: string;
    students: StudentPlanDetail[] | null;
    error: string | null;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Remember what had focus so closing returns it to the trigger (row/View).
  // Switching to another teacher while open updates the panel in place and
  // must NOT bounce focus back to the previous row; only an actual close does.
  const openedForRef = useRef<TeacherPlanExecution | null>(null);
  useEffect(() => {
    if (teacher) {
      if (openedForRef.current !== teacher) {
        lastFocusedRef.current = document.activeElement as HTMLElement | null;
      }
      openedForRef.current = teacher;
      closeRef.current?.focus();
    } else if (openedForRef.current) {
      openedForRef.current = null;
      lastFocusedRef.current?.focus();
    }
  }, [teacher]);

  // Escape closes the drawer.
  useEffect(() => {
    if (!teacher) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [teacher, onClose]);

  // Lazily fetch the students for the open drawer. State that belongs to a
  // different key is treated as loading and discarded during render.
  const studentsKey = teacher ? `${teacher.piId}#${reloadKey}` : '';

  useEffect(() => {
    if (!teacher) return;
    const controller = new AbortController();
    const key = `${teacher.piId}#${reloadKey}`;
    getTeacherStudents(teacher, { signal: controller.signal })
      .then((list) => {
        if (controller.signal.aborted) return;
        setLoaded({ key, students: list, error: null });
        // All students start collapsed; the user opens the ones they need.
        setExpandedIds(new Set());
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key,
          students: null,
          error: toErrorMessage(caught, 'Could not load students.'),
        });
      });
    return () => controller.abort();
  }, [teacher, reloadKey]);

  // Single-open accordion: expanding one student auto-collapses the one
  // before it, so the list never grows an uncontrolled stack of panels.
  const toggleStudent = useCallback((studentId: string) => {
    setExpandedIds((current) =>
      current.has(studentId) ? new Set() : new Set([studentId]),
    );
  }, []);

  if (!teacher) return null;

  // Data belonging to another teacher (or a previous attempt) reads as loading.
  const isStudentsCurrent = loaded !== null && loaded.key === studentsKey;
  const students = isStudentsCurrent ? loaded.students : null;
  const studentsError = isStudentsCurrent ? loaded.error : null;

  // Region breadcrumbs (narrow -> wide) skipping empty values
  const regionChips: Array<[string, string]> = (
    [
      ['Block', teacher.blockName],
      ['District', teacher.districtName],
      ['State', teacher.stateName],
    ] as Array<[string, string]>
  ).filter(([, value]) => value.trim().length > 0);

  // The last execution date gets its own chip (calendar icon + friendly
  // format) so it reads as a date, not another place name.
  const lastExecuted = teacher.lastExecutionDate
    ? formatIsoDate(teacher.lastExecutionDate)
    : null;

  const expandAll = () => {
    setExpandedIds(new Set(students?.map((student) => student.studentId) ?? []));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  return (
    <aside
      className="drawer"
      role="dialog"
      aria-labelledby="teacher-drawer-title"
    >
        <header className="drawer__head">
          <div className="drawer__ident">
            <span className="drawer__avatar" aria-hidden="true">
              {initials(teacher.teacherName)}
            </span>
            <div className="drawer__ident-text">
              <div className="drawer__name-row">
                <h3 id="teacher-drawer-title">{teacher.teacherName}</h3>
                <span className={`user-type-tag user-type-tag--${teacher.userType || 'teacher'}`}>
                  {teacher.userType === 'special_educator'
                    ? 'Special Educator'
                    : teacher.userType === 'professional'
                      ? 'Professional'
                      : 'Teacher'}
                </span>
                {/* PI-ID rides with the name and role tag, the same place the
                    student drawer puts its ID badge. */}
                <span className="drawer__pi-badge" title={`PI ID: ${teacher.piId}`}>
                  <span className="drawer__pi-badge-label">PI ID</span>
                  <span className="mono">{teacher.piId}</span>
                </span>
              </div>
              <div className="drawer__school-row">
                {teacher.schoolName && (
                  <span className="drawer__school-name" title={`School: ${teacher.schoolName}`}>
                    {teacher.schoolName}
                  </span>
                )}
                {regionChips.length > 0 && (
                  <ul className="drawer__chips">
                    {regionChips.map(([label, value]) => (
                      <li className="drawer__chip" key={label} title={`${label}: ${value}`}>
                        <span className="drawer__chip-value">{value}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
          <div className="drawer__head-side">
            {lastExecuted ? (
              <span
                className="drawer__chip drawer__chip--date"
                title={`Last Execution Date: ${teacher.lastExecutionDate}`}
              >
                <span className="drawer__chip-date-head">
                  <CalendarCheck size={13} aria-hidden="true" className="drawer__chip-icon" />
                  <span className="drawer__chip-label">Last Execution Date</span>
                </span>
                <span className="drawer__chip-value">{lastExecuted}</span>
              </span>
            ) : null}
            <button
              type="button"
              className="drawer__close"
              onClick={onClose}
              ref={closeRef}
              aria-label="Close details"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* --- Plan figures (same stat-tile UI as the student drawer) -------- */}
        <section className="drawer__stats" aria-label="Plan figures">
          <div className="stat-grid">
            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--blue" aria-hidden="true">
                <Users size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{teacher.studentsCovered}</span>
                <span className="stat-tile__label">Students Covered</span>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--violet" aria-hidden="true">
                <FileText size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{teacher.plansAssigned}</span>
                <span className="stat-tile__label">Total Plan Shared</span>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--green" aria-hidden="true">
                <CircleCheck size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{teacher.plansExecuted}</span>
                <span className="stat-tile__label">Total Plans Executed</span>
              </div>
            </div>
          </div>
        </section>

        <div className="drawer__body">
          {/* --- Students accordion -------------------------------------- */}
          <section className="drawer__section" aria-label="Students">
            <div className="drawer__section-head">
              <h4 className="drawer__section-title">
                Students ({students === null ? '…' : students.length})
              </h4>
              {students !== null && students.length > 1 ? (
                <span className="drawer__expand-actions">
                  <button type="button" className="link-button" onClick={expandAll}>
                    Expand All
                  </button>
                  <span className="drawer__expand-divider" aria-hidden="true">
                    |
                  </span>
                  <button
                    type="button"
                    className="link-button link-button--muted"
                    onClick={collapseAll}
                  >
                    Collapse All
                  </button>
                </span>
              ) : null}
            </div>

            {studentsError ? (
              <div className="drawer__students-error" role="alert">
                <p>{studentsError}</p>
                <button
                  type="button"
                  className="link-action"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  Retry
                </button>
              </div>
            ) : students === null ? (
              <ul className="student-list" aria-hidden="true">
                {Array.from({ length: 3 }, (_, index) => (
                  <li className="student student--skeleton" key={index}>
                    <span className="exec-table__skeleton-bar" />
                  </li>
                ))}
              </ul>
            ) : students.length === 0 ? (
              <p className="drawer__students-empty">
                No students are linked to this teacher yet.
              </p>
            ) : (
              <ul className="student-list">
                {students.map((student) => {
                  const expanded = expandedIds.has(student.studentId);
                  const panelId = `student-panel-${student.studentId}`;
                  // Every sub-domain observation carries its own plan, so the
                  // shared/executed figures are counted across all of them.
                  const observationCount = countObservations(student);
                  // Every observation is shown — the header's "Plan Shared"
                  // number IS this table's length, so there is nothing to cap.
                  const observationRows = expanded ? flattenObservations(student) : [];
                  return (
                    <li className={`student${expanded ? ' is-expanded' : ''}`} key={student.studentId}>
                      <button
                        type="button"
                        className="student__head"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => toggleStudent(student.studentId)}
                      >
                        <ChevronDown
                          size={16}
                          className="student__chevron"
                          aria-hidden="true"
                        />
                        <span
                          className={`student__avatar ${avatarTone(student.studentId)}`}
                          aria-hidden="true"
                        >
                          {initials(student.studentName)}
                        </span>
                        <span className="student__ident">
                          <span className="student__name">{student.studentName}</span>
                          <span className="student__id mono">{student.studentId}</span>
                        </span>
                        <span className="student__head-stats">
                          <span
                            className="student__head-stat"
                            title={`${student.plansExecuted} of ${student.plansAssigned} plan shared executed, counted across ${observationCount} sub-domain observations`}
                          >
                            <span className="student__head-stat-text">
                              <strong>{student.plansExecuted}</strong>
                              <span className="student__head-stat-of">
                                of {student.plansAssigned}
                              </span>
                              <span>Plans Executed</span>
                            </span>
                          </span>
                        </span>
                      </button>
                      <div className="student__panel" id={panelId} hidden={!expanded}>
                        {expanded && observationRows.length === 0 ? (
                          <p className="drawer__students-empty">
                            No observations recorded for this student.
                          </p>
                        ) : null}
                        {expanded && observationRows.length > 0 ? (
                          <div className="obs-table-scroll">
                            <table className="obs-table">
                              <thead>
                                <tr>
                                  <th scope="col" className="obs-table__index">#</th>
                                  <th scope="col">Domain</th>
                                  <th scope="col">Intervention Plan</th>
                                  <th scope="col">Execution Status</th>
                                  <th scope="col">Achieved Level</th>
                                </tr>
                              </thead>
                              <tbody>
                                {observationRows.map((row, index) => (
                                  <tr key={row.observation.observationId}>
                                    <td className="obs-table__index">{index + 1}</td>
                                    <td>
                                      <p className="obs-table__sub">{row.subDomainName}</p>
                                      <p className="obs-table__domain">{row.domainName}</p>
                                    </td>
                                    <td className="obs-table__plan">
                                      {row.observation.interventionPlanDescription ? (
                                        <PlanCell
                                          text={row.observation.interventionPlanDescription}
                                        />
                                      ) : (
                                        '—'
                                      )}
                                    </td>
                                    <td className="obs-table__status">
                                      <span
                                        className={
                                          OBSERVATION_STATUS_CLASSES[row.observation.executionStatus]
                                        }
                                      >
                                        {
                                          OBSERVATION_STATUS_LABELS[
                                            row.observation.executionStatus
                                          ]
                                        }
                                      </span>
                                    </td>
                                    <td className="obs-table__level">
                                      {row.observation.achievedLevel ? (
                                        <span className="obs-level">
                                          {row.observation.achievedLevel}
                                        </span>
                                      ) : (
                                        <span className="obs-level--empty">—</span>
                                      )}
                                      {/* Each execution is dated — shown under
                                          the level pill when it was marked. */}
                                      {row.observation.lastMarkedDate ? (
                                        <span
                                          className="obs-table__date"
                                          title={`Executed on ${row.observation.lastMarkedDate}`}
                                        >
                                          {formatIsoDate(row.observation.lastMarkedDate)}
                                        </span>
                                      ) : null}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
  );
}
