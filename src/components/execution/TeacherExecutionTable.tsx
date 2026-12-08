import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Mail, Phone, Search } from 'lucide-react';
import type { TeacherPlanExecution } from '../../types/executionReport';
import { TableExportButton } from './TableExportButton';

export interface TeacherExecutionTableProps {
  teachers: TeacherPlanExecution[];
  /** Total rows matching the current filters + search. */
  total: number;
  page: number;
  pageSize: number;
  search: string;
  loading: boolean;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onView: (teacher: TeacherPlanExecution) => void;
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

export function TeacherExecutionTable({
  teachers,
  total,
  page,
  pageSize,
  search,
  loading,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onView,
  onExport,
  exporting,
}: TeacherExecutionTableProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  // Custom row tooltip: the native `title` attribute cannot be styled, and the
  // table lives in an overflow-x container that would clip a CSS-only tooltip,
  // so we render it fixed-positioned and let it follow the cursor. Movement is
  // applied imperatively (a ref) so mousemove never re-renders the table.
  const [tooltipText, setTooltipText] = useState<string | null>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef({ x: 0, y: 0 });

  const placeTip = (x: number, y: number) => {
    cursorRef.current = { x, y };
    const element = tipRef.current;
    if (!element) return;
    // The CSS translate(-50%) centres the tooltip on its `left`, so clamp
    // `left` so that the centred box stays inside the viewport. The tooltip
    // sits below the cursor and flips above when the bottom of the viewport
    // would cut it off.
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

  // Position as soon as the tooltip mounts, since mousemove may not have
  // fired yet (keyboard focus, or a hover that ends without movement).
  useLayoutEffect(() => {
    if (!tooltipText) return;
    const { x, y } = cursorRef.current;
    placeTip(x, y);
  }, [tooltipText]);

  // The tooltip is fixed-positioned, so it would drift away from the cursor
  // when the table scrolls; hide it instead of chasing the scroll offset.
  useEffect(() => {
    if (!tooltipText) return;
    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip);
    return () => {
      window.removeEventListener('scroll', hideTooltip, true);
      window.removeEventListener('resize', hideTooltip);
    };
  }, [tooltipText]);

  const numberedPages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === pageCount || Math.abs(number - page) <= 1,
  );

  return (
    <section className="exec-table-card" aria-label="Plan execution details">
      <div className="exec-table-card__head">
        <h2 className="exec-table-card__title">Plan Execution Details</h2>
        <div className="exec-table-card__tools">
          <div className="exec-table-card__search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search by name, PI-ID, school etc."
              aria-label="Search by name, PI-ID or school"
            />
          </div>
          <TableExportButton
            onClick={onExport}
            exporting={exporting}
            disabled={loading || total === 0}
          />
        </div>
      </div>

      <div className="exec-table-scroll">
        <table className="exec-table">
          <thead>
            <tr>
              <th scope="col">Name / PI-ID</th>
              <th scope="col">Contact Info</th>
              <th scope="col">School / Location</th>
              <th scope="col" className="num">Students Covered</th>
              <th scope="col" className="num">Plans Assigned</th>
              <th scope="col" className="num">Plans Executed</th>
              <th scope="col" className="exec-table__chevron-col" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {loading && teachers.length === 0
              ? Array.from({ length: pageSize }, (_, index) => (
                <tr key={`skeleton-${index}`} className="exec-table__skeleton">
                  {Array.from({ length: 7 }, (_, cell) => (
                    <td key={cell}>
                      <span className="exec-table__skeleton-bar" />
                    </td>
                  ))}
                </tr>
              ))
              : teachers.map((teacher) => (
                <tr
                  key={teacher.piId}
                  className="exec-table__row"
                  onClick={() => {
                    // The panel slides in under the cursor, so mouseleave
                    // never fires; clear the hint explicitly on open.
                    hideTooltip();
                    onView(teacher);
                  }}
                  onMouseEnter={(event) =>
                    showTooltip(event, 'Click to view details')
                  }
                  onMouseMove={moveTooltip}
                  onMouseLeave={hideTooltip}
                >
                  <td>
                    <div className="exec-table__teacher-cell">
                      <span
                        className="exec-table__avatar"
                        aria-hidden="true"
                        style={{
                          backgroundColor: getAvatarStyle(teacher.teacherName).bg,
                          color: getAvatarStyle(teacher.teacherName).text,
                        }}
                      >
                        {initials(teacher.teacherName)}
                      </span>
                      <div className="exec-table__teacher-info">
                        <span className="exec-table__teacher-name strong">{teacher.teacherName}</span>
                        <div className="exec-table__meta-line">
                          <span className={`user-type-tag user-type-tag--${teacher.userType || 'teacher'}`}>
                            {teacher.userType === 'special_educator'
                              ? 'Special Educator'
                              : teacher.userType === 'professional'
                                ? 'Professional'
                                : 'Teacher'}
                          </span>
                          <span className="exec-table__pi-id mono">{teacher.piId}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="exec-table__contact-cell">
                      <span className="exec-table__contact-item exec-table__contact-mobile">
                        <Phone size={13} aria-hidden="true" className="exec-table__contact-icon" />
                        <span>{teacher.mobileNumber}</span>
                      </span>
                      <span className="exec-table__contact-item exec-table__contact-email">
                        <Mail size={13} aria-hidden="true" className="exec-table__contact-icon" />
                        <span>{teacher.emailId}</span>
                      </span>
                    </div>
                  </td>
                  <td className="exec-table__school-col">
                    <span className="exec-table__school-name" title={teacher.schoolName}>
                      {teacher.schoolName}
                    </span>
                    <span className="drawer__chip-value" style={{ fontSize: '11.5px', color: '#64748B' }}>
                      {[teacher.blockName, teacher.districtName, teacher.stateName].filter(Boolean).join(', ')}
                    </span>
                  </td>
                  <td className="num mono strong">{teacher.studentsCovered}</td>
                  <td className="num mono strong">{teacher.plansAssigned}</td>
                  <td className="num mono strong">{teacher.plansExecuted}</td>
                  <td className="exec-table__chevron-cell">
                    <span className="exec-table__row-chevron" aria-hidden="true">
                      <ChevronRight size={17} />
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {!loading && teachers.length === 0 ? (
          <p className="exec-table__empty">No teachers match the current filters.</p>
        ) : null}
      </div>

      <div className="exec-table-card__foot">
        <div className="exec-table-card__count">
          <span>
            Showing {from} to {to} of {total.toLocaleString('en-IN')}{' '}
            {total === 1 ? 'teacher' : 'teachers'}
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

      {tooltipText ? (
        <span
          className="row-tip"
          role="tooltip"
          ref={tipRef}
        >
          {tooltipText}
        </span>
      ) : null}
    </section>
  );
}
