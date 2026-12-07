/**
 * Multi-Farm Connection Store
 *
 * Persists API key connections to multiple farms on the lab's desktop.
 * When a lab processes a sample for Farmer A, the sync layer looks up
 * Farmer A's API key here and routes the sync request with that key.
 *
 * Stored in: {userData}/farm-connections.json
 *
 * Secrets: the farmer API key is encrypted at rest with Electron's
 * `safeStorage` (Keychain-backed on macOS). Legacy plaintext entries are
 * migrated to the sealed form on first load. The key never leaves the main
 * process — IPC handlers return `sanitizeConnection()` copies instead.
 */

import { app, safeStorage } from 'electron';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface FarmConnection {
  id: string; // uuid, local identifier
  farmLabel: string; // user-given name, e.g. "Green Acres"
  ownerEmail: string; // farmer's email (from verify response)
  ownerId: string; // farmer's Supabase user ID
  apiKey: string; // the dsa_k_live_* key (in memory only)
  scopes: string[];
  verifiedAt: string; // ISO timestamp of last verification
  createdAt: string; // when this connection was added
  activeSampleCount: number; // rough counter of samples routed through this key
  autoSubmit: boolean; // auto-sync samples? (default true — use the UI toggle to disable)
}

/** Shape written to disk: the secret is sealed, never plaintext when possible. */
interface StoredFarmConnection extends Omit<FarmConnection, 'apiKey'> {
  apiKey?: string; // legacy plaintext (migrated away on load)
  apiKeyEnc?: string; // base64 of safeStorage.encryptString()
}

interface ConnectionStoreData {
  version: 1;
  connections: FarmConnection[];
  lastSyncAt: string | null;
}

interface StoredConnectionStoreData {
  version: 1;
  connections: StoredFarmConnection[];
  lastSyncAt: string | null;
}

const DATA_VERSION = 1;

function getStorePath(): string {
  const userData = app.getPath('userData');
  return path.join(userData, 'farm-connections.json');
}

let _cache: ConnectionStoreData | null = null;

/** Encrypt a secret for disk storage. Falls back to plaintext only if the OS
 *  keychain-backed store is unavailable, so the connection still works. */
function sealSecret(plain: string): Pick<StoredFarmConnection, 'apiKey' | 'apiKeyEnc'> {
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return { apiKeyEnc: safeStorage.encryptString(plain).toString('base64') };
    }
  } catch {
    // fall through
  }
  console.warn('[FarmConnections] safeStorage unavailable — storing key unsealed');
  return { apiKey: plain };
}

function openSecret(rec: StoredFarmConnection): string {
  if (rec.apiKeyEnc) {
    try {
      return safeStorage.decryptString(Buffer.from(rec.apiKeyEnc, 'base64'));
    } catch (err) {
      console.error('[FarmConnections] failed to decrypt stored key:', (err as Error).message);
    }
  }
  return rec.apiKey || '';
}

function load(): ConnectionStoreData {
  if (_cache) return _cache;
  const filePath = getStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw) as StoredConnectionStoreData;
      if (data && data.version === DATA_VERSION && Array.isArray(data.connections)) {
        const needsMigration = data.connections.some((c) => !c.apiKeyEnc && Boolean(c.apiKey));
        _cache = {
          version: DATA_VERSION,
          connections: data.connections.map((c) => ({
            ...c,
            apiKey: openSecret(c),
          })),
          lastSyncAt: data.lastSyncAt ?? null,
        };
        if (needsMigration) save(_cache);
        return _cache;
      }
    }
  } catch {
    // corrupted file → start fresh
  }
  _cache = { version: DATA_VERSION, connections: [], lastSyncAt: null };
  return _cache;
}

function save(data: ConnectionStoreData): void {
  _cache = data;
  try {
    const stored: StoredConnectionStoreData = {
      version: DATA_VERSION,
      lastSyncAt: data.lastSyncAt,
      connections: data.connections.map(({ apiKey, ...rest }) => ({
        ...rest,
        ...sealSecret(apiKey),
      })),
    };
    fs.mkdirSync(path.dirname(getStorePath()), { recursive: true });
    fs.writeFileSync(getStorePath(), JSON.stringify(stored, null, 2), { encoding: 'utf8', mode: 0o600 });
  } catch (err) {
    console.error('[FarmConnections] Failed to persist:', (err as Error).message);
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export function getConnections(): FarmConnection[] {
  return load().connections;
}

export function getConnection(farmId: string): FarmConnection | undefined {
  return load().connections.find((c) => c.id === farmId);
}

/** Find a connection by owner (farmer) ID. Used when a sample is tagged with an owner. */
export function getConnectionByOwner(ownerId: string): FarmConnection | undefined {
  return load().connections.find((c) => c.ownerId === ownerId);
}

/** Find a connection by API key (used during sync to match incoming data). */
export function getConnectionByKey(apiKey: string): FarmConnection | undefined {
  return load().connections.find((c) => c.apiKey === apiKey);
}

/** Masked key for display in the renderer (never send the real key over IPC). */
export function maskApiKey(apiKey: string): string {
  if (!apiKey) return '';
  if (apiKey.length <= 16) return `${apiKey.slice(0, 4)}…`;
  return `${apiKey.slice(0, 12)}…${apiKey.slice(-6)}`;
}

/** Renderer-safe view of a connection: no secret material. */
export function sanitizeConnection(conn: FarmConnection): Omit<FarmConnection, 'apiKey'> & { apiKeyMask: string } {
  const { apiKey, ...rest } = conn;
  return { ...rest, apiKeyMask: maskApiKey(apiKey) };
}

export function addConnection(conn: Omit<FarmConnection, 'id' | 'createdAt' | 'activeSampleCount' | 'autoSubmit'> & { autoSubmit?: boolean }): FarmConnection {
  const data = load();
  const newConn: FarmConnection = {
    ...conn,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    activeSampleCount: 0,
    autoSubmit: conn.autoSubmit ?? true, // default ON — auto-sync samples
  };
  data.connections.push(newConn);
  save(data);
  return newConn;
}

export function removeConnection(id: string): boolean {
  const data = load();
  const idx = data.connections.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  data.connections.splice(idx, 1);
  save(data);
  return true;
}

export function updateConnection(id: string, patch: Partial<Pick<FarmConnection, 'farmLabel' | 'scopes' | 'verifiedAt' | 'autoSubmit'>>): FarmConnection | null {
  const data = load();
  const conn = data.connections.find((c) => c.id === id);
  if (!conn) return null;
  // Strip undefined entries so a partial patch never erases existing values.
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) (conn as any)[key] = value;
  }
  save(data);
  return conn;
}

export function incrementSampleCount(id: string): void {
  const data = load();
  const conn = data.connections.find((c) => c.id === id);
  if (conn) {
    conn.activeSampleCount = (conn.activeSampleCount || 0) + 1;
    save(data);
  }
}

export function touchSync(): void {
  const data = load();
  data.lastSyncAt = new Date().toISOString();
  save(data);
}

export default {
  getConnections,
  getConnection,
  getConnectionByOwner,
  getConnectionByKey,
  addConnection,
  removeConnection,
  updateConnection,
  incrementSampleCount,
  touchSync,
  maskApiKey,
  sanitizeConnection,
};
