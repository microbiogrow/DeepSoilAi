/**
 * Secure secret storage backed by Electron `safeStorage`.
 *
 * Replaces `keytar` (unmaintained native module that fails to build against
 * newer Electron ABI). Secrets are encrypted with the OS keychain/DPAPI via
 * `safeStorage` and written to `{userData}/secure-store.json` (mode 0600).
 *
 * Accounts are plain strings: `'api-key'` for the Cloud Sync key, or the user's
 * email for saved credentials.
 */
import { app, safeStorage } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

const STORE_FILENAME = 'secure-store.json';
const STORE_VERSION = 1;

interface StoreEntry {
  enc?: string; // base64 of safeStorage.encryptString()
  plain?: string; // fallback only when the OS store is unavailable
  updatedAt: string;
}

interface StoreFile {
  version: 1;
  entries: Record<string, StoreEntry>;
}

let cache: StoreFile | null = null;

function storePath(): string {
  return path.join(app.getPath('userData'), STORE_FILENAME);
}

function load(): StoreFile {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(storePath(), 'utf8');
    const parsed = JSON.parse(raw) as StoreFile;
    if (parsed && parsed.version === STORE_VERSION && parsed.entries && typeof parsed.entries === 'object') {
      cache = parsed;
      return cache;
    }
  } catch {
    // first run, or a corrupt file — start fresh
  }
  cache = { version: STORE_VERSION, entries: {} };
  return cache;
}

function save(data: StoreFile): void {
  cache = data;
  try {
    fs.mkdirSync(path.dirname(storePath()), { recursive: true });
    fs.writeFileSync(storePath(), JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('[secure-store] failed to persist:', (err as Error).message);
  }
}

export function isEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

function seal(value: string): StoreEntry {
  const updatedAt = new Date().toISOString();
  if (isEncryptionAvailable()) {
    try {
      return { enc: safeStorage.encryptString(value).toString('base64'), updatedAt };
    } catch (err) {
      console.error('[secure-store] encryption failed, storing unsealed:', (err as Error).message);
    }
  }
  return { plain: value, updatedAt };
}

function open(entry: StoreEntry | undefined): string | null {
  if (!entry) return null;
  if (entry.enc) {
    try {
      return safeStorage.decryptString(Buffer.from(entry.enc, 'base64'));
    } catch (err) {
      console.error('[secure-store] decryption failed:', (err as Error).message);
      return null;
    }
  }
  return entry.plain ?? null;
}

export function getSecret(account: string): string | null {
  return open(load().entries[account]);
}

export function setSecret(account: string, value: string): void {
  const data = load();
  data.entries[account] = seal(value);
  save(data);
}

export function deleteSecret(account: string): boolean {
  const data = load();
  if (!(account in data.entries)) return false;
  delete data.entries[account];
  save(data);
  return true;
}

export function listAccounts(): string[] {
  return Object.keys(load().entries);
}

/** First account matching the predicate (e.g. an email for credential autofill). */
export function findAccount(predicate: (account: string) => boolean): string | null {
  return listAccounts().find(predicate) ?? null;
}

/** Remove every account except the ones listed. Used by "forget credentials". */
export function deleteAllExcept(keep: string[]): void {
  const data = load();
  let changed = false;
  for (const account of Object.keys(data.entries)) {
    if (!keep.includes(account)) {
      delete data.entries[account];
      changed = true;
    }
  }
  if (changed) save(data);
}
