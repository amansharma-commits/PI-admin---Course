import type { ExecutionStatusBreakdown } from '../../types/executionReport';

export interface ExecutionStatusDonutProps {
  total: number;
  breakdown: ExecutionStatusBreakdown;
  loading?: boolean;
}

const SIZE = 176;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const SEGMENTS = [
  { key: 'executed', label: 'Executed', color: '#2EB872' },
  { key: 'inProgress', label: 'In Progress', color: '#F79009' },
  { key: 'notStarted', label: 'Not Started', color: '#3E7BFA' },
] as const;

/**
 * Donut chart of teacher execution status, drawn with plain SVG
 * (stroke-dasharray segments) so no chart library is required.
 */
export function ExecutionStatusDonut({ total, breakdown, loading }: ExecutionStatusDonutProps) {
  const values = {
    executed: breakdown.executed,
    inProgress: breakdown.inProgress,
    notStarted: breakdown.notStarted,
  };

  // Cumulative offsets without mutating anything during render.
  const lengths = SEGMENTS.map((segment) =>
    total > 0 ? (values[segment.key] / total) * CIRCUMFERENCE : 0,
  );
  const arcs = SEGMENTS.map((segment, index) => ({
    ...segment,
    value: values[segment.key],
    length: lengths[index],
    offset: lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
  }));

  const summary = SEGMENTS.map(
    (segment) => `${segment.label} ${values[segment.key]}`,
  ).join(', ');

  return (
    <div className="donut">
      <div className="donut__chart">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Execution status of ${total} teachers: ${summary}`}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="#EEF1F6"
            strokeWidth={STROKE}
          />
          {arcs.map(
            (arc) =>
              arc.length > 0 && (
                <circle
                  key={arc.key}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={STROKE}
                  strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                  strokeDashoffset={-arc.offset}
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
              ),
          )}
        </svg>
        <div className="donut__center">
          <span className="donut__total">{loading ? '—' : total.toLocaleString('en-IN')}</span>
          <span className="donut__center-label">Teachers</span>
        </div>
      </div>

      <ul className="donut__legend">
        {arcs.map((arc) => (
          <li key={arc.key}>
            <span className="donut__dot" style={{ background: arc.color }} aria-hidden="true" />
            <span className="donut__legend-label">{arc.label}</span>
            <span className="donut__legend-value">{loading ? '—' : arc.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
