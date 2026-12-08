import { API_BASE_URL, ApiError } from './config';

export interface ApiRequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * Minimal fetch wrapper: relative URL resolution, JSON credentials, and
 * consistent error handling (including expired sessions).
 */
export async function apiFetch(
  path: string,
  init: RequestInit & ApiRequestOptions = {},
): Promise<Response> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const { headers, signal, ...rest } = init;

  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      ...rest,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  if (response.status === 401 || response.status === 403) {
    throw new ApiError('Your session has expired. Please sign in again.', response.status);
  }

  return response;
}

/** Executes a GET request against the JSON lookups endpoint. */
export async function fetchLookupJson(
  path: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await apiFetch(path, { method: 'GET', ...(signal ? { signal } : {}) });

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }

  return response.json();
}

/** Best-effort extraction of a human-readable message from a failed response. */
export async function readErrorMessage(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = (await response.json()) as { message?: unknown; error?: unknown };
      const message = typeof body.message === 'string' ? body.message : body.error;
      if (typeof message === 'string' && message.trim()) {
        return message.trim();
      }
    } else {
      const text = (await response.text()).trim();
      if (text && text.length < 300) {
        return text;
      }
    }
  } catch {
    // Fall through to the generic message below.
  }
  return `The request failed (${response.status} ${response.statusText || 'error'}).`;
}
