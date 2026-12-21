/**
 * Central API client — the single chokepoint for all HTTP communication.
 * Adapted from DSAI_frontend/src/lib/auth/secure-session.ts pattern,
 * rebuilt for React Native with token-based auth (not cookie-based).
 */

import { supabase } from '../supabase/client';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error('EXPO_PUBLIC_API_URL environment variable is not set');
}

/**
 * Refuse plaintext HTTP outside development so bearer tokens are never sent
 * in the clear. Localhost is always allowed for device-simulator development.
 * Parsed with a regex instead of `new URL` because React Native does not
 * polyfill the WHATWG URL constructor.
 */
function validateApiUrl(raw: string): void {
  const match = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/(\[[0-9A-Fa-f:.]+\]|[^/?#@]+)/.exec(
    raw.trim(),
  );
  if (!match) {
    throw new Error(
      'EXPO_PUBLIC_API_URL must be an absolute URL (e.g. https://api.example.com)',
    );
  }
  const protocol = match[1].toLowerCase();
  const host = match[2].replace(/:\d+$/, ''); // strip optional port
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local');
  if (protocol !== 'https' && !isLocal && !__DEV__) {
    throw new Error(
      'EXPO_PUBLIC_API_URL must use HTTPS outside development; plaintext HTTP would expose bearer tokens in transit',
    );
  }
}

validateApiUrl(API_URL);

// Debug logging is development-only: never emit request/auth diagnostics in
// release builds, even if EXPO_PUBLIC_API_DEBUG was baked into the bundle.
const DEBUG = __DEV__ && process.env.EXPO_PUBLIC_API_DEBUG === 'true';

function log(...args: unknown[]) {
  if (DEBUG) console.log('[ApiClient]', ...args);
}

/** URL-encode a single path segment (ids, names) before interpolating it. */
export function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment);
}

// ── Error ────────────────────────────────────────────────────────────────────

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code ?? 'UNKNOWN';
    this.details = details;
  }
}

// ── Token management ─────────────────────────────────────────────────────────

let cachedToken: string | null = null;
let tokenPromise: Promise<string | null> | null = null;

async function getAccessToken(): Promise<string | null> {
  // Return cached token if available
  if (cachedToken) return cachedToken;

  // Deduplicate concurrent token requests
  if (tokenPromise) return tokenPromise;

  tokenPromise = (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token ?? null;
      if (token) cachedToken = token;
      return token;
    } catch (error) {
      log('getAccessToken error', error);
      return null;
    } finally {
      tokenPromise = null;
    }
  })();

  return tokenPromise;
}

/**
 * Ask Supabase to refresh the session and return the fresh access token.
 * If the refresh token itself was rejected (revoked/expired), the local
 * session is cleared so the app returns to the sign-in screen instead of
 * looping on a dead token. Network failures leave the session intact.
 */
async function refreshAccessToken(): Promise<string | null> {
  try {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) {
      const status = (error as { status?: number }).status;
      if (status === 400 || status === 401 || status === 403) {
        cachedToken = null;
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {
          // Local sign-out is best-effort; the caller still surfaces the 401.
        });
      }
      log('refreshSession failed', error);
      return null;
    }
    const token = data.session?.access_token ?? null;
    cachedToken = token;
    return token;
  } catch (error) {
    log('refreshSession error', error);
    return null;
  }
}

export function clearCachedToken(): void {
  cachedToken = null;
}

export function setCachedToken(token: string): void {
  cachedToken = token;
}

// ── URL construction ─────────────────────────────────────────────────────────

export function constructApiUrl(path: string): string {
  const cleanPath = path.replace(/^\//, '').replace(/^api\//, '');
  const base = API_URL.replace(/\/+$/, '');
  const apiBase = base.replace(/\/api\/v1$/, '').replace(/\/api$/, '');
  return `${apiBase}/api/${cleanPath}`;
}

// ── Core request ─────────────────────────────────────────────────────────────

interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  skipAuth?: boolean;
  /** Per-request timeout override in milliseconds. */
  timeoutMs?: number;
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;
const DEFAULT_TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 120000;

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', headers = {}, body, skipAuth = false } = options;
  const url = constructApiUrl(path);
  const retryable = method === 'GET' || method === 'HEAD';

  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const timeoutMs =
    options.timeoutMs ?? (isFormData ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Source-System': 'mobile',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  };

  // Attach auth token
  if (!skipAuth) {
    const token = await getAccessToken();
    if (token) {
      requestHeaders['Authorization'] = `Bearer ${token}`;
    }
  }

  const fetchOptions: RequestInit = {
    method,
    headers: requestHeaders,
  };

  if (body !== undefined && method !== 'GET') {
    fetchOptions.body = isFormData ? body : JSON.stringify(body);
  }

  log(`${method} ${url}`);

  let lastError: Error | null = null;
  let refreshAttempted = false;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    // Fresh AbortController per attempt so each try gets its own deadline.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
      });

      // On 401, explicitly refresh the session once and retry with the new
      // token. A failed refresh surfaces the original 401 below.
      if (response.status === 401 && !skipAuth && !refreshAttempted) {
        refreshAttempted = true;
        cachedToken = null;
        tokenPromise = null;
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          requestHeaders['Authorization'] = `Bearer ${refreshed}`;
          fetchOptions.headers = requestHeaders;
          continue;
        }
      }

      // Parse response
      let data: unknown;
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const errorBody = data as Record<string, unknown> | undefined;
        const message =
          (typeof errorBody?.message === 'string' ? errorBody.message : null) ??
          (typeof errorBody?.error === 'string' ? errorBody.error : null) ??
          `HTTP Error ${response.status}`;
        const code = typeof errorBody?.code === 'string' ? errorBody.code : undefined;
        throw new ApiError(message, response.status, code, data);
      }

      return data as T;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry client errors (4xx except 401 which is handled above)
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401) {
        throw error;
      }

      // Only retry idempotent reads; writes may create duplicates on retry.
      if (!retryable || attempt === MAX_RETRIES) break;

      // Exponential backoff
      const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
      log(`Retry ${attempt + 1}/${MAX_RETRIES} after ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError ?? new Error('Request failed');
}

// ── Convenience methods ─────────────────────────────────────────────────────

export function apiGet<T = unknown>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'GET' });
}

export function apiPost<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'POST', body });
}

export function apiPut<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'PUT', body });
}

export function apiPatch<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'PATCH', body });
}

export function apiDelete<T = unknown>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'DELETE' });
}

export function apiUpload<T = unknown>(
  path: string,
  formData: FormData,
  options?: Omit<RequestOptions, 'method' | 'body'>,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: 'POST', body: formData });
}