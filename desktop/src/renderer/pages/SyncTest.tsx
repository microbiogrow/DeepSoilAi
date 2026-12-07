import React, { useEffect, useState } from 'react';
import { fetchDelta, persistCursor, getLastCursor, applyDeltaToLocal, type DeltaResponse } from '../services/syncClient';
import { useTheme } from '../contexts/ThemeContext';

export default function SyncTest() {
  const { theme } = useTheme();
  const [since, setSince] = useState<string>('');
  const [limit, setLimit] = useState<number>(100);
  const [delta, setDelta] = useState<DeltaResponse | null>(null);
  const [applied, setApplied] = useState<{ created: number; updated: number; deleted: number; cursor: string | null } | null>(null);
  const [totals, setTotals] = useState<{ created: number; updated: number; deleted: number; cursor: string | null } | null>(null);
  const [alignment, setAlignment] = useState<Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: string }>>([]);
  const [selectedSample, setSelectedSample] = useState<string | null>(null);
  const [details, setDetails] = useState<{ sampleId: string; slides: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions?: string[] }> } | null>(null);
  const [conflicts, setConflicts] = useState<Array<{ id:number; type:string; entity_id:string; message:string }>>([]);
  const [outbox, setOutbox] = useState<Array<{ id:number; op:string; type:string; entity_id:string; status:string; retries:number; last_error:string|null; created_at:string; updated_at:string; reason?:string; retryable?:boolean; nextAttemptHint?:string }>>([]);
  const [authRequired, setAuthRequired] = useState<{ status:number; message:string } | null>(null);
  const [metrics, setMetrics] = useState<{ attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number; last_outbox_run:string|null } | null>(null);
  const [tenantDbInfo, setTenantDbInfo] = useState<{ mode: string; tenant?: { organization_id?: string|null; farm_id?: string|null; project_id?: string|null } | null; dbPath?: string; samplesCount?: number } | null>(null);

  useEffect(() => {
    // Load totals on mount
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (anyWindow?.electronAPI?.getSyncStats) {
      anyWindow.electronAPI.getSyncStats().then(setTotals).catch(() => {});
    }
    if (anyWindow?.electronAPI?.getMetrics) {
      anyWindow.electronAPI.getMetrics().then(setMetrics).catch(() => {});
    }
    if (anyWindow?.electronAPI?.getTenantDbInfo) {
      anyWindow.electronAPI.getTenantDbInfo().then((info: any) => {
        if (info) setTenantDbInfo(info);
      }).catch(() => {});
    }
    // Subscribe to auth-required
    if (anyWindow?.electronAPI?.onAuthRequired) {
      anyWindow.electronAPI.onAuthRequired((info: { status:number; message:string }) => {
        setAuthRequired(info);
      });
    }
  }, []);

  const loadTenantDbInfo = async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.getTenantDbInfo) return;
    try {
      const info = await anyWindow.electronAPI.getTenantDbInfo();
      if (info) setTenantDbInfo(info);
    } catch {
      // ignore
    }
  };

  const loadAlignment = async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.getAlignmentStatus) return;
    try {
      const rows = await anyWindow.electronAPI.getAlignmentStatus('sync');
      setAlignment(rows || []);
      await loadTenantDbInfo();
    } catch {
      // ignore
    }
  };

  const loadConflicts = async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.getSyncConflicts) return;
    try {
      const rows = await anyWindow.electronAPI.getSyncConflicts();
      setConflicts((rows || []).map((r: any) => ({ id: r.id, type: r.type, entity_id: r.entity_id, message: r.message })));
    } catch {
      // ignore
    }
  };

  const loadOutbox = async (status?: 'pending'|'sent'|'error'|'conflict') => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.getOutbox) return;
    try {
      const items = await anyWindow.electronAPI.getOutbox(status);
      setOutbox(items || []);
      await loadTenantDbInfo();
    } catch {
      // ignore
    }
  };

  const flushOutbox = async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.flushOutboxNow) return;
    await anyWindow.electronAPI.flushOutboxNow();
    await loadOutbox();
    if (anyWindow?.electronAPI?.getMetrics) {
      const m = await anyWindow.electronAPI.getMetrics();
      setMetrics(m);
    }
  };

  const retryOutboxItem = async (id: number) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.retryOutboxItem) return;
    await anyWindow.electronAPI.retryOutboxItem(id);
    await loadOutbox();
  };

  const cancelOutboxItem = async (id: number) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.cancelOutboxItem) return;
    await anyWindow.electronAPI.cancelOutboxItem(id);
    await loadOutbox();
  };

  const resolveConflict = async (id: number, action: 'accept_server'|'force_client') => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.resolveSyncConflict) return;
    await anyWindow.electronAPI.resolveSyncConflict(id, action);
    loadConflicts();
  };

  const loadDetails = async (sampleId: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (!anyWindow?.electronAPI?.getAlignmentDetails) return;
    try {
      const d = await anyWindow.electronAPI.getAlignmentDetails(sampleId);
      setDetails(d);
      setSelectedSample(sampleId);
    } catch {
      // ignore
    }
  };
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showOnlyIncomplete, setShowOnlyIncomplete] = useState<boolean>(false);

  const onFetchSince = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetchDelta({
        since: since || undefined,
        limit
      });
      setDelta(resp);
      persistCursor(resp.cursor);
      const stats = await applyDeltaToLocal(resp);
      setApplied(stats);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  const onFetchCursor = async () => {
    setLoading(true);
    setError(null);
    try {
      const cursor = getLastCursor();
      const resp = await fetchDelta({
        cursor: cursor || undefined,
        limit
      });
      setDelta(resp);
      persistCursor(resp.cursor);
      const stats = await applyDeltaToLocal(resp);
      setApplied(stats);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  const panelStyle = {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.primary,
    color: theme.colors.text.primary,
  };
  const panelMutedStyle = {
    backgroundColor: theme.colors.surface.secondary,
    borderColor: theme.colors.border.primary,
    color: theme.colors.text.primary,
  };
  const inputStyle = {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.primary,
    color: theme.colors.text.primary,
  };
  const primaryButtonStyle = {
    backgroundColor: theme.colors.surface.secondary,
    borderColor: theme.colors.border.primary,
    color: theme.colors.text.primary,
  };

  return (
    <div className="p-4 space-y-4" style={{ color: theme.colors.text.primary }}>
      {authRequired && (
        <div className="p-2 rounded text-sm flex items-center justify-between border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.status.error, color: theme.colors.status.error }}>
          <span>{authRequired.message} (HTTP {authRequired.status}). Please sign in to continue.</span>
          <a href="#/login" className="underline">Go to Login</a>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Sync Delta Test</h1>
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>
          Last Cursor: {getLastCursor() || 'none'}
        </div>
      </div>

      {tenantDbInfo && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-2 rounded border" style={panelStyle}>
            <div className="font-semibold mb-1">Local DB Mode</div>
            <div>Mode: {tenantDbInfo.mode}</div>
            <div>Samples: {tenantDbInfo.samplesCount ?? 0}</div>
          </div>
          <div className="p-2 rounded border" style={panelStyle}>
            <div className="font-semibold mb-1">Tenant Context</div>
            <div>org: {tenantDbInfo.tenant?.organization_id || '—'}</div>
            <div>farm: {tenantDbInfo.tenant?.farm_id || '—'}</div>
            <div>project: {tenantDbInfo.tenant?.project_id || '—'}</div>
          </div>
          <div className="p-2 rounded border" style={panelStyle}>
            <div className="font-semibold mb-1">DB Path</div>
            <div>{tenantDbInfo.dbPath || '—'}</div>
          </div>
        </div>
      )}

      {metrics && (
        <div className="grid grid-cols-5 gap-2 text-xs">
          <div className="p-2 rounded border" style={panelStyle}>Attempts: <span className="font-semibold">{metrics.attempts}</span></div>
          <div className="p-2 rounded border" style={panelStyle}>Successes: <span className="font-semibold" style={{ color: theme.colors.status.success }}>{metrics.successes}</span></div>
          <div className="p-2 rounded border" style={panelStyle}>Conflicts: <span className="font-semibold" style={{ color: theme.colors.status.warning }}>{metrics.conflicts}</span></div>
          <div className="p-2 rounded border" style={panelStyle}>Errors: <span className="font-semibold" style={{ color: theme.colors.status.error }}>{metrics.errors}</span></div>
          <div className="p-2 rounded border" style={panelStyle}>Auth Errors: <span className="font-semibold" style={{ color: theme.colors.status.error }}>{metrics.auth_errors}</span></div>
          <div className="col-span-5" style={{ color: theme.colors.text.secondary }}>Last Outbox Run: {metrics.last_outbox_run || 'never'}</div>
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-sm">Since (ISO 8601)</label>
        <input
          className="border rounded px-2 py-1 w-full"
          style={inputStyle}
          placeholder="2026-02-03T00:00:00Z"
          value={since}
          onChange={(e) => setSince(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm">Limit</label>
        <input
          type="number"
          className="border rounded px-2 py-1 w-32"
          style={inputStyle}
          value={limit}
          onChange={(e) => setLimit(parseInt(e.target.value || '100', 10))}
        />
      </div>

      <div className="flex gap-2">
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={onFetchSince} disabled={loading}>
          Fetch by Since
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={onFetchCursor} disabled={loading}>
          Fetch by Cursor
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={loadAlignment} disabled={loading}>
          Refresh Alignment
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={loadConflicts} disabled={loading}>
          Refresh Conflicts
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={() => loadOutbox('pending')} disabled={loading}>
          View Outbox (Pending)
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={() => loadOutbox('error')} disabled={loading}>
          View Outbox (Errors)
        </button>
        <button className="px-3 py-1 rounded border" style={primaryButtonStyle} onClick={flushOutbox} disabled={loading}>
          Flush Now
        </button>
        <div className="flex items-center gap-2 ml-auto">
          <label className="text-sm">Status Filter</label>
          <select className="border rounded px-2 py-1 text-sm" style={inputStyle} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="aligned">Aligned</option>
            <option value="missing_slides">Missing Slides</option>
            <option value="missing_frames">Missing Frames</option>
            <option value="missing_media">Missing Media</option>
          </select>
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={showOnlyIncomplete} onChange={(e) => setShowOnlyIncomplete(e.target.checked)} />
            Show only incomplete
          </label>
        </div>
      </div>

      {loading && <div className="text-sm" style={{ color: theme.colors.text.secondary }}>Loading…</div>}
      {error && <div className="text-sm" style={{ color: theme.colors.status.error }}>Error: {error}</div>}

      {delta && (
        <div className="space-y-2">
          <div className="text-sm">Cursor: {delta.cursor || 'null'}</div>
          {applied && (
            <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Applied - created: {applied.created}, updated: {applied.updated}, deleted: {applied.deleted}</div>
          )}
          {totals && (
            <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Totals - created: {totals.created}, updated: {totals.updated}, deleted: {totals.deleted}</div>
          )}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <h2 className="font-medium">Created ({delta.created.length})</h2>
              <ul className="text-xs space-y-1">
                {delta.created.map((c) => (
                  <li key={`c-${c.type}-${c.id}`}>{c.type} · {c.id} · {c.updatedAt}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-medium">Updated ({delta.updated.length})</h2>
              <ul className="text-xs space-y-1">
                {delta.updated.map((u) => (
                  <li key={`u-${u.type}-${u.id}`}>{u.type} · {u.id} · {u.updatedAt}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-medium">Tombstones ({delta.tombstones.length})</h2>
              <ul className="text-xs space-y-1">
                {delta.tombstones.map((t) => (
                  <li key={`t-${t.type}-${t.id}`}>{t.type} · {t.id} · {t.deletedAt}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {alignment.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-medium">Per-Sample Alignment</h2>
          <table className="text-sm w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={panelMutedStyle}>
                <th className="text-left p-2 border">Sample ID</th>
                <th className="text-left p-2 border">Name</th>
                <th className="text-left p-2 border">Slides</th>
                <th className="text-left p-2 border">Frames</th>
                <th className="text-left p-2 border">Media</th>
                <th className="text-left p-2 border">Status</th>
                <th className="text-left p-2 border">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(alignment
                .filter((row) => (statusFilter === 'all' ? true : row.status === statusFilter))
                .filter((row) => (showOnlyIncomplete ? row.status !== 'aligned' : true))
              ).map((row) => (
                <tr key={`al-${row.sampleId}`}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{row.sampleId}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{row.name}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{row.slidesCount}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{row.framesCount}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{row.mediaCount}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>
                    <span className="px-2 py-1 rounded text-xs" style={{ backgroundColor: theme.colors.surface.secondary, color: row.status === 'aligned' ? theme.colors.status.success : theme.colors.status.warning }}>{row.status}</span>
                  </td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>
                    <button className="px-2 py-1 rounded border" style={primaryButtonStyle} onClick={() => loadDetails(row.sampleId)}>Details</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {details && selectedSample && (
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Details for {selectedSample}</h3>
                <button
                  className="px-2 py-1 rounded text-xs border"
                  style={primaryButtonStyle}
                  onClick={async () => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const anyWindow: any = window as any;
                    if (!anyWindow?.electronAPI?.reconcileSample || !selectedSample) return;
                    try {
                      const res = await anyWindow.electronAPI.reconcileSample(selectedSample);
                      await loadDetails(selectedSample);
                      await loadAlignment();
                      setError(null);
                    } catch (e: any) {
                      setError(e?.message || String(e));
                    }
                  }}
                >
                  Reconcile Sample
                </button>
              </div>
              <table className="text-xs w-full border mt-2" style={{ borderColor: theme.colors.border.primary }}>
                <thead>
                  <tr style={panelMutedStyle}>
                    <th className="text-left p-2 border">Slide ID</th>
                    <th className="text-left p-2 border">Name</th>
                    <th className="text-left p-2 border">Grid Positions</th>
                    <th className="text-left p-2 border">Frames</th>
                    <th className="text-left p-2 border">Media</th>
                    <th className="text-left p-2 border">Orphan Media</th>
                    <th className="text-left p-2 border">Missing Grid (top 5)</th>
                  </tr>
                </thead>
                <tbody>
                  {details.slides.map((sl) => (
                    <tr key={`det-${sl.slideId}`}>
                      <td className="p-2 border">{sl.slideId}</td>
                      <td className="p-2 border">{sl.name}</td>
                      <td className="p-2 border">{sl.gridPositions}</td>
                      <td className="p-2 border">{sl.frames}</td>
                      <td className="p-2 border">{sl.media}</td>
                      <td className="p-2 border">{sl.orphanMedia}</td>
                      <td className="p-2 border">{(sl.missingGridPositions || []).slice(0,5).join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-xs mt-2" style={{ color: theme.colors.text.secondary }}>Hint: capture frames for missing grid positions to complete alignment; ensure no orphan media remains.</div>
            </div>
          )}
          {conflicts.length > 0 && (
            <div className="space-y-2 mt-6">
              <h2 className="font-medium">Sync Conflicts</h2>
              <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
                <thead>
                  <tr style={panelMutedStyle}>
                    <th className="text-left p-2 border">ID</th>
                    <th className="text-left p-2 border">Type</th>
                    <th className="text-left p-2 border">Entity</th>
                    <th className="text-left p-2 border">Message</th>
                    <th className="text-left p-2 border">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {conflicts.map((c) => (
                    <tr key={`conf-${c.id}`}>
                      <td className="p-2 border">{c.id}</td>
                      <td className="p-2 border">{c.type}</td>
                      <td className="p-2 border">{c.entity_id}</td>
                      <td className="p-2 border">{c.message}</td>
                      <td className="p-2 border flex gap-2">
                        <button className="px-2 py-1 rounded border" style={primaryButtonStyle} onClick={() => resolveConflict(c.id, 'accept_server')}>Accept Server</button>
                        <button className="px-2 py-1 rounded border" style={primaryButtonStyle} onClick={() => resolveConflict(c.id, 'force_client')}>Force Client</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {outbox.length > 0 && (
            <div className="space-y-2 mt-6">
              <h2 className="font-medium">Outbox Queue</h2>
              <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
                <thead>
                  <tr style={panelMutedStyle}>
                    <th className="text-left p-2 border">ID</th>
                    <th className="text-left p-2 border">Op</th>
                    <th className="text-left p-2 border">Type</th>
                    <th className="text-left p-2 border">Entity</th>
                    <th className="text-left p-2 border">Status</th>
                    <th className="text-left p-2 border">Retries</th>
                    <th className="text-left p-2 border">Reason</th>
                    <th className="text-left p-2 border">Retryable</th>
                    <th className="text-left p-2 border">Next Attempt</th>
                    <th className="text-left p-2 border">Last Error</th>
                    <th className="text-left p-2 border">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {outbox.map((o) => (
                    <tr key={`out-${o.id}`}>
                      <td className="p-2 border">{o.id}</td>
                      <td className="p-2 border">{o.op}</td>
                      <td className="p-2 border">{o.type}</td>
                      <td className="p-2 border">{o.entity_id}</td>
                      <td className="p-2 border">{o.status}</td>
                      <td className="p-2 border">{o.retries}</td>
                      <td className="p-2 border">{o.reason || ''}</td>
                      <td className="p-2 border">{typeof o.retryable === 'boolean' ? (o.retryable ? 'yes' : 'no') : ''}</td>
                      <td className="p-2 border">{o.nextAttemptHint || ''}</td>
                      <td className="p-2 border">{o.last_error || ''}</td>
                      <td className="p-2 border flex gap-2">
                        <button className="px-2 py-1 rounded border" style={primaryButtonStyle} onClick={() => retryOutboxItem(o.id)} disabled={o.status === 'pending'}>
                          Retry
                        </button>
                        <button className="px-2 py-1 rounded border" style={primaryButtonStyle} onClick={() => cancelOutboxItem(o.id)}>
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
