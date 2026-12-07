/**
 * Environment and configuration resolution for the Electron desktop app.
 *
 * Reads .env.local from multiple candidate locations and provides
 * typed accessors for API base URL, API key, Supabase settings,
 * and media bucket configuration.
 */
import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

// ── Constants ────────────────────────────────────────────────────────────
export const DEFAULT_API_BASE = 'https://api.deepsoil.ai/api/v1';
export const DEFAULT_MEDIA_BUCKET = 'sample-media';

let cachedEnvLocalContent: string | null | undefined;

// ── .env.local discovery ─────────────────────────────────────────────────

export function getEnvLocalCandidates(): string[] {
  const candidates = new Set<string>();
  candidates.add(path.resolve(process.cwd(), '.env.local'));
  candidates.add(path.resolve(__dirname, '..', '..', '.env.local'));
  candidates.add(path.resolve(__dirname, '.env.local'));
  try {
    const appPath = app.getAppPath();
    if (appPath) {
      candidates.add(path.resolve(appPath, '.env.local'));
      candidates.add(path.resolve(appPath, '..', '.env.local'));
    }
  } catch { /* best-effort */ }
  try {
    const resourcesPath = (process as any).resourcesPath as string | undefined;
    if (resourcesPath) {
      candidates.add(path.resolve(resourcesPath, '.env.local'));
      candidates.add(path.resolve(resourcesPath, 'app', '.env.local'));
      candidates.add(path.resolve(resourcesPath, 'app.asar.unpacked', '.env.local'));
    }
  } catch { /* best-effort */ }
  return [...candidates];
}

export function getEnvLocalContent(): string | null {
  if (cachedEnvLocalContent !== undefined) return cachedEnvLocalContent;
  for (const envPath of getEnvLocalCandidates()) {
    try {
      if (!fs.existsSync(envPath)) continue;
      cachedEnvLocalContent = fs.readFileSync(envPath, 'utf8');
      console.log(`[config] Loaded .env.local from ${envPath}`);
      return cachedEnvLocalContent;
    } catch { /* continue */ }
  }
  cachedEnvLocalContent = null;
  return null;
}

export function readEnvLocalValue(keys: string[], trimTrailingSlash = false): string | null {
  const content = getEnvLocalContent();
  if (!content) return null;
  for (const key of keys) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escapedKey}\\s*=\\s*(.+)$`, 'm');
    const match = content.match(regex);
    if (match && match[1]) {
      const value = match[1].trim().replace(/^"|"$/g, '');
      return trimTrailingSlash ? value.replace(/\/$/, '') : value;
    }
  }
  return null;
}

// ── Resolvers ────────────────────────────────────────────────────────────

/** Resolve API base from env or .env.local (fallback to production) */
export function resolveApiBase(): string {
  try {
    const envBase = (process.env.API_BASE || '').trim();
    if (envBase) return envBase.replace(/^"|"$/g, '').replace(/\/$/, '');
    const localBase = readEnvLocalValue(['API_BASE', 'VITE_API_BASE_URL'], true);
    if (localBase) return localBase;
  } catch { /* fall through to default */ }
  return DEFAULT_API_BASE;
}

/**
 * Base URL for the versioned API (`/api/v1`), used by storage, media and
 * sync endpoints. `resolveApiBase()` may point at the bare host
 * (e.g. `https://api.deepsoil.ai`) because some endpoints live under
 * `/api/...`; normalize so `/api/v1` is never duplicated.
 */
export function resolveApiV1Base(): string {
  const base = resolveApiBase().replace(/\/$/, '');
  if (/\/api\/v1$/.test(base)) return base;
  return `${base}/api/v1`;
}

/** Resolve API key from env or .env.local */
export function resolveApiKey(): string | null {
  try {
    const envKey = (process.env.API_KEY || process.env.VITE_API_KEY || process.env.DEEPSOIL_DESKTOP_API_KEY || '').trim();
    if (envKey) return envKey.replace(/^"|"$/g, '');
    const localKey = readEnvLocalValue(['API_KEY', 'VITE_API_KEY', 'DEEPSOIL_DESKTOP_API_KEY']);
    if (localKey) return localKey;
  } catch { /* fall through */ }
  return null;
}

