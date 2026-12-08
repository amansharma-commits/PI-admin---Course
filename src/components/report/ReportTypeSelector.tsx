import type { FilterErrors, ReportTypeId } from '../../types/report';
import { REPORT_TYPES } from '../../types/report';
import { SelectField } from '../ui/SelectField';

export interface ReportTypeSelectorProps {
  value: ReportTypeId | '';
  onChange: (value: ReportTypeId) => void;
  error?: FilterErrors['reportType'];
}

/**
 * Primary control of the report card: a highlighted (pale yellow) row holding
 * the required Report Type listbox.
 */
export function ReportTypeSelector({ value, onChange, error }: ReportTypeSelectorProps) {
  return (
    <div className="report-type">
      <span className="report-type__label">
        Report Type
        <span className="field__required" aria-hidden="true">
          *
        </span>
      </span>
      <div className="report-type__control">
        <SelectField
          label=""
          labelHidden
          value={value}
          onChange={(next) => onChange(next as ReportTypeId)}
          options={REPORT_TYPES.map((type) => ({ id: type.value, name: type.label }))}
          placeholder="Select Report Type"
          required
          error={error}
          emptyMessage="No report types available"
        />
      </div>
    </div>
  );
}
