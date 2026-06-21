/**
 * Multi-Farm Connection Store
 *
 * Persists API key connections to multiple farms on the lab's desktop.
 * When a lab processes a sample for Farmer A, the sync layer looks up
 * Farmer A's API key here and routes the sync request with that key.
 *
 * Stored in: {userData}/farm-connections.json
 */

import { app } from 'electron';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface FarmConnection {
  id: string; // uuid, local identifier
  farmLabel: string; // user-given name, e.g. "Green Acres"
  ownerEmail: string; // farmer's email (from verify response)
  ownerId: string; // farmer's Supabase user ID
  apiKey: string; // the dsa_k_live_* key (plaintext, stored locally only)
  scopes: string[];
  verifiedAt: string; // ISO timestamp of last verification
  createdAt: string; // when this connection was added
  activeSampleCount: number; // rough counter of samples routed through this key
  autoSubmit: boolean; // auto-sync samples? (default false — manual send only)
}

interface ConnectionStoreData {
  version: 1;
  connections: FarmConnection[];
  lastSyncAt: string | null;
}

const DATA_VERSION = 1;

function getStorePath(): string {
  const userData = app.getPath('userData');
  return path.join(userData, 'farm-connections.json');
}

let _cache: ConnectionStoreData | null = null;

function load(): ConnectionStoreData {
  if (_cache) return _cache;
  const filePath = getStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw);
      if (data && data.version === DATA_VERSION && Array.isArray(data.connections)) {
        _cache = data;
        return data;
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
    fs.mkdirSync(path.dirname(getStorePath()), { recursive: true });
    fs.writeFileSync(getStorePath(), JSON.stringify(data, null, 2), 'utf8');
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

export function addConnection(conn: Omit<FarmConnection, 'id' | 'createdAt' | 'activeSampleCount' | 'autoSubmit'> & { autoSubmit?: boolean }): FarmConnection {
  const data = load();
  const newConn: FarmConnection = {
    ...conn,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    activeSampleCount: 0,
    autoSubmit: conn.autoSubmit ?? false, // default OFF — manual sends only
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
  Object.assign(conn, patch);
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
};