/**
 * Resolve the Google geolocation API key.
 * Electron's renderer geolocation uses Google's geolocation web service, so
 * this key must be present in the main process before any window opens.
 */
export function resolveGoogleApiKey(): string | null {
  try {
    const envKey = (process.env.GOOGLE_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
    if (envKey) return envKey.replace(/^"|"$/g, '');
    const localKey = readEnvLocalValue(['GOOGLE_API_KEY', 'GOOGLE_MAPS_API_KEY']);
    if (localKey) return localKey.replace(/^"|"$/g, '');
  } catch { /* fall through */ }
  return null;
}

/** Resolve Supabase env from process or .env.local */
export function resolveSupabaseEnv(): { url: string | null; anonKey: string | null } {
  let url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  let anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  url = url ? url.replace(/^"|"$/g, '') : url;
  anonKey = anonKey ? anonKey.replace(/^"|"$/g, '') : anonKey;
  if (url && anonKey) return { url, anonKey };
  try {
    const localUrl = readEnvLocalValue(['VITE_SUPABASE_URL', 'SUPABASE_URL']);
    const localAnonKey = readEnvLocalValue(['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']);
    if (localUrl || localAnonKey) {
      return { url: localUrl || null, anonKey: localAnonKey || null };
    }
  } catch { /* fall through */ }
  return { url: null, anonKey: null };
}

/**
 * Return the origin (scheme + host + port) of the configured API base.
 * `resolveApiBase()` may or may not include a path (`/api/v1`), so callers
 * must never concatenate request paths onto it directly.
 */
export function resolveApiOrigin(): string {
  try {
    const parsed = new URL(resolveApiBase());
    return parsed.origin;
  } catch {
    return new URL(DEFAULT_API_BASE).origin;
  }
}

const API_VERSION_PREFIX = '/api/v1';

/**
 * Canonical API URL builder for renderer-proxied requests.
 *
 * Accepts every convention currently used by the desktop renderer and maps
 * them onto the backend's two mount styles:
 *
 *   /api/v1/storage/...   -> {origin}/api/v1/storage/...   (versioned routes)
 *   /api/labs/mine        -> {origin}/api/labs/mine        (non-versioned routes)
 *   /storage/presigned-upload -> {origin}/api/v1/storage/presigned-upload
 *   /labs/...             -> {origin}/api/v1/labs/...      (legacy callers)
 *
 * Absolute `http(s)` URLs are returned untouched; callers must validate the
 * origin separately with `isAllowedApiUrl`.
 */
export function buildApiUrl(pathOrUrl: string): string {
  const raw = (pathOrUrl || '').trim();
  const origin = resolveApiOrigin();
  if (!raw) return `${origin}${API_VERSION_PREFIX}`;
  if (/^https?:\/\//i.test(raw)) return raw;

  const path = raw.startsWith('/') ? raw : `/${raw}`;
  if (path === API_VERSION_PREFIX || path.startsWith(`${API_VERSION_PREFIX}/`)) {
    return `${origin}${path}`;
  }
  if (path === '/api' || path.startsWith('/api/')) {
    return `${origin}${path}`;
  }
  return `${origin}${API_VERSION_PREFIX}${path}`;
}

/** True when `url` points at the configured API origin (SSRF guard). */
export function isAllowedApiUrl(url: string): boolean {
  try {
    return new URL(url).origin === resolveApiOrigin();
  } catch {
    return false;
  }
}

/** Resolve media bucket from env or .env.local */
export function resolveMediaBucket(): string {
  try {
    const envBucket = (process.env.MEDIA_BUCKET || process.env.VITE_MEDIA_BUCKET || '').trim();
    if (envBucket) return envBucket.replace(/^"|"$/g, '');
    const localBucket = readEnvLocalValue(['MEDIA_BUCKET', 'VITE_MEDIA_BUCKET']);
    if (localBucket) return localBucket;
  } catch { /* fall through */ }
  return DEFAULT_MEDIA_BUCKET;
}
