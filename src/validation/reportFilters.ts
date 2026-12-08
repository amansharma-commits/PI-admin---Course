/**
 * Input rules for the report filter form.
 *
 * Rules are intentionally conservative: values are only trimmed at the edges
 * and never silently rewritten. Mobile validation follows the application's
 * Indian10-digit number convention (optional +91 / 91 / 0 prefix).
 */
import type {
  FilterErrors,
  ReportErrorKey,
  ReportFilters,
  ReportTypeId,
} from '../types/report';

const TEACHER_ID_PATTERN = /^[A-Za-z0-9._@-]{3,30}$/;
const MOBILE_PATTERN = /^(?:\+91|91|0)?[6-9]\d{9}$/;

/** Removes accidental leading/trailing whitespace only. */
export function sanitizeTeacherUserId(raw: string): string {
  return raw.trim();
}

/** Strips formatting characters so only digits (with optional +91/91/0 prefix) remain. */
export function sanitizeMobileNumber(raw: string): string {
  return raw.replace(/[\s()-]/g, '');
}

export function isValidMobileNumber(raw: string): boolean {
  const value = sanitizeMobileNumber(raw);
  if (value === '') return false;
  // Validate the national number after an optional country/trunk prefix.
  const national = /^(?:\+91|91|0)/.test(value) ? value.replace(/^(?:\+91|91|0)/, '') : value;
  return MOBILE_PATTERN.test(national);
}

export function validateTeacherUserId(raw: string): string | undefined {
  const value = sanitizeTeacherUserId(raw);
  if (value === '') return undefined;
  if (!TEACHER_ID_PATTERN.test(value)) {
    return 'Enter a valid ID (3-30 letters, numbers, or . _ @ - characters).';
  }
  return undefined;
}

export function validateMobileNumber(raw: string): string | undefined {
  if (raw.trim() === '') return undefined;
  if (!isValidMobileNumber(raw)) {
    return 'Enter a valid 10-digit mobile number starting with 6-9.';
  }
  return undefined;
}

export function validateDateRange(from: string, to: string): string | undefined {
  if (from && to && to < from) {
    return 'End date must be on or after the start date.';
  }
  return undefined;
}

export interface ValidationInput {
  reportType: ReportTypeId | '';
  filters: ReportFilters;
}

/**
 * Validates everything required before a download request is built.
 * Returns a (possibly empty) map of field key -> message.
 */
export function validateReportForm({ reportType, filters }: ValidationInput): FilterErrors {
  const errors: FilterErrors = {};

  const setIfPresent = (key: ReportErrorKey, message: string | undefined) => {
    if (message) errors[key] = message;
  };

  if (!reportType) {
    errors.reportType = 'Select a report type to continue.';
  }

  setIfPresent('teacherUserId', validateTeacherUserId(filters.teacherUserId));
  setIfPresent('mobileNumber', validateMobileNumber(filters.mobileNumber));

  const dateError = validateDateRange(filters.dateFrom, filters.dateTo);
  setIfPresent('dateFrom', dateError);
  setIfPresent('dateTo', dateError);

  return errors;
}

/** Trims and formats raw form values into the API request shape. */
export function toRequestFilters(filters: ReportFilters): ReportFilters {
  return {
    ...filters,
    teacherUserId: sanitizeTeacherUserId(filters.teacherUserId),
    mobileNumber: sanitizeMobileNumber(filters.mobileNumber),
  };
}
