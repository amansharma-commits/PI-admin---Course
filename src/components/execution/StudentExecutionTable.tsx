import { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { StudentExecutionRow } from '../../types/executionReport';
import { TableExportButton } from './TableExportButton';

export interface StudentExecutionTableProps {
  students: StudentExecutionRow[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  loading: boolean;
  userTypeLabel?: string;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onView: (student: StudentExecutionRow) => void;
  /** Downloads every row matching the current filters as an Excel file. */
  onExport: () => void;
  exporting: boolean;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const AVATAR_PALETTES = [
  { bg: '#E0E7FF', text: '#3730A3' }, // Indigo
  { bg: '#DCFCE7', text: '#166534' }, // Emerald
  { bg: '#FEF3C7', text: '#92400E' }, // Amber
  { bg: '#FCE7F3', text: '#9D174D' }, // Rose
  { bg: '#E0F2FE', text: '#0369A1' }, // Sky
  { bg: '#F3E8FF', text: '#6B21A8' }, // Purple
  { bg: '#FFEDD5', text: '#9A3412' }, // Orange
  { bg: '#CCFBF1', text: '#115E59' }, // Teal
];

function getAvatarStyle(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
}

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

function formatIsoDate(value: string | null): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year}`;
}

export function StudentExecutionTable({
  students,
  total,
  page,
  pageSize,
  search,
  loading,
  userTypeLabel,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onView,
  onExport,
  exporting,
}: StudentExecutionTableProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const [tooltipText, setTooltipText] = useState<string | null>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef({ x: 0, y: 0 });

  const numberedPages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === pageCount || Math.abs(number - page) <= 1,
  );

  const placeTip = (x: number, y: number) => {
    cursorRef.current = { x, y };
    const element = tipRef.current;
    if (!element) return;
    const half = element.offsetWidth / 2;
    const vh = window.innerHeight;
    const above = y + 18 + element.offsetHeight > vh - 8;
    element.classList.toggle('is-above', above);
    element.style.left = `${Math.max(half + 10, Math.min(window.innerWidth - half - 10, x))}px`;
    element.style.top = `${above ? y - 12 : y + 14}px`;
  };

  const showTooltip = (event: React.MouseEvent<HTMLElement>, text: string) => {
    cursorRef.current = { x: event.clientX, y: event.clientY };
    setTooltipText(text);
  };

  const moveTooltip = (event: React.MouseEvent<HTMLElement>) => {
    placeTip(event.clientX, event.clientY);
  };

  const hideTooltip = () => setTooltipText(null);

  return (
    <div className="exec-table-card">
      <header className="exec-table-card__head">
        <h2 className="exec-table-card__title">
          Student-wise Plan Execution
        </h2>
        <div className="exec-table-card__tools">
          <div className="exec-table-card__search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by student, class, teacher, school..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              aria-label="Search student table"
            />
          </div>
          <TableExportButton
            onClick={onExport}
            exporting={exporting}
            disabled={loading || total === 0}
          />
        </div>
      </header>

      <div className="exec-table-scroll">
        <table className="exec-table" aria-label="Student-wise plan execution">
          <thead>
            <tr>
              <th scope="col">Student Details</th>
              <th scope="col">{userTypeLabel ? `Assigned ${userTypeLabel}` : 'Assigned User'}</th>
              <th scope="col">School / Location</th>
              <th scope="col" className="num">Observations</th>
              <th scope="col" className="num">Plans Executed</th>
              <th scope="col">Progress Achieved</th>
              <th scope="col">Last Execution Date</th>
              <th scope="col" className="exec-table__chevron-col" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: Math.min(pageSize, 8) }).map((_, idx) => (
                <tr key={`sk-${idx}`}>
                  <td><span className="exec-table__skeleton-bar" /></td>
                  <td><span className="exec-table__skeleton-bar" /></td>
                  <td><span className="exec-table__skeleton-bar" /></td>
                  <td className="num"><span className="exec-table__skeleton-bar" style={{ margin: '0 auto', width: '40px' }} /></td>
                  <td className="num"><span className="exec-table__skeleton-bar" style={{ margin: '0 auto', width: '40px' }} /></td>
                  <td><span className="exec-table__skeleton-bar" style={{ width: '120px' }} /></td>
                  <td><span className="exec-table__skeleton-bar" style={{ width: '80px' }} /></td>
                  <td className="exec-table__chevron-cell"><span className="exec-table__skeleton-bar" style={{ width: '16px', margin: '0 auto' }} /></td>
                </tr>
              ))
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={8} className="exec-table__empty">
                  No student records match the selected filters.
                </td>
              </tr>
            ) : (
              students.map((student) => {
                const avatar = getAvatarStyle(student.studentName);
                const userTagClass =
                  student.userType === 'special_educator'
                    ? 'user-type-tag--special_educator'
                    : student.userType === 'professional'
                      ? 'user-type-tag--professional'
                      : 'user-type-tag--teacher';
                const userTypeLabel =
                  student.userType === 'special_educator'
                    ? 'Special Educator'
                    : student.userType === 'professional'
                      ? 'Professional'
                      : 'Teacher';

                const pct =
                  student.progressAchieved !== undefined
                    ? student.progressAchieved
                    : student.plansAssigned > 0
                      ? Math.round((student.plansExecuted / student.plansAssigned) * 100)
                      : 0;

                const fillClass =
                  pct === 100
                    ? 'progress-bar-fill--complete'
                    : pct > 0
                      ? 'progress-bar-fill--progress'
                      : 'progress-bar-fill--empty';

                return (
                  <tr
                    key={`${student.teacherPiId}-${student.studentId}`}
                    className="exec-table__row"
                    onClick={() => {
                      hideTooltip();
                      onView(student);
                    }}
                    onMouseEnter={(e) => showTooltip(e, 'Click to view details')}
                    onMouseMove={moveTooltip}
                    onMouseLeave={hideTooltip}
                  >
                    <td>
                      <div className="exec-table__teacher-cell">
                        <span
                          className="exec-table__avatar"
                          style={{ background: avatar.bg, color: avatar.text }}
                          aria-hidden="true"
                        >
                          {initials(student.studentName)}
                        </span>
                        <div className="exec-table__teacher-info">
                          <strong className="exec-table__teacher-name">
                            {student.studentName}
                          </strong>
                          <div className="exec-table__meta-line">
                            <span className="exec-table__pi-id">{student.studentId}</span>
                            <span className="student-class-badge">{student.className}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="exec-table__teacher-info">
                        <strong className="exec-table__teacher-name" style={{ fontSize: '12.5px' }}>
                          {student.teacherName}
                        </strong>
                        <div className="exec-table__meta-line">
                          <span className="exec-table__pi-id">ID: {student.teacherPiId}</span>
                          <span className={`user-type-tag ${userTagClass}`}>{userTypeLabel}</span>
                        </div>
                      </div>
                    </td>
                    <td className="exec-table__school-col">
                      <span className="exec-table__school-name">{student.schoolName}</span>
                      <span className="drawer__chip-value" style={{ fontSize: '11.5px', color: '#64748B' }}>
                        {[student.blockName, student.districtName, student.stateName].filter(Boolean).join(', ')}
                      </span>
                    </td>
                    <td className="num mono strong">{student.plansAssigned}</td>
                    <td className="num mono strong">{student.plansExecuted}</td>
                    <td>
                      <div className="progress-achieved-cell">
                        <div className="progress-achieved-info">
                          <span className="progress-achieved-pct">{pct}%</span>
                        </div>
                        <div className="progress-bar-track">
                          <div
                            className={`progress-bar-fill ${fillClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="drawer__date-cell">{formatIsoDate(student.lastExecutionDate)}</td>
                    <td className="exec-table__chevron-cell">
                      <span className="exec-table__row-chevron" aria-hidden="true">
                        <ChevronRight size={17} />
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {tooltipText && (
        <span ref={tipRef} className="row-tip" role="tooltip" aria-hidden="true">
          {tooltipText}
        </span>
      )}

      <div className="exec-table-card__foot">
        <div className="exec-table-card__count">
          <span>
            Showing {from} to {to} of {total.toLocaleString('en-IN')}{' '}
            {total === 1 ? 'student' : 'students'}
          </span>
          <label className="exec-table-card__page-size">
            <span className="sr-only">Rows per page</span>
            <select
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} per page
                </option>
              ))}
            </select>
          </label>
        </div>

        <nav className="pagination" aria-label="Table pagination">
          <button
            type="button"
            className="pagination__nav"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          {numberedPages.map((number, index) => (
            <span className="pagination__slot" key={number}>
              {index > 0 && number - numberedPages[index - 1] > 1 ? (
                <span className="pagination__ellipsis" aria-hidden="true">
                  …
                </span>
              ) : null}
              <button
                type="button"
                className={`pagination__page${number === page ? ' is-active' : ''}`}
                onClick={() => onPageChange(number)}
                aria-current={number === page ? 'page' : undefined}
              >
                {number}
              </button>
            </span>
          ))}
          <button
            type="button"
            className="pagination__nav"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= pageCount}
            aria-label="Next page"
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
