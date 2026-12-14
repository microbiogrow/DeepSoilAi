/**
 * API Key Identity Resolution Service
 *
 * On startup (or when API key is set), calls GET /api/keys/whoami
 * to resolve the full identity of the key owner. Caches the result
 * for use by all renderer components without needing JWT.
 *
 * Replaces the old JWT-based authClient.ts and supabase user fetching.
 */

export interface ApiKeyIdentity {
  userId: string;
  email: string | null;
  planId: string;
  planName: string;
  role: string;
  labs: Array<{ id: string; name: string }>;
  resolvedAt: string; // ISO timestamp
}

let cachedIdentity: ApiKeyIdentity | null = null;
let resolvePromise: Promise<ApiKeyIdentity | null> | null = null;

const IDENTITY_CACHE_KEY = 'apiKeyIdentity';
const IDENTITY_CACHE_MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes

function getApi(): any {
  return (window as any).electronAPI || {};
}

/**
 * Load cached identity from localStorage (survives page reloads).
 */
function loadCachedIdentity(): ApiKeyIdentity | null {
  try {
    const raw = window.localStorage.getItem(IDENTITY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ApiKeyIdentity;
    // Invalidate if too old
    if (Date.now() - new Date(parsed.resolvedAt).getTime() > IDENTITY_CACHE_MAX_AGE_MS) {
      window.localStorage.removeItem(IDENTITY_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveCachedIdentity(identity: ApiKeyIdentity): void {
  try {
    window.localStorage.setItem(IDENTITY_CACHE_KEY, JSON.stringify(identity));
  } catch { /* ignore */ }
}

/**
 * Resolve the API key identity via the backend /api/keys/whoami endpoint.
 * Uses the main process apiFetch proxy which attaches the API key auth headers.
 */
export async function resolveApiKeyIdentity(): Promise<ApiKeyIdentity | null> {
  // Return cached if still fresh
  if (cachedIdentity) {
    const age = Date.now() - new Date(cachedIdentity.resolvedAt).getTime();
    if (age < IDENTITY_CACHE_MAX_AGE_MS) return cachedIdentity;
  }

  // Deduplicate concurrent calls
  if (resolvePromise) return resolvePromise;

  resolvePromise = (async () => {
    try {
      const api = getApi();
      const r = await api.apiFetch?.('/api/keys/whoami', { method: 'GET' });
      if (!r?.ok) {
        console.warn('[ApiKeyIdentity] whoami failed:', r?.status, r?.body);
        // The main process resolves identity independently and persists it.
        // If the renderer proxy failed (stale JWT, race, transient), use that.
        try {
          const main = await api.getApiKeyIdentity?.();
          const id = main?.identity;
          if (id?.userId) {
            const identity: ApiKeyIdentity = {
              userId: id.userId,
              email: id.email ?? null,
              planId: id.planId || 'free',
              planName: id.planName || id.planId || 'Free',
              role: id.role || 'user',
              labs: Array.isArray(id.labs) ? id.labs : [],
              resolvedAt: new Date().toISOString(),
            };
            cachedIdentity = identity;
            saveCachedIdentity(identity);
            return identity;
          }
        } catch { /* best-effort */ }
        return null;
      }
      const body = r.body;
      const identity: ApiKeyIdentity = {
        userId: body.userId || '',
        email: body.email || null,
        planId: body.planId || 'free',
        planName: body.planName || body.planId || 'Free',
        role: body.role || 'user',
        labs: Array.isArray(body.labs) ? body.labs : [],
        resolvedAt: new Date().toISOString(),
      };
      cachedIdentity = identity;
      saveCachedIdentity(identity);
      // Sync identity back to main process so auth:get-user-id and sync work
      try {
        await api.setApiKeyIdentity?.(identity);
      } catch { /* best-effort */ }
      console.log('[ApiKeyIdentity] Resolved:', identity.email || 'no email', 'labs:', identity.labs.length);
      return identity;
    } catch (err) {
      console.warn('[ApiKeyIdentity] Resolve error:', err);
      return null;
    } finally {
      resolvePromise = null;
    }
  })();

  return resolvePromise;
}

/**
 * Get the currently cached identity. Does NOT trigger a network call.
 */
export function getApiKeyIdentity(): ApiKeyIdentity | null {
  if (cachedIdentity) return cachedIdentity;
  // Try localStorage fallback
  const stored = loadCachedIdentity();
  if (stored) cachedIdentity = stored;
  return cachedIdentity;
}

/**
 * Get the active lab ID (first owned lab), or null if none.
 */
export function getActiveLabId(): string | null {
  const identity = getApiKeyIdentity();
  if (!identity || identity.labs.length === 0) return null;
  return identity.labs[0].id;
}

/**
 * Clear the cached identity (e.g., when API key changes).
 */
export function clearApiKeyIdentity(): void {
  cachedIdentity = null;
  resolvePromise = null;
  try { window.localStorage.removeItem(IDENTITY_CACHE_KEY); } catch {}
}

/**
 * Register IPC listener for identity changes from main process.
 */
export function onApiKeyIdentityChange(callback: (identity: ApiKeyIdentity | null) => void): () => void {
  const api = getApi();
  const unsubscribe = api.onApiKeyState?.((info: { status: string; identity?: ApiKeyIdentity | null }) => {
    if (info.status === 'resolved' && info.identity) {
      cachedIdentity = info.identity;
      saveCachedIdentity(info.identity);
      callback(info.identity);
    } else if (info.status === 'cleared') {
      clearApiKeyIdentity();
      callback(null);
    }
  });
  return typeof unsubscribe === 'function' ? unsubscribe : () => {};
}
