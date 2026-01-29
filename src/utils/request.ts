/**
 * HTTP request utilities: buildQueryString and fetch with timeout (AbortController).
 * No API key exposure in logs; optional hooks for logging.
 */

import {
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
  SEARCH_PARAM_MAP,
} from '../constants';
import {
  GuardianAPIError,
  GuardianAuthError,
  GuardianRateLimitError,
  GuardianTimeoutError,
} from '../errors';

/**
 * Build query string from options object (camelCase -> API kebab-case).
 * Arrays are joined with commas.
 */
export function buildQueryString(
  extraParams: Record<string, unknown> | undefined,
  apiKey: string
): string {
  const params = new URLSearchParams();
  if (apiKey) params.set('api-key', apiKey);
  if (!extraParams || typeof extraParams !== 'object') return params.toString();

  for (const [key, value] of Object.entries(extraParams)) {
    if (value === undefined || value === null) continue;
    const paramName =
      SEARCH_PARAM_MAP[key] ??
      key.replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '');
    const str = Array.isArray(value) ? value.join(',') : String(value);
    params.set(paramName, str);
  }
  return params.toString();
}

export interface RequestOptions {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
  signal?: AbortSignal | undefined;
}

/**
 * Perform a GET request to the Guardian API with timeout (AbortController).
 * Throws GuardianAuthError (401), GuardianRateLimitError (429), GuardianAPIError (non-2xx),
 * GuardianTimeoutError on timeout.
 */
export async function request<T = unknown>(
  path: string,
  params: Record<string, unknown>,
  options: RequestOptions
): Promise<T> {
  const pathNorm = path.startsWith('/') ? path : `/${path}`;
  const query = buildQueryString(params, options.apiKey);
  const sep = pathNorm.includes('?') ? '&' : '?';
  const url = `${options.baseUrl}${pathNorm}${sep}${query || buildQueryString({}, options.apiKey)}`;

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal ?? controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GuardianTimeoutError('Request timed out', err);
    }
    const message = err instanceof Error ? err.message : String(err);
    const cause = err instanceof Error ? err : undefined;
    throw new GuardianAPIError(`Network error: ${message}`, { cause });
  }
  clearTimeout(timeoutId);

  let text: string;
  try {
    text = await response.text();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const cause = err instanceof Error ? err : undefined;
    throw new GuardianAPIError(`Failed to read response: ${message}`, { cause });
  }

  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (response.ok) {
      throw new GuardianAPIError(`Invalid JSON response: ${text.slice(0, 200)}`);
    }
    // If response is not OK, we'll handle the error status below, ignoring the JSON parse failure
  }

  if (!response.ok) {
    const msg = (data.message as string) ?? response.statusText ?? `HTTP ${response.status}`;

    if (response.status === 401) {
      throw new GuardianAuthError(`Unauthorized: ${msg}`);
    }
    if (response.status === 429) {
      throw new GuardianRateLimitError(`Rate limit exceeded: ${msg}`);
    }

    throw new GuardianAPIError(`API error (${response.status}): ${msg}`, { status: response.status });
  }

  const responseObj = data.response as Record<string, unknown> | undefined;
  if (responseObj?.status === 'error') {
    throw new GuardianAPIError(responseObj.message as string || 'Guardian API error');
  }

  return data as T;
}

export { DEFAULT_BASE_URL };
