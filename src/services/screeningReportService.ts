/**
 * Screening Master Advance Report download service.
 *
 * POST {VITE_REPORT_ENDPOINT}
 *   body: { reportType, filters }   (only non-empty filters are sent)
 *   200:  file stream; `Content-Disposition` filename is preserved when present.
 *
 * Without API configuration, development builds use the labelled fixture in
 * `services/mock/mockReportService.ts`.
 */
import type { DownloadedReport, ReportDownloadRequest } from '../types/report';
import { ApiConfigError, ApiError, REPORT_ENDPOINT, USE_MOCK } from './config';
import { apiFetch, readErrorMessage } from './http';
import { mockDownloadReport } from './mock/mockReportService';

const FALLBACK_BASENAME = 'screening-master-advance-report';

/** Removes empty values so the backend only receives active filters. */
export function buildRequestPayload(request: ReportDownloadRequest): ReportDownloadRequest {
  const filters = Object.fromEntries(
    Object.entries(request.filters).filter(([, value]) => value !== ''),
  ) as ReportDownloadRequest['filters'];

  return { reportType: request.reportType, filters };
}

function filenameFromDisposition(header: string | null, contentType: string): string {
  if (header) {
    const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1]);
      } catch {
        // Fall through to the plain filename variant.
      }
    }
    const plainMatch = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
    if (plainMatch?.[1]) return plainMatch[1].trim();
  }

  const extension = contentType.includes('csv')
    ? 'csv'
    : contentType.includes('spreadsheet') || contentType.includes('excel')
      ? 'xlsx'
      : contentType.includes('pdf')
        ? 'pdf'
        : 'bin';
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `${FALLBACK_BASENAME}_${stamp}.${extension}`;
}

async function apiDownloadReport(
  request: ReportDownloadRequest,
  signal?: AbortSignal,
): Promise<DownloadedReport> {
  if (!REPORT_ENDPOINT) {
    throw new ApiConfigError(
      'Report API is not configured. Set VITE_API_BASE_URL and VITE_REPORT_ENDPOINT in .env (see .env.example).',
    );
  }

  const response = await apiFetch(REPORT_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/octet-stream, text/csv, application/pdf, application/json',
    },
    body: JSON.stringify(buildRequestPayload(request)),
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
  const blob = await response.blob();

  // Some APIs report errors with HTTP 200 + JSON - surface them instead of
  // downloading a "file" that contains an error payload.
  if (contentType.includes('application/json')) {
    const text = await blob.text();
    let message = '';
    try {
      const parsed = JSON.parse(text) as { message?: unknown; error?: unknown };
      const raw = typeof parsed.message === 'string' ? parsed.message : parsed.error;
      if (typeof raw === 'string') message = raw;
    } catch {
      // Not JSON after all - keep the generic message.
    }
    throw new ApiConfigError(message || 'The report could not be generated.');
  }

  return {
    blob,
    contentType,
    filename: filenameFromDisposition(
      response.headers.get('content-disposition'),
      contentType,
    ),
  };
}

export function downloadScreeningReport(
  request: ReportDownloadRequest,
  options: { signal?: AbortSignal } = {},
): Promise<DownloadedReport> {
  if (USE_MOCK) {
    if (options.signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    return mockDownloadReport(request);
  }
  return apiDownloadReport(request, options.signal);
}

/** Triggers a browser save dialog for an in-memory file. */
export function saveDownloadedReport({ blob, filename }: DownloadedReport): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser a tick to start the download before revoking.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
