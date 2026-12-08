/**
 * API configuration.
 *
 * The app talks to a real backend only when `VITE_API_BASE_URL` is configured
 * (see `.env.example`). Without it, development builds fall back to the clearly
 * labelled fixtures in `services/mock/` so the screen stays fully usable while
 * the backend is being wired up. Production builds refuse to serve mock data
 * unless `VITE_USE_MOCK=1` is explicitly set (demo builds only).
 */

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '';
const rawReportEndpoint = import.meta.env.VITE_REPORT_ENDPOINT ?? '';
const rawLookupsEndpoint = import.meta.env.VITE_LOOKUPS_ENDPOINT ?? '';

export const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '');

const requestedMock =
  import.meta.env.VITE_USE_MOCK === '1' || import.meta.env.VITE_USE_MOCK === 'true';

export const REPORT_ENDPOINT = rawReportEndpoint.trim();
export const LOOKUPS_ENDPOINT = rawLookupsEndpoint.trim();
export const EXEC_REPORT_ENDPOINT = (import.meta.env.VITE_EXEC_REPORT_ENDPOINT ?? '').trim();
export const EXEC_STUDENTS_ENDPOINT = (import.meta.env.VITE_EXEC_STUDENTS_ENDPOINT ?? '').trim();

/**
 * True when requests are served by the development fixture instead of a real API.
 * Exposed so the UI can show an explicit "mock data" notice.
 */
export const USE_MOCK =
  requestedMock || (import.meta.env.DEV && API_BASE_URL === '');

/** Thrown when the app is pointed at a backend that is missing required config. */
export class ApiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiConfigError';
  }
}

/** Thrown for HTTP-level failures (network, 4xx, 5xx, expired session...). */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Normalises any thrown value into a message that is safe to show to the user. */
export function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiConfigError || error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.name !== 'AbortError' && error.message) {
    return error.message;
  }
  return fallback;
}
