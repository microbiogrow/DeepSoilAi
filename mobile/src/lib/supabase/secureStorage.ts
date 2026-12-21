/**
 * Supabase auth-session storage backed by expo-secure-store.
 *
 * Why: Supabase persists the auth session (access + refresh tokens) as a JSON
 * string. The previous implementation stored it in plain AsyncStorage, which
 * leaves bearer tokens readable on disk (and in localStorage on web). This
 * adapter:
 *
 *  - native (iOS/Android): stores the session in SecureStore (iOS Keychain /
 *    Android Keystore-encrypted SharedPreferences). SecureStore rejects values
 *    over roughly 2048 bytes on some iOS releases, and a session JSON with two
 *    JWTs can exceed that, so large values are split into chunks of at most
 *    1500 UTF-8 bytes (chunks never split surrogate pairs). The chunk count is
 *    written last and acts as the commit point; a missing or corrupt chunk is
 *    treated as "no session" and cleaned up.
 *  - web: falls back to AsyncStorage (localStorage), because SecureStore only
 *    supports Android/iOS/tvOS. The mobile web target is a preview surface;
 *    the primary web app uses cookie-based sessions.
 *
 * Upgrading from the plaintext-AsyncStorage build signs the user out once:
 * the legacy key is removed at startup (see cleanupLegacySessionStorage).
 * That is deliberate — tokens that sat in plaintext should not be migrated.
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Max UTF-8 bytes per SecureStore value (historical iOS limit is ~2048). */
const CHUNK_MAX_BYTES = 1500;

/** Guard against stale chunks if a previous write crashed midway. */
const MAX_CHUNKS = 32;

const CHUNK_SUFFIX = '--chunk-';
const META_SUFFIX = '--meta';

function chunkKey(key: string, index: number): string {
  return `${key}${CHUNK_SUFFIX}${index}`;
}

function metaKey(key: string): string {
  return `${key}${META_SUFFIX}`;
}

/** UTF-8 byte length of a JS string (surrogate pairs count as 4 bytes). */
function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0xd800 || code >= 0xe000) bytes += 3;
    else {
      i += 1; // skip low surrogate of the pair
      bytes += 4;
    }
  }
  return bytes;
}

/**
 * Split `value` into pieces of at most `maxBytes` UTF-8 bytes without
 * splitting surrogate pairs.
 */
function splitUtf8(value: string, maxBytes: number): string[] {
  const chunks: string[] = [];
  let start = 0;
  let bytes = 0;

  for (let i = 0; i < value.length; ) {
    const code = value.charCodeAt(i);
    let size: number;
    if (code < 0x80) {
      size = 1;
    } else if (code < 0x800) {
      size = 2;
    } else if (code < 0xd800 || code >= 0xe000) {
      size = 3;
    } else if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < value.length &&
      value.charCodeAt(i + 1) >= 0xdc00 &&
      value.charCodeAt(i + 1) <= 0xdfff
    ) {
      size = 4;
      i += 1; // consume the low surrogate as part of this pair
    } else {
      size = 3; // lone surrogate; keep it as-is
    }

    if (bytes + size > maxBytes && i > start) {
      chunks.push(value.slice(start, i));
      start = i;
      bytes = 0;
    }
    bytes += size;
    i += 1;
  }

  if (start < value.length) chunks.push(value.slice(start));
  return chunks;
}

async function safeDelete(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Key absent or already deleted — nothing to clean up.
  }
}

/** Delete chunk metadata and every chunk slot recorded by the metadata. */
async function removeChunked(key: string): Promise<void> {
  let count: number | null = null;
  try {
    const meta = await SecureStore.getItemAsync(metaKey(key));
    if (meta != null) {
      const parsed = Number(meta);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_CHUNKS) {
        count = parsed;
      }
      await safeDelete(metaKey(key));
    }
  } catch {
    // Treat unreadable metadata as "no chunks".
  }
  if (count == null) return;
  await Promise.all(
    Array.from({ length: count }, (_, i) => safeDelete(chunkKey(key, i))),
  );
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return AsyncStorage.getItem(key);
    }

    try {
      const meta = await SecureStore.getItemAsync(metaKey(key));
      if (meta != null) {
        const count = Number(meta);
        if (!Number.isInteger(count) || count < 1 || count > MAX_CHUNKS) {
          await removeChunked(key);
          return null;
        }
        const parts: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const part = await SecureStore.getItemAsync(chunkKey(key, i));
          if (part == null) {
            // Incomplete write (crash mid-save): treat as no session.
            await removeChunked(key);
            return null;
          }
          parts.push(part);
        }
        return parts.join('');
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      // Keychain/keystore errors must not crash the auth bootstrap.
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(key, value);
      return;
    }

    if (utf8ByteLength(value) <= CHUNK_MAX_BYTES) {
      await removeChunked(key);
      await SecureStore.setItemAsync(key, value);
      return;
    }

    await safeDelete(key);
    const chunks = splitUtf8(value, CHUNK_MAX_BYTES);
    if (chunks.length > MAX_CHUNKS) {
      throw new Error(
        `Supabase session payload too large for secure storage (${chunks.length} chunks).`,
      );
    }
    for (let i = 0; i < chunks.length; i += 1) {
      await SecureStore.setItemAsync(chunkKey(key, i), chunks[i]);
    }
    // Commit point: the value is only readable once all chunks are written.
    await SecureStore.setItemAsync(metaKey(key), String(chunks.length));
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(key);
      return;
    }
    await removeChunked(key);
    await safeDelete(key);
  },
};

/**
 * Remove legacy plaintext session keys left by the old AsyncStorage-based
 * client. Called once at startup (best-effort). The user signs in again;
 * plaintext tokens are deliberately not migrated.
 */
export async function cleanupLegacySessionStorage(legacyKeys: string[]): Promise<void> {
  if (Platform.OS === 'web') return; // web keeps using AsyncStorage/localStorage
  await Promise.all(
    legacyKeys.map(async (key) => {
      try {
        const existing = await AsyncStorage.getItem(key);
        if (existing != null) await AsyncStorage.removeItem(key);
      } catch {
        // Best-effort cleanup.
      }
    }),
  );
}