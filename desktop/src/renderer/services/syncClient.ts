export interface ChangeRecord {
  id: string;
  type: string;
  version?: number | null;
  updatedAt: string;
  data: Record<string, unknown>;
}

export interface TombstoneRecord {
  id: string;
  type: string;
  deletedAt: string;
}

export interface DeltaResponse {
  since: string | null;
  cursor: string | null;
  hasMore: boolean;
  limit: number;
  created: ChangeRecord[];
  updated: ChangeRecord[];
  tombstones: TombstoneRecord[];
}

function getApiBase(): string {
  const envBase = (import.meta as any)?.env?.VITE_API_BASE_URL as string | undefined;
  return envBase?.replace(/\/$/, '') || 'http://localhost:8000/api/v1';
}

let currentSyncUserId: string | null = null;
let currentLabId: string | null = null;

export function setSyncUserId(userId: string | null) {
  currentSyncUserId = userId;
}

/** Set the active lab ID so delta requests can scope to all connected farmers */
export function setSyncLabId(labId: string | null) {
  currentLabId = labId;
}

function cursorStorageKey(): string {
  return currentSyncUserId ? `sync:lastCursor:${currentSyncUserId}` : 'sync:lastCursor';
}

export async function fetchDelta(params: { since?: string; cursor?: string; limit?: number; farmId?: string } = {}): Promise<DeltaResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  if (anyWindow?.electronAPI?.apiFetch) {
    const body: Record<string, any> = { limit: params.limit || 100 };
    if (params.since) body.since = params.since;
    if (params.cursor) body.cursor = params.cursor;
    if (currentLabId) body.lab_id = currentLabId;
    const fetchOpts: any = {
      method: 'POST',
      body: JSON.stringify(body),
    };
    // Route through the farm's API key if a farm is selected
    if (params.farmId) fetchOpts.farmId = params.farmId;
    const r = await anyWindow.electronAPI.apiFetch('/api/v1/sync/delta', fetchOpts);
    if (!r?.ok) {
      const errorCode = r?.body?.error?.code || r?.body?.error || '';
      const errorMsg = r?.body?.error?.message || r?.body?.message || '';
      const detail = errorCode ? `${errorCode}: ${errorMsg}` : errorMsg;
      throw new Error(`Delta fetch failed: ${r?.status || 0}${detail ? ` — ${detail}` : ''} (auth: ${r?.auth || 'unknown'})`);
    }
    return r.body as DeltaResponse;
  }
  const url = `${getApiBase()}/sync/delta`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ since: params.since, cursor: params.cursor, limit: params.limit || 100 }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Delta fetch failed: ${res.status}${text ? ` — ${text}` : ''}`);
  }
  return (await res.json()) as DeltaResponse;
}

export function persistCursor(cursor: string | null) {
  if (cursor) {
    localStorage.setItem(cursorStorageKey(), cursor);
  }
}

export function getLastCursor(): string | null {
  return localStorage.getItem(cursorStorageKey());
}

// Placeholder: apply delta to local DB (SQLite)
export async function applyDeltaToLocal(delta: DeltaResponse): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }>{
  // Persist to SQLite via IPC; future work will reconcile into domain tables
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  if (anyWindow?.electronAPI?.applySyncDelta) {
    return await anyWindow.electronAPI.applySyncDelta(delta);
  }
  // Fallback when IPC is unavailable
  return { created: delta.created.length, updated: delta.updated.length, deleted: delta.tombstones.length, cursor: delta.cursor };
}
