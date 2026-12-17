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

const DEBUG = process.env.EXPO_PUBLIC_API_DEBUG === 'true';

function log(...args: unknown[]) {
  if (DEBUG) console.log('[ApiClient]', ...args);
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
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', headers = {}, body, skipAuth = false } = options;
  const url = constructApiUrl(path);
  const retryable = method === 'GET' || method === 'HEAD';

  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Source-System': 'mobile',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  };

  // Attach auth token
  if (!skipAuth) {
    const token = await getAccessToken();
    log(`auth token: ${token ? 'present' : 'missing'}`);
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

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, fetchOptions);

      // On 401, invalidate cached token and retry once
      if (response.status === 401 && !skipAuth) {
        cachedToken = null;
        const newToken = await getAccessToken();
        if (newToken && newToken !== requestHeaders['Authorization']?.replace('Bearer ', '')) {
          requestHeaders['Authorization'] = `Bearer ${newToken}`;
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
