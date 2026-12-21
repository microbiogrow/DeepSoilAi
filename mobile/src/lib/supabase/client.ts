/**
 * Supabase client initialization for React Native.
 * Auth session persistence goes through the SecureStore-backed adapter
 * (expo-secure-store on iOS/Android, AsyncStorage on web) so that bearer
 * tokens are never written to plaintext AsyncStorage. See secureStorage.ts.
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { cleanupLegacySessionStorage, secureStorage } from './secureStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY environment variables',
  );
}

/**
 * supabase-js default storage key: `sb-<first hostname label>-auth-token`.
 * Used to remove the legacy plaintext AsyncStorage session written by the
 * previous client. Parsed with a regex instead of `new URL` because React
 * Native does not polyfill the WHATWG URL constructor.
 */
function defaultStorageKey(baseUrl: string): string | null {
  const match = /^https?:\/\/(\[[0-9A-Fa-f:.]+\]|[^/?#@]+)/i.exec(baseUrl.trim());
  if (!match) return null;
  const host = match[1].replace(/:\d+$/, ''); // strip optional port
  const firstLabel = host.replace(/^\[|\]$/g, '').split('.')[0];
  if (!firstLabel) return null;
  return `sb-${firstLabel}-auth-token`;
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// One-time cleanup: delete the legacy plaintext session from AsyncStorage so
// stale tokens do not linger on disk. Best-effort and non-blocking.
const legacyKey = defaultStorageKey(supabaseUrl);
if (legacyKey) {
  void cleanupLegacySessionStorage([legacyKey]);
}