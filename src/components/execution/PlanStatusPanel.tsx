import type { ExecutionSummary } from '../../types/executionReport';

export interface PlanStatusPanelProps {
  planStatus: ExecutionSummary['planStatus'];
  loading?: boolean;
}

const BAR_COLORS = ['#3E7BFA', '#2EB872', '#F5B700', '#A78BFA'];

/** Vertical bar chart of assigned plans per plan type (plain divs). */
export function PlanStatusPanel({ planStatus, loading }: PlanStatusPanelProps) {
  const max = Math.max(1, ...planStatus.map((entry) => entry.count));
  const summary = planStatus.map((entry) => `${entry.plan}: ${entry.count}`).join(', ');

  return (
    <div
      className="plan-chart"
      role="img"
      aria-label={`Intervention plan status. ${summary}`}
    >
      {planStatus.map((entry, index) => (
        <div className="plan-chart__item" key={entry.plan}>
          <span className="plan-chart__value">{loading ? '—' : entry.count}</span>
          <span className="plan-chart__track">
            <span
              className="plan-chart__bar"
              style={{
                background: BAR_COLORS[index % BAR_COLORS.length],
                height: loading ? '12%' : `${Math.max(6, (entry.count / max) * 100)}%`,
              }}
            />
          </span>
          <span className="plan-chart__label">{entry.plan}</span>
        </div>
      ))}
    </div>
  );
}
