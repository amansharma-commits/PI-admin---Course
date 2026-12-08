import { Calendar } from 'lucide-react';
import { FieldShell } from './FieldShell';

export interface DateRangeValue {
  dateFrom: string;
  dateTo: string;
}

export interface DateRangeFieldProps {
  label: string;
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  error?: string;
  hint?: string;
  min?: string;
  className?: string;
}

/**
 * Two native `date` inputs in a single bordered control: native pickers keep
 * full keyboard + assistive-technology support for free.
 */
export function DateRangeField({
  label,
  value,
  onChange,
  error,
  hint,
  min,
  className,
}: DateRangeFieldProps) {
  const { dateFrom, dateTo } = value;

  return (
    <FieldShell label={label} error={error} hint={hint} className={className}>
      {({ id, describedBy }) => (
        <div className="date-range">
          <Calendar size={16} className="date-range__icon" aria-hidden="true" />
          <input
            id={id}
            className="date-range__input"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            min={min}
            aria-label={`${label} - start date`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange({ ...value, dateFrom: event.target.value })}
          />
          <span className="date-range__sep" aria-hidden="true">
            &ndash;
          </span>
          <input
            className="date-range__input"
            type="date"
            value={dateTo}
            min={dateFrom || min}
            aria-label={`${label} - end date`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange({ ...value, dateTo: event.target.value })}
          />
        </div>
      )}
    </FieldShell>
  );
}
