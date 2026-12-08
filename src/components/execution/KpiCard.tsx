import type { LucideIcon } from 'lucide-react';

export interface KpiCardProps {
  icon: LucideIcon;
  tone: 'blue' | 'green' | 'purple' | 'red' | 'slate';
  label: string;
  value: number;
  caption: string;
  loading?: boolean;
}

/** Formats 1845 -> "1,845" */
function format(value: number): string {
  return value.toLocaleString('en-IN');
}

export function KpiCard({ icon: Icon, tone, label, value, caption, loading }: KpiCardProps) {
  return (
    <article className={`kpi kpi--${tone}`}>
      <span className="kpi__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <div className="kpi__body">
        <p className="kpi__label">{label}</p>
        <p className="kpi__value">{loading ? '—' : format(value)}</p>
        <p className="kpi__caption">{caption}</p>
      </div>
    </article>
  );
}
