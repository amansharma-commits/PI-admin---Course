import type { DependentOptionsState } from '../../hooks/useDependentOptions';
import type { FilterErrors, FilterFieldKey, ReportFilters } from '../../types/report';
import { DateRangeField } from '../ui/DateRangeField';
import { SelectField } from '../ui/SelectField';
import { TextField } from '../ui/TextField';

export interface ReportFilterFormProps {
  values: ReportFilters;
  errors: FilterErrors;
  onFieldChange: (key: FilterFieldKey, value: string) => void;
  onDateChange: (dateFrom: string, dateTo: string) => void;
  /** Called when a free-text field loses focus (used to normalise input). */
  onFieldBlur?: (key: FilterFieldKey) => void;
  lookups: {
    states: DependentOptionsState;
    districts: DependentOptionsState;
    blocks: DependentOptionsState;
    schools: DependentOptionsState;
    categories: DependentOptionsState;
    domains: DependentOptionsState;
    subDomains: DependentOptionsState;
  };
}

/**
 * The dynamic filter form. Field set:
 *   Teacher/User ID - Mobile Number - Date Range | State - District - Block - School
 *   | Screening Category - Domain - Sub-Domain
 *
 * (Report Type intentionally lives in the dedicated selector above the form so
 * the control is never duplicated - see the module design notes.)
 */
export function ReportFilterForm({
  values,
  errors,
  onFieldChange,
  onDateChange,
  onFieldBlur,
  lookups,
}: ReportFilterFormProps) {
  const { states, districts, blocks, schools, categories, domains, subDomains } = lookups;

  const dependentEmpty = (parentLabel: string, parentSet: boolean) =>
    parentSet ? `No options available` : `Select ${parentLabel} first`;

  return (
    <div className="filter-grid">
      <TextField
        label="Teacher / User ID"
        value={values.teacherUserId}
        onChange={(value) => onFieldChange('teacherUserId', value)}
        onBlur={() => onFieldBlur?.('teacherUserId')}
        placeholder="e.g. TCH-10024"
        error={errors.teacherUserId}
        autoComplete="off"
        className="filter-grid__field"
      />

      <TextField
        label="Mobile Number"
        value={values.mobileNumber}
        onChange={(value) => onFieldChange('mobileNumber', value)}
        onBlur={() => onFieldBlur?.('mobileNumber')}
        placeholder="10-digit mobile number"
        inputMode="tel"
        maxLength={16}
        error={errors.mobileNumber}
        autoComplete="off"
        className="filter-grid__field"
      />

      <DateRangeField
        label="Date Range"
        value={{ dateFrom: values.dateFrom, dateTo: values.dateTo }}
        onChange={(range) => onDateChange(range.dateFrom, range.dateTo)}
        error={errors.dateFrom ?? errors.dateTo}
        className="filter-grid__span-2"
      />

      <SelectField
        label="State"
        value={values.stateId}
        onChange={(value) => onFieldChange('stateId', value)}
        options={states.options}
        placeholder="Select state"
        required={false}
        loading={states.loading}
        loadError={states.error}
        onRetry={states.retry}
        emptyMessage="No states available"
        error={errors.stateId}
      />

      <SelectField
        label="District"
        value={values.districtId}
        onChange={(value) => onFieldChange('districtId', value)}
        options={districts.options}
        placeholder="Select district"
        disabled={!values.stateId}
        loading={districts.loading}
        loadError={districts.error}
        onRetry={districts.retry}
        emptyMessage={dependentEmpty('a state', Boolean(values.stateId))}
        error={errors.districtId}
      />

      <SelectField
        label="Block"
        value={values.blockId}
        onChange={(value) => onFieldChange('blockId', value)}
        options={blocks.options}
        placeholder="Select block"
        disabled={!values.districtId}
        loading={blocks.loading}
        loadError={blocks.error}
        onRetry={blocks.retry}
        emptyMessage={dependentEmpty('a district', Boolean(values.districtId))}
        error={errors.blockId}
      />

      <SelectField
        label="School"
        value={values.schoolId}
        onChange={(value) => onFieldChange('schoolId', value)}
        options={schools.options}
        placeholder="Select school"
        disabled={!values.blockId}
        loading={schools.loading}
        loadError={schools.error}
        onRetry={schools.retry}
        emptyMessage={dependentEmpty('a block', Boolean(values.blockId))}
        error={errors.schoolId}
      />

      <SelectField
        label="Screening Category"
        value={values.screeningCategoryId}
        onChange={(value) => onFieldChange('screeningCategoryId', value)}
        options={categories.options}
        placeholder="Select category"
        loading={categories.loading}
        loadError={categories.error}
        onRetry={categories.retry}
        emptyMessage="No categories available"
        error={errors.screeningCategoryId}
      />

      <SelectField
        label="Domain"
        value={values.domainId}
        onChange={(value) => onFieldChange('domainId', value)}
        options={domains.options}
        placeholder="Select domain"
        loading={domains.loading}
        loadError={domains.error}
        onRetry={domains.retry}
        emptyMessage="No domains available"
        error={errors.domainId}
      />

      <SelectField
        label="Sub-Domain"
        value={values.subDomainId}
        onChange={(value) => onFieldChange('subDomainId', value)}
        options={subDomains.options}
        placeholder="Select sub-domain"
        disabled={!values.domainId}
        loading={subDomains.loading}
        loadError={subDomains.error}
        onRetry={subDomains.retry}
        emptyMessage={dependentEmpty('a domain', Boolean(values.domainId))}
        error={errors.subDomainId}
      />
    </div>
  );
}
