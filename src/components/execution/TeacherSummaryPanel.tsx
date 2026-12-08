import type { ExecutionSummary } from '../../types/executionReport';

export interface TeacherSummaryPanelProps {
  teachers: ExecutionSummary['topTeachers'];
  total: number;
  loading?: boolean;
}

const AVATAR_TONES = ['#DBEAFE', '#D1FAE5', '#EDE9FE', '#FCE7F3', '#FEF3C7'];
const AVATAR_TEXTS = ['#1D4ED8', '#047857', '#6D28D9', '#BE185D', '#B45309'];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function TeacherSummaryPanel({ teachers, total, loading }: TeacherSummaryPanelProps) {
  const max = Math.max(1, ...teachers.map((teacher) => teacher.studentsCovered));

  return (
    <ul className="teacher-summary">
      {loading && teachers.length === 0
        ? Array.from({ length: 5 }, (_, index) => (
            <li className="teacher-summary__row" key={`skeleton-${index}`}>
              <span className="teacher-summary__avatar" aria-hidden="true" />
              <span className="teacher-summary__bar">
                <span className="teacher-summary__bar-fill teacher-summary__bar-fill--skeleton" />
              </span>
            </li>
          ))
        : teachers.map((teacher, index) => {
            const tone = index % AVATAR_TONES.length;
            return (
              <li className="teacher-summary__row" key={teacher.piId}>
                <span
                  className="teacher-summary__avatar"
                  style={{ background: AVATAR_TONES[tone], color: AVATAR_TEXTS[tone] }}
                  aria-hidden="true"
                >
                  {initials(teacher.teacherName)}
                </span>
                <span className="teacher-summary__name">{teacher.teacherName}</span>
                <span
                  className="teacher-summary__bar"
                  role="img"
                  aria-label={`${teacher.studentsCovered} students`}
                >
                  <span
                    className="teacher-summary__bar-fill"
                    style={{ width: `${(teacher.studentsCovered / max) * 100}%` }}
                  />
                </span>
                <span className="teacher-summary__count">{teacher.studentsCovered} students</span>
              </li>
            );
          })}
      {!loading && total === 0 ? (
        <li className="teacher-summary__empty">No teachers match the selected filters.</li>
      ) : null}
    </ul>
  );
}
