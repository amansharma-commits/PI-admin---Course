/**
 * Domain types for the Screening Master Advance Report.
 */

export const REPORT_TYPES = [
  { value: 'screening', label: 'Screening' },
  { value: 'profiler-form', label: 'Profiler form' },
  { value: 'advance-screening', label: 'Advance Screening' },
  { value: 'scr-adv-screening-comparision', label: 'Scr-Adv Screening Comparision' },
] as const;

export type ReportTypeId = (typeof REPORT_TYPES)[number]['value'];

export function getReportTypeLabel(value: ReportTypeId): string {
  return REPORT_TYPES.find((type) => type.value === value)?.label ?? value;
}

/** Generic lookup option returned by the lookups API (and by the dev fixture). */
export interface LocationOption {
  id: string;
  name: string;
}

/** All user-editable filter values, stored as raw strings ('' = not set). */
export interface ReportFilters {
  teacherUserId: string;
  mobileNumber: string;
  dateFrom: string;
  dateTo: string;
  stateId: string;
  districtId: string;
  blockId: string;
  schoolId: string;
  screeningCategoryId: string;
  domainId: string;
  subDomainId: string;
}

export const EMPTY_REPORT_FILTERS: ReportFilters = {
  teacherUserId: '',
  mobileNumber: '',
  dateFrom: '',
  dateTo: '',
  stateId: '',
  districtId: '',
  blockId: '',
  schoolId: '',
  screeningCategoryId: '',
  domainId: '',
  subDomainId: '',
};

export type FilterFieldKey = keyof ReportFilters;
export type ReportErrorKey = FilterFieldKey | 'reportType';

export type FilterErrors = Partial<Record<ReportErrorKey, string>>;

/** Request payload posted to the report download endpoint. */
export interface ReportDownloadRequest {
  reportType: ReportTypeId;
  filters: Partial<ReportFilters>;
}

export interface DownloadedReport {
  blob: Blob;
  filename: string;
  contentType: string;
}
