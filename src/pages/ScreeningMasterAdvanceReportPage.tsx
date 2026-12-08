import { useCallback, useRef, useState } from 'react';
import { Filter, Info, RotateCcw } from 'lucide-react';
import { useDependentOptions } from '../hooks/useDependentOptions';
import {
  getBlocks,
  getDistricts,
  getDomains,
  getSchools,
  getScreeningCategories,
  getStates,
  getSubDomains,
} from '../services/reportLookupService';
import {
  downloadScreeningReport,
  saveDownloadedReport,
} from '../services/screeningReportService';
import { toErrorMessage, USE_MOCK } from '../services/config';
import { ReportDownloadButton } from '../components/report/ReportDownloadButton';
import { ReportFilterForm } from '../components/report/ReportFilterForm';
import { ReportTypeSelector } from '../components/report/ReportTypeSelector';
import { useToast } from '../components/ui/toastContext';
import type {
  FilterErrors,
  FilterFieldKey,
  ReportErrorKey,
  ReportFilters,
  ReportTypeId,
} from '../types/report';
import { EMPTY_REPORT_FILTERS } from '../types/report';
import {
  sanitizeMobileNumber,
  sanitizeTeacherUserId,
  toRequestFilters,
  validateReportForm,
} from '../validation/reportFilters';

/** Cascading resets so a parent change never leaves a stale child value. */
const DEPENDENT_RESETS: Partial<Record<FilterFieldKey, FilterFieldKey[]>> = {
  stateId: ['districtId', 'blockId', 'schoolId'],
  districtId: ['blockId', 'schoolId'],
  blockId: ['schoolId'],
  domainId: ['subDomainId'],
};

function dropKey(errors: FilterErrors, ...keys: ReportErrorKey[]): FilterErrors {
  if (!keys.some((key) => errors[key])) return errors;
  const next = { ...errors };
  for (const key of keys) delete next[key];
  return next;
}

export function ScreeningMasterAdvanceReportPage() {
  const { push } = useToast();

  const [reportType, setReportType] = useState<ReportTypeId | ''>('');
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_REPORT_FILTERS);
  const [errors, setErrors] = useState<FilterErrors>({});
  const [downloading, setDownloading] = useState(false);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const states = useDependentOptions(getStates, null, true);
  const districts = useDependentOptions(getDistricts, filters.stateId, Boolean(filters.stateId));
  const blocks = useDependentOptions(getBlocks, filters.districtId, Boolean(filters.districtId));
  const schools = useDependentOptions(getSchools, filters.blockId, Boolean(filters.blockId));
  const categories = useDependentOptions(getScreeningCategories, null, true);
  const domains = useDependentOptions(getDomains, null, true);
  const subDomains = useDependentOptions(getSubDomains, filters.domainId, Boolean(filters.domainId));

  const handleReportTypeChange = (value: ReportTypeId) => {
    setReportType(value);
    setErrors((current) => dropKey(current, 'reportType'));
  };

  const handleFieldChange = useCallback((key: FilterFieldKey, value: string) => {
    setFilters((current) => {
      const next: ReportFilters = { ...current, [key]: value };
      for (const dependent of DEPENDENT_RESETS[key] ?? []) next[dependent] = '';
      return next;
    });
    setErrors((current) => dropKey(current, key));
  }, []);

  const handleFieldBlur = useCallback((key: FilterFieldKey) => {
    setFilters((current) => {
      if (key === 'teacherUserId' && current.teacherUserId) {
        return { ...current, teacherUserId: sanitizeTeacherUserId(current.teacherUserId) };
      }
      if (key === 'mobileNumber' && current.mobileNumber) {
        return { ...current, mobileNumber: sanitizeMobileNumber(current.mobileNumber) };
      }
      return current;
    });
  }, []);

  const handleDateChange = useCallback((dateFrom: string, dateTo: string) => {
    setFilters((current) => ({ ...current, dateFrom, dateTo }));
    setErrors((current) => dropKey(current, 'dateFrom', 'dateTo'));
  }, []);

  const clearAll = () => {
    setFilters(EMPTY_REPORT_FILTERS);
    setErrors({});
    push({
      variant: 'info',
      title: 'Filters cleared',
      description: 'All filters were reset. The report type selection was kept.',
    });
  };

  const handleDownload = async () => {
    if (downloading) return; // Prevent duplicate submissions.

    const found = validateReportForm({ reportType, filters });
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      push({
        variant: 'error',
        title: 'Report could not be downloaded',
        description: 'Please correct the highlighted fields and try again.',
      });
      return;
    }

    const controller = new AbortController();
    downloadAbortRef.current = controller;
    setDownloading(true);

    try {
      // `reportType` is guaranteed non-empty by the validation above.
      const selectedType = reportType as ReportTypeId;
      const report = await downloadScreeningReport(
        { reportType: selectedType, filters: toRequestFilters(filters) },
        { signal: controller.signal },
      );
      saveDownloadedReport(report);
      push({
        variant: 'success',
        title: 'Report downloaded',
        description: USE_MOCK
          ? `${report.filename} (development mock data - no backend was called).`
          : `${report.filename} has been saved.`,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      push({
        variant: 'error',
        title: 'Report could not be downloaded',
        description: toErrorMessage(
          error,
          'Something went wrong while generating the report. Please try again.',
        ),
      });
    } finally {
      downloadAbortRef.current = null;
      setDownloading(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Screening Master Advance Report</h1>
          <p className="page-header__subtitle">
            Filter and download screening data based on selected criteria.
          </p>
        </div>
      </header>

      <section className="report-card" aria-label="Report filters">
        <ReportTypeSelector value={reportType} onChange={handleReportTypeChange} error={errors.reportType} />

        <div className="report-card__filter-head">
          <h2 className="report-card__filter-title">
            <Filter size={17} aria-hidden="true" />
            Filters
          </h2>
          <button type="button" className="link-button" onClick={clearAll}>
            <RotateCcw size={13} aria-hidden="true" />
            Clear All
          </button>
        </div>

        <div className="report-filters">
          <ReportFilterForm
            values={filters}
            errors={errors}
            onFieldChange={handleFieldChange}
            onFieldBlur={handleFieldBlur}
            onDateChange={handleDateChange}
            lookups={{ states, districts, blocks, schools, categories, domains, subDomains }}
          />
        </div>

        <div className="report-card__actions">
          <p className="report-card__actions-note">
            <Info size={14} aria-hidden="true" />
            {USE_MOCK
              ? 'Development build: the report is generated from labelled mock data.'
              : 'The export respects the selected report type and filters.'}
          </p>
          <ReportDownloadButton loading={downloading} onDownload={() => void handleDownload()} />
        </div>
      </section>
    </div>
  );
}
