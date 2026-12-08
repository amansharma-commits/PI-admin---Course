import { RotateCcw, Search } from 'lucide-react';
import type { DependentOptionsState } from '../../hooks/useDependentOptions';
import type { ExecutionReportQuery } from '../../types/executionReport';
import { USER_TYPES } from '../../types/executionReport';
import { Button } from '../ui/Button';
import { SelectField } from '../ui/SelectField';

export interface ExecutionReportFiltersProps {
  /** Pending form values; applied only when the user presses Search. */
  query: ExecutionReportQuery;
  onChange: (key: keyof ExecutionReportQuery, value: string) => void;
  /** Applies the pending filters (also fired by pressing Enter in the form). */
  onSearch: () => void;
  /** Resets all filters to their initial unselected state. */
  onClear: () => void;
  /** True while a report request triggered by Search is in flight. */
  searching: boolean;
  lookups: {
    states: DependentOptionsState;
    districts: DependentOptionsState;
    blocks: DependentOptionsState;
    schools: DependentOptionsState;
  };
}

/**
 * Header filter row: cascading location selects, user type filter, plus Search and Clear
 * actions. Uses descriptive contextual placeholders and per-field clear buttons.
 */
export function ExecutionReportFilters({
  query,
  onChange,
  onSearch,
  onClear,
  searching,
  lookups,
}: ExecutionReportFiltersProps) {
  const { states, districts, blocks, schools } = lookups;
  const dependentEmpty = (parentLabel: string, parentSet: boolean) =>
    parentSet ? 'No options available' : `Select ${parentLabel} first`;

  const hasActiveFilters = Boolean(
    query.userType ||
    query.stateId ||
    query.districtId ||
    query.blockId ||
    query.schoolId
  );

  return (
    <form
      className="exec-filters"
      role="search"
      aria-label="Report filters"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <div className="exec-filters__fields">
        <SelectField
          label="User Type"
          value={query.userType}
          onChange={(value) => onChange('userType', value)}
          options={USER_TYPES}
          placeholder="Select user type"
          clearable
        />
        <SelectField
          label="State"
          value={query.stateId}
          onChange={(value) => onChange('stateId', value)}
          options={states.options}
          placeholder="Select state"
          loading={states.loading}
          loadError={states.error}
          onRetry={states.retry}
          emptyMessage="No states available"
          clearable
        />
        <SelectField
          label="District"
          value={query.districtId}
          onChange={(value) => onChange('districtId', value)}
          options={districts.options}
          placeholder={query.stateId ? 'Select district' : 'Select state first'}
          disabled={!query.stateId}
          loading={districts.loading}
          loadError={districts.error}
          onRetry={districts.retry}
          emptyMessage={dependentEmpty('a state', Boolean(query.stateId))}
          clearable
        />
        <SelectField
          label="Block"
          value={query.blockId}
          onChange={(value) => onChange('blockId', value)}
          options={blocks.options}
          placeholder={query.districtId ? 'Select block' : 'Select district first'}
          disabled={!query.districtId}
          loading={blocks.loading}
          loadError={blocks.error}
          onRetry={blocks.retry}
          emptyMessage={dependentEmpty('a district', Boolean(query.districtId))}
          clearable
        />
        <SelectField
          label="School"
          value={query.schoolId}
          onChange={(value) => onChange('schoolId', value)}
          options={schools.options}
          placeholder={query.blockId ? 'Select school' : 'Select block first'}
          disabled={!query.blockId}
          loading={schools.loading}
          loadError={schools.error}
          onRetry={schools.retry}
          emptyMessage={dependentEmpty('a block', Boolean(query.blockId))}
          clearable
        />
      </div>

      <div className="exec-filters__actions">
        {hasActiveFilters && (
          <Button
            type="button"
            variant="secondary"
            className="exec-filters__clear-btn"
            onClick={onClear}
            icon={<RotateCcw size={14} aria-hidden="true" />}
            title="Reset all filters"
          >
            Clear
          </Button>
        )}
        <Button
          type="submit"
          className="exec-filters__submit-btn"
          icon={<Search size={15} aria-hidden="true" />}
          loading={searching}
          loadingLabel="Searching..."
        >
          Search
        </Button>
      </div>
    </form>
  );
}
