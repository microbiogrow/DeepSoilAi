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

export function setSyncUserId(userId: string | null) {
  currentSyncUserId = userId;
}

function cursorStorageKey(): string {
  return currentSyncUserId ? `sync:lastCursor:${currentSyncUserId}` : 'sync:lastCursor';
}

export async function fetchDelta(params: { since?: string; cursor?: string; limit?: number } = {}): Promise<DeltaResponse> {
  const search = new URLSearchParams();
  if (params.since) search.set('since', params.since);
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.limit) search.set('limit', String(params.limit));
  const path = `/sync/delta?${search.toString()}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  if (anyWindow?.electronAPI?.apiFetch) {
    const r = await anyWindow.electronAPI.apiFetch(path);
    if (!r?.ok) {
      // Extract detailed error info from response body
      const errorCode = r?.body?.error?.code || r?.body?.error || '';
      const errorMsg = r?.body?.error?.message || r?.body?.message || '';
      const detail = errorCode ? `${errorCode}: ${errorMsg}` : errorMsg;
      throw new Error(`Delta fetch failed: ${r?.status || 0}${detail ? ` — ${detail}` : ''} (auth: ${r?.auth || 'unknown'})`);
    }
    return r.body as DeltaResponse;
  }
  // Fallback to direct fetch in environments without preload bridge
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, { method: 'GET' });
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
