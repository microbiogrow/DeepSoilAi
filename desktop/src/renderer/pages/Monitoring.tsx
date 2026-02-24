import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';

interface Metrics {
  attempts: number;
  successes: number;
  conflicts: number;
  errors: number;
  auth_errors: number;
  last_outbox_run: string | null;
}

export default function Monitoring() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  // Known cloud read endpoints (GET) provided by cloud team
  const ENDPOINTS = {
    // Paths are relative to API_BASE (which already includes /api/v1)
    samples: ['/soil-samples?limit=20', '/samples?limit=20'],
    // slides: no list endpoint; only single slide by id: `/api/slides/:slideId`
  } as const;

  const getCachedEndpoint = (key: keyof typeof ENDPOINTS): string | null => {
    try { return window.localStorage.getItem(`cloudEndpoint:${key}`); } catch { return null; }
  };
  const setCachedEndpoint = (key: keyof typeof ENDPOINTS, path: string) => {
    try { window.localStorage.setItem(`cloudEndpoint:${key}`, path); } catch { /* ignore */ }
  };
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [conflicts, setConflicts] = useState<Array<{ id:number; type:string; entity_id:string; message:string }>>([]);
  const [outboxPending, setOutboxPending] = useState<number>(0);
  const [outboxErrors, setOutboxErrors] = useState<number>(0);
  const [outboxConflicts, setOutboxConflicts] = useState<number>(0);
  const [showPendingList, setShowPendingList] = useState<boolean>(false);
  const [showRetryableOnly, setShowRetryableOnly] = useState<boolean>(false);
  const [pendingItems, setPendingItems] = useState<Array<{id:number; op:string; type:string; entity_id:string}>>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [trend, setTrend] = useState<Array<{ ts:string; batch_size:number; status:string; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }>>([]);
  const [serverEvents, setServerEvents] = useState<Array<{ ts:string; route:string; method:string; status:number; counts?:{created:number;updated:number;deleted:number}; conflicts?:number; detail?:string }>>([]);
  const [samplesCount, setSamplesCount] = useState<number>(0);
  const [dbPath, setDbPath] = useState<string>('');
  const [apiBase, setApiBase] = useState<string>('');
  const [apiHealth, setApiHealth] = useState<string>('');
  const [tokenTail, setTokenTail] = useState<string>('');
  const [apiKeyPresent, setApiKeyPresent] = useState<boolean>(false);
  const [authStatus, setAuthStatus] = useState<string>('unknown');
  const [outboxErrorsList, setOutboxErrorsList] = useState<Array<{id:number; type:string; entity_id:string; last_error:string|null; reason?:string; retryable?:boolean; nextAttemptHint?:string}>>([]);
  const [cloudSamples, setCloudSamples] = useState<Array<any>>([]);
  const [cloudSamplesStatus, setCloudSamplesStatus] = useState<string>('');
  const [cloudSlides, setCloudSlides] = useState<Array<any>>([]);
  const [cloudSlidesStatus, setCloudSlidesStatus] = useState<string>('');
  const [slideIdInput, setSlideIdInput] = useState<string>('');
  const [cloudMedia, setCloudMedia] = useState<Array<any>>([]);
  const [cloudMediaStatus, setCloudMediaStatus] = useState<string>('');
  const [recentMedia, setRecentMedia] = useState<Array<any>>([]);
  const [uploadStatuses, setUploadStatuses] = useState<Record<string, { ok: boolean; path?: string; error?: string|null }>>({});
  const [toast, setToast] = useState<{ message: string; kind: 'success'|'error' }|null>(null);
  const [linkStatuses, setLinkStatuses] = useState<Record<string, { ok: boolean; path?: string; error?: string|null }>>({});
  const [diagLogs, setDiagLogs] = useState<Array<{ ts:string; message:string; data?: any }>>([]);
  const [tenantDbInfo, setTenantDbInfo] = useState<{ mode:string; tenant:any; dbPath:string; samplesCount:number }|null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;

  const loadMetrics = async () => {
    if (!anyWindow?.electronAPI?.getMetrics) return;
    try {
      const m = await anyWindow.electronAPI.getMetrics();
      setMetrics(m || null);
    } catch {
      // ignore
    }
  };

  const loadTrend = async () => {
    if (!anyWindow?.electronAPI?.getMetricsTrend) return;
    try {
      const t = await anyWindow.electronAPI.getMetricsTrend(30);
      setTrend(t || []);
    } catch {
      // ignore
    }
  };

  const loadConflictCount = async () => {
    if (!anyWindow?.electronAPI?.getSyncConflicts) return;
    try {
      const rows = await anyWindow.electronAPI.getSyncConflicts();
      setConflicts((rows || []).map((r: any) => ({ id: r.id, type: r.type, entity_id: r.entity_id, message: r.message })));
    } catch {
      // ignore
    }
  };

  const loadOutboxCounts = async () => {
    if (!anyWindow?.electronAPI?.getOutbox) return;
    try {
      const [pending, errors, conflicts] = await Promise.all([
        anyWindow.electronAPI.getOutbox('pending'),
        anyWindow.electronAPI.getOutbox('error'),
        anyWindow.electronAPI.getOutbox('conflict')
      ]);
      setOutboxPending((pending || []).length);
      setOutboxErrors((errors || []).length);
      setOutboxConflicts((conflicts || []).length);
      setPendingItems((pending || []).slice(0, 10).map((p: any) => ({ id: p.id, op: p.op, type: p.type, entity_id: p.entity_id })));
      setOutboxErrorsList((errors || []).slice(0, 10).map((e: any) => ({
        id: e.id,
        type: e.type,
        entity_id: e.entity_id,
        last_error: e.last_error,
        reason: e.reason,
        retryable: e.retryable,
        nextAttemptHint: e.nextAttemptHint
      })));
    } catch {
      // ignore
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await Promise.all([
      loadMetrics(),
      loadTrend(),
      loadConflictCount(),
      loadOutboxCounts()
    ]);
    setLoading(false);
  };

  useEffect(() => {
    // Subscribe to lightweight diag logs from main
    if (anyWindow?.electronAPI?.onDiagLog) {
      anyWindow.electronAPI.onDiagLog((entry: { ts:string; message:string; data?: any }) => {
        setDiagLogs(prev => {
          const next = [entry, ...prev];
          return next.slice(0, 20);
        });
      });
    }
    if (anyWindow?.electronAPI?.getTenantDbInfo) {
      anyWindow.electronAPI.getTenantDbInfo().then((info: any) => {
        if (info) setTenantDbInfo(info);
      }).catch(() => {});
    }
    // Initial recent media load on mount
    loadRecentMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadServerEvents = async () => {
    try {
      // Prefer main-process proxy to avoid CORS
      if (anyWindow?.electronAPI?.apiFetch) {
        const r = await anyWindow.electronAPI.apiFetch('/monitor/events?limit=20');
        if (r?.ok && r?.body?.events) {
          setServerEvents(r.body.events || []);
          return;
        }
        // If proxy call fails or returns non-ok, avoid direct fetch to prevent 500 spam
        setServerEvents([]);
        return;
      }
      // If proxy is unavailable, skip direct fetch in production to avoid console 500s
    } catch {
      // ignore
    }
  };

  const loadCloudSamples = async () => {
    try {
      setCloudSamplesStatus('');
      if (!anyWindow?.electronAPI?.apiFetch) { setCloudSamplesStatus('bridge unavailable'); return; }
      // Try cached path first, then known endpoints.
      const cached = getCachedEndpoint('samples');
      const candidates = cached ? [cached, ...ENDPOINTS.samples] : [...ENDPOINTS.samples];
      let r: any = null;
      for (const p of candidates) {
        // eslint-disable-next-line no-await-in-loop
        r = await anyWindow.electronAPI.apiFetch(p);
        if (r?.ok && (Array.isArray(r?.body) || Array.isArray(r?.body?.samples))) { setCachedEndpoint('samples', p); break; }
      }
      if (r?.ok && Array.isArray(r?.body)) {
        setCloudSamples(r.body);
        setCloudSamplesStatus(`loaded ${r.body.length} (auth: ${r?.auth || 'n/a'})`);
      } else if (r?.ok && Array.isArray(r?.body?.samples)) {
        setCloudSamples(r.body.samples);
        setCloudSamplesStatus(`loaded ${r.body.samples.length} (auth: ${r?.auth || 'n/a'})`);
      } else {
        setCloudSamples([]);
        const status = r?.status ?? 0;
        const note = status === 403 ? 'insufficient scopes; use JWT or request elevation' : `unavailable (status ${status})`;
        setCloudSamplesStatus(`${note} (auth: ${r?.auth || 'n/a'})`);
      }
    } catch (e: any) {
      setCloudSamples([]);
      setCloudSamplesStatus(e?.message || 'error');
    }
  };

  const loadCloudSlides = async () => {
    try {
      setCloudSlidesStatus('');
      if (!anyWindow?.electronAPI?.apiFetch) { setCloudSlidesStatus('bridge unavailable'); return; }
      // No list endpoint; require a slideId to fetch a single slide.
      const id = (slideIdInput || '').trim();
      if (!id) { setCloudSlides([]); setCloudSlidesStatus('enter a slideId to fetch'); return; }
      const r: any = await anyWindow.electronAPI.apiFetch(`/api/slides/${encodeURIComponent(id)}`);
      if (r?.ok && r?.body) {
        const item = Array.isArray(r.body) ? r.body[0] : r.body;
        setCloudSlides(item ? [item] : []);
        const count = item ? 1 : 0;
        setCloudSlidesStatus(`loaded ${count} (auth: ${r?.auth || 'n/a'})`);
      } else {
        setCloudSlides([]);
        const status = r?.status ?? 0;
        const note = status === 403 ? 'insufficient scopes; use JWT or request elevation' : `unavailable (status ${status})`;
        setCloudSlidesStatus(`${note} (auth: ${r?.auth || 'n/a'})`);
      }
    } catch (e: any) {
      setCloudSlides([]);
      setCloudSlidesStatus(e?.message || 'error');
    }
  };

  const loadCloudMedia = async () => {
    try {
      setCloudMediaStatus('');
      if (!anyWindow?.electronAPI?.apiFetch) { setCloudMediaStatus('bridge unavailable'); return; }
      const candidates = ['/media?limit=20', '/media/files?limit=20', '/cloud/media?limit=20', '/data/media?limit=20', '/sync/media?limit=20'];
      let r: any = null;
      for (const p of candidates) {
        // eslint-disable-next-line no-await-in-loop
        r = await anyWindow.electronAPI.apiFetch(p);
        if (r?.ok && (Array.isArray(r?.body) || Array.isArray(r?.body?.media))) break;
      }
      if (r?.ok && Array.isArray(r?.body)) {
        setCloudMedia(r.body);
        setCloudMediaStatus(`loaded ${r.body.length} (auth: ${r?.auth || 'n/a'})`);
      } else if (r?.ok && Array.isArray(r?.body?.media)) {
        setCloudMedia(r.body.media);
        setCloudMediaStatus(`loaded ${r.body.media.length} (auth: ${r?.auth || 'n/a'})`);
      } else {
        setCloudMedia([]);
        const status = r?.status ?? 0;
        const note = status === 403 ? 'insufficient scopes; use JWT or request elevation' : `unavailable (status ${status})`;
        setCloudMediaStatus(`${note} (auth: ${r?.auth || 'n/a'})`);
      }
    } catch (e: any) {
      setCloudMedia([]);
      setCloudMediaStatus(e?.message || 'error');
    }
  };

  useEffect(() => {
    refreshAll();
    loadServerEvents();
    // Diagnostics: samples count and DB path (per-tenant)
    if (anyWindow?.electronAPI?.getTenantDbInfo) {
      anyWindow.electronAPI.getTenantDbInfo().then((info: any) => {
        if (info) {
          setTenantDbInfo(info);
          setSamplesCount(info.samplesCount ?? 0);
          setDbPath(info.dbPath || '');
        }
      }).catch(() => {});
    }
    // API diagnostics
    if (anyWindow?.electronAPI?.getApiBase) {
      anyWindow.electronAPI.getApiBase().then((r: { base: string }) => setApiBase(r?.base || '')).catch(() => {});
    }
    if (anyWindow?.electronAPI?.getApiKeyPresent) {
      anyWindow.electronAPI.getApiKeyPresent().then((r: { keyPresent: boolean }) => setApiKeyPresent(Boolean(r?.keyPresent))).catch(() => setApiKeyPresent(false));
    }
    if (anyWindow?.electronAPI?.apiHealth) {
      anyWindow.electronAPI.apiHealth().then((res: any) => {
        const reachable = res?.status && res.status > 0;
        const label = res?.ok ? 'ok' : (reachable ? `reachable (status ${res.status})` : 'unreachable');
        setApiHealth(label);
      }).catch(() => setApiHealth('unreachable'));
    }
    // Token diagnostics
    if (anyWindow?.electronAPI?.getAuthToken) {
      anyWindow.electronAPI.getAuthToken().then((r: { token?: string }) => {
        const t = r?.token || '';
        setTokenTail(t ? `${t.slice(-12)}` : 'none');
      }).catch(() => setTokenTail('none'));
    }
    // Refresh monitoring data every 15 seconds (reduced from 5s to minimize log spam)
    const timer = setInterval(() => { refreshAll(); loadServerEvents(); }, 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear auth banner when recent metrics show successes and no auth errors
  useEffect(() => {
    const s = metrics?.successes ?? 0;
    const ae = metrics?.auth_errors ?? 0;
    if (s > 0 && ae === 0 && banner) {
      setBanner(null);
    }
  }, [metrics]);

  useEffect(() => {
    if (anyWindow?.electronAPI?.onAuthRequired) {
      anyWindow.electronAPI.onAuthRequired((info: { status:number; message:string }) => {
        setBanner(`${info.message} (HTTP ${info.status}). Please sign in.`);
      });
    }
  }, []);

  // Listen for background upload status events
  useEffect(() => {
    if (anyWindow?.electronAPI?.onMediaUploadStatus) {
      anyWindow.electronAPI.onMediaUploadStatus((info: { id: string; ok: boolean; path?: string; error?: string|null }) => {
        setUploadStatuses(prev => ({ ...prev, [info.id]: { ok: info.ok, path: info.path, error: info.error || null } }));
        if (info.ok) setToast({ message: `✅ Upload OK (${info.id})`, kind: 'success' });
        else if (info.error) setToast({ message: `❌ Upload error: ${info.error}`, kind: 'error' });
      });
    }
    if (anyWindow?.electronAPI?.onMediaLinkStatus) {
      anyWindow.electronAPI.onMediaLinkStatus((info: { id: string; ok: boolean; path?: string; error?: string|null }) => {
        setLinkStatuses(prev => ({ ...prev, [info.id]: { ok: info.ok, path: info.path, error: info.error || null } }));
        if (info.ok) setToast({ message: `🔗 Linked OK (${info.id})`, kind: 'success' });
        else if (info.error) setToast({ message: `❌ Link error: ${info.error}`, kind: 'error' });
      });
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const flushOutbox = async () => {
    if (!anyWindow?.electronAPI?.flushOutboxNow) return;
    await anyWindow.electronAPI.flushOutboxNow();
    await refreshAll();
  };

  const seedDev = async () => {
    try {
      if (!anyWindow?.electronAPI?.seedDevSamples) return;
      const res = await anyWindow.electronAPI.seedDevSamples();
      // Force reload lists
      await refreshAll();
      loadServerEvents();
      setBanner(res?.ok ? `Seeded dev samples (created: ${res.created || 0})` : `Seed failed: ${res?.error || 'unknown error'}`);
      setTimeout(() => setBanner(null), 4000);
    } catch {
      setBanner('Seed failed');
      setTimeout(() => setBanner(null), 4000);
    }
  };

  const enqueueExisting = async () => {
    try {
      if (!anyWindow?.electronAPI?.enqueueExistingDev) return;
      const res = await anyWindow.electronAPI.enqueueExistingDev();
      if (res?.ok) {
        setBanner(`Queued ${res.enqueued ?? 0} item(s); pending: ${res.pending ?? 0}`);
        setTimeout(() => setBanner(null), 3000);
        await refreshAll();
        setShowPendingList(true);
      } else {
        setBanner(`Enqueue failed: ${res?.error || 'unknown'}`);
        setTimeout(() => setBanner(null), 4000);
      }
    } catch {
      setBanner('Enqueue failed');
      setTimeout(() => setBanner(null), 4000);
    }
  };

  const testAuth = async () => {
    try {
      const body = JSON.stringify({ created: [], updated: [], deleted: [] });
      const r = await anyWindow.electronAPI.apiFetch('/sync/changes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      const status = r?.status ?? 0;
      setAuthStatus(`POST /sync/changes → ${status}${r?.ok ? ' (ok)' : ''}`);
      await refreshAll();
    } catch (e) {
      setAuthStatus('auth test failed');
    }
  };

  const loadRecentMedia = async () => {
    try {
      if (!anyWindow?.electronAPI?.getRecentMedia) return;
      const rows = await anyWindow.electronAPI.getRecentMedia(10);
      setRecentMedia(rows || []);
    } catch {
      setRecentMedia([]);
    }
  };

  const uploadMedia = async (id: string) => {
    try {
      if (!anyWindow?.electronAPI?.uploadMediaById) return;
      const res = await anyWindow.electronAPI.uploadMediaById(id);
      setUploadStatuses(prev => ({ ...prev, [id]: { ok: !!res?.ok, path: res?.path, error: res?.error || null } }));
    } catch (e: any) {
      setUploadStatuses(prev => ({ ...prev, [id]: { ok: false, error: e?.message || 'error' } }));
    }
  };

  const reapplyToken = async () => {
    try {
      // Prefer renderer-stored token (localStorage) if available
      let t = '';
      try {
        t = window.localStorage.getItem('authToken') || '';
        if (!t) t = window.localStorage.getItem('supabaseToken') || '';
        if (!t) t = window.localStorage.getItem('sb-access-token') || '';
      } catch {
        // ignore
      }
      // Fallback to main token
      if (!t && anyWindow?.electronAPI?.getAuthToken) {
        const r = await anyWindow.electronAPI.getAuthToken();
        t = r?.token || '';
      }
      if (t) {
        await anyWindow.electronAPI.setAuthToken(t);
        setTokenTail(`${t.slice(-12)}`);
        setBanner('Token re-applied; account restored if valid');
        setTimeout(() => setBanner(null), 2500);
      } else {
        setBanner('No token in main; please Login');
        setTimeout(() => setBanner(null), 3000);
      }
    } catch {
      setBanner('Token reapply failed');
      setTimeout(() => setBanner(null), 3000);
    }
  };

  const goToLogin = async () => {
    try {
      // Clear main token to trigger RequireAuth redirect; main will broadcast
      if (anyWindow?.electronAPI?.setAuthToken) {
        await anyWindow.electronAPI.setAuthToken('');
      }
      try { navigate('/login', { replace: true }); } catch {}
      setBanner('Routing to Login…');
      setTimeout(() => setBanner(null), 1500);
    } catch {
      setBanner('Unable to open Login');
      setTimeout(() => setBanner(null), 2000);
    }
  };

  return (
    <div className="p-4 space-y-4" style={{ color: theme.colors.text.primary }}>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Monitoring</h1>
        <button className="px-3 py-1 rounded" onClick={refreshAll} disabled={loading}
          style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary }}>
          Refresh
        </button>
      </div>

      {tenantDbInfo && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded p-3">
            <div className="font-semibold mb-1">Local DB Mode</div>
            <div>Mode: <span className="font-mono">{tenantDbInfo.mode}</span></div>
            <div>Samples: <span className="font-mono">{tenantDbInfo.samplesCount}</span></div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded p-3">
            <div className="font-semibold mb-1">Tenant Context</div>
            <div className="font-mono break-all text-[11px]">
              org: {tenantDbInfo.tenant?.organization_id || '—'}<br />
              farm: {tenantDbInfo.tenant?.farm_id || '—'}<br />
              project: {tenantDbInfo.tenant?.project_id || '—'}
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded p-3">
            <div className="font-semibold mb-1">DB Path</div>
            <div className="font-mono break-all text-[11px]">{tenantDbInfo.dbPath}</div>
          </div>
        </div>
      )}

      {/* API diagnostics */}
      <div className="text-xs" style={{ color: theme.colors.text.secondary }}>
        API base: <span className="font-mono" style={{ color: theme.colors.text.primary }}>{apiBase || 'unknown'}</span> · Health: <span>{apiHealth || 'unreachable'}</span>
        <button
          className="ml-2 px-2 py-0.5 rounded border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          onClick={async () => {
            try {
              const res = await anyWindow.electronAPI.apiHealth();
              const reachable = res?.status && res.status > 0;
              const label = res?.ok ? 'ok' : (reachable ? `reachable (status ${res.status})` : 'unreachable');
              setApiHealth(label);
            } catch {
              setApiHealth('unreachable');
            }
          }}
        >Recheck</button>
        <span className="ml-3">Token: <span className="font-mono">{tokenTail}</span></span>
        <span className="ml-3">API key: <span className="font-mono" style={{ color: apiKeyPresent ? theme.colors.status.success : theme.colors.status.error }}>{apiKeyPresent ? 'present' : 'none'}</span></span>
        <button className="ml-2 px-2 py-0.5 rounded border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          onClick={async () => {
            try {
              // Simple prompt to paste an API key at runtime
              const k = window.prompt('Paste your API key:', '');
              if (k && k.trim()) {
                await anyWindow.electronAPI.setApiKey(k.trim());
                setApiKeyPresent(true);
                setBanner('API key saved');
                setTimeout(() => setBanner(null), 2000);
              }
            } catch {
              setBanner('Failed to save API key');
              setTimeout(() => setBanner(null), 2000);
            }
          }}>Set API Key</button>
        <button className="ml-2 px-2 py-0.5 rounded border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          onClick={reapplyToken}>Reapply Token</button>
        <button className="ml-2 px-2 py-0.5 rounded border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          onClick={testAuth}>Test Auth</button>
        <button className="ml-2 px-2 py-0.5 rounded border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          onClick={goToLogin}>Open Login</button>
        {authStatus && <span className="ml-2">{authStatus}</span>}
      </div>

      {banner && (
        <div className="p-2 rounded text-sm flex items-center gap-2" style={{ backgroundColor: '#3b1f1f', color: theme.colors.status.error }}>
          <span>{banner}</span>
          <Link to="/login" className="underline">Login</Link>
          <button className="ml-auto px-2 py-0.5 rounded border" onClick={() => setBanner(null)}
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>Dismiss</button>
        </div>
      )}

      {toast && (
        <div className="p-2 rounded text-sm" style={{ backgroundColor: toast.kind === 'success' ? '#1f3b2d' : '#3b1f1f', color: toast.kind === 'success' ? theme.colors.status.success : theme.colors.status.error }}>
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        <div className="p-3 rounded border text-sm" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Attempts
          <div className="text-2xl font-semibold">{metrics?.attempts ?? 0}</div>
        </div>
        <div className="p-3 rounded border text-sm" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Successes
          <div className="text-2xl font-semibold" style={{ color: theme.colors.status.success }}>{metrics?.successes ?? 0}</div>
        </div>
        <div className="p-3 rounded border text-sm" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Conflicts
          <div className="text-2xl font-semibold" style={{ color: theme.colors.status.warning }}>{metrics?.conflicts ?? 0}</div>
        </div>
        <div className="p-3 rounded border text-sm" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Errors
          <div className="text-2xl font-semibold" style={{ color: theme.colors.status.error }}>{metrics?.errors ?? 0}</div>
        </div>
        <div className="p-3 rounded border text-sm" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Auth Errors
          <div className="text-2xl font-semibold" style={{ color: theme.colors.status.error }}>{metrics?.auth_errors ?? 0}</div>
        </div>
        <div className="p-3 rounded border text-sm col-span-3 md:col-span-1" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Outbox Pending
          <div className="text-2xl font-semibold">{outboxPending}</div>
        </div>
        <div className="p-3 rounded border text-sm col-span-3 md:col-span-1" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Outbox Errors
          <div className="text-2xl font-semibold">{outboxErrors}</div>
        </div>
        <div className="p-3 rounded border text-sm col-span-3 md:col-span-1" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          Outbox Conflicts
          <div className="text-2xl font-semibold">{outboxConflicts}</div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-2 flex items-center gap-2">
        <button className="px-3 py-1 rounded border" onClick={seedDev}
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
          Load Dev Samples
        </button>
        <button className="px-3 py-1 rounded border" onClick={enqueueExisting}
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
          Queue Existing Samples
        </button>
        <button className="px-3 py-1 rounded border" onClick={flushOutbox}
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
          Flush Outbox
        </button>
        <button className="px-3 py-1 rounded border" onClick={() => setShowPendingList(v => !v)}
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
          {showPendingList ? 'Hide Pending' : 'Show Pending'}
        </button>
      </div>
      {showPendingList && (
        <div className="mt-2 text-xs">
          <div className="font-medium" style={{ color: theme.colors.text.primary }}>Pending Outbox (first 10)</div>
          <table className="w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Op</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Type</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Entity</th>
              </tr>
            </thead>
            <tbody>
              {pendingItems.map((p) => (
                <tr key={`pend-${p.id}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{p.id}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{p.op}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{p.type}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{p.entity_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {outboxErrorsList.length > 0 && (
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1">
                <div className="font-medium" style={{ color: theme.colors.text.primary }}>Recent Outbox Errors (first 10)</div>
                <label className="flex items-center gap-1 text-xs" style={{ color: theme.colors.text.secondary }}>
                  <input
                    type="checkbox"
                    checked={showRetryableOnly}
                    onChange={(event) => setShowRetryableOnly(event.target.checked)}
                  />
                  Retryable only
                </label>
              </div>
              <table className="w-full border" style={{ borderColor: theme.colors.border.primary }}>
                <thead>
                  <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Type</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Entity</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Reason</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Retryable</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Next Attempt</th>
                    <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Error</th>
                  </tr>
                </thead>
                <tbody>
                  {outboxErrorsList
                    .filter((e) => (showRetryableOnly ? e.retryable === true : true))
                    .map((e) => (
                    <tr key={`err-${e.id}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.id}</td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.type}</td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.entity_id}</td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.reason || '—'}</td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>
                        {typeof e.retryable === 'boolean' ? (
                          <span
                            className="px-2 py-1 rounded border"
                            style={{
                              borderColor: theme.colors.border.primary,
                              backgroundColor: theme.colors.surface.secondary,
                              color: theme.colors.text.primary,
                            }}
                          >
                            {e.retryable ? 'retryable' : 'blocked'}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.nextAttemptHint || '—'}</td>
                      <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.last_error || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Last Outbox Run: {metrics?.last_outbox_run || 'never'}</div>

      {/* Diagnostics */}
      <div className="mt-2 text-xs" style={{ color: theme.colors.text.secondary }}>
        Samples in local DB: <span className="font-semibold" style={{ color: theme.colors.text.primary }}>{samplesCount}</span> · DB path: <span className="font-mono">{dbPath}</span>
      </div>

      {/* Upload hook */}
      <div className="mt-4 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Upload Latest Media</h2>
          <button className="px-3 py-1 rounded border" onClick={loadRecentMedia}
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
            Load Recent
          </button>
          <button className="ml-2 px-3 py-1 rounded border" onClick={async () => {
            try {
              if (!anyWindow?.electronAPI?.createDevMedia) return;
              const res = await anyWindow.electronAPI.createDevMedia();
              if (res?.ok) {
                setToast({ message: `📷 Created dev media (${res.filename})`, kind: 'success' });
                // Optimistically update recent list with created record
                if (res.created) {
                  setRecentMedia(prev => {
                    const next = [res.created, ...prev];
                    return next.slice(0, 10);
                  });
                }
                // Refresh recent list to confirm from DB
                await loadRecentMedia();
              } else {
                setToast({ message: `❌ Create media failed: ${res?.error || 'unknown'}`, kind: 'error' });
              }
            } catch (e: any) {
              setToast({ message: `❌ Create media error: ${e?.message || 'error'}`, kind: 'error' });
            }
          }}
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
            Create Dev Media
          </button>
        </div>
        {recentMedia.length === 0 && (
          <div className="mt-2" style={{ color: theme.colors.text.secondary }}>No recent media found.</div>
        )}
        {recentMedia.length > 0 && (
          <table className="w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Filename</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Slide</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Grid</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Depth</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Upload</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentMedia.map((m: any) => {
                const st = uploadStatuses[m.id] || { ok: false };
                const lt = linkStatuses[m.id] || { ok: false };
                return (
                  <tr key={`recent-media-${m.id}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.id}</td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.filename}</td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.slideId}</td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.gridPosition}</td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.depthLevel}</td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>
                      <button className="px-2 py-0.5 rounded border" onClick={() => uploadMedia(m.id)}
                        style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>Upload</button>
                    </td>
                    <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>
                      {st.path ? <span style={{ color: theme.colors.status.success }}>Upload OK</span> : (st.error ? <span style={{ color: theme.colors.status.error }}>{st.error}</span> : '')}
                      {lt.ok ? <span className="ml-2" style={{ color: theme.colors.status.success }}>Linked</span> : (lt.error ? <span className="ml-2" style={{ color: theme.colors.status.error }}>{lt.error}</span> : '')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Diagnostics feed */}
        <div className="mt-3">
          <div className="font-medium" style={{ color: theme.colors.text.primary }}>Diagnostics</div>
          {diagLogs.length === 0 && (
            <div className="text-xs" style={{ color: theme.colors.text.secondary }}>No logs yet.</div>
          )}
          {diagLogs.length > 0 && (
            <div className="text-xs space-y-1" style={{ color: theme.colors.text.secondary }}>
              {diagLogs.map((e, idx) => (
                <div key={`diag-${idx}`} className="flex items-start gap-2">
                  <span className="font-mono">{new Date(e.ts).toLocaleTimeString()}</span>
                  <span>{e.message}</span>
                  {e.data && <span className="font-mono">{JSON.stringify(e.data)}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sparkline for successes over recent runs */}
      {trend.length > 0 && (
        <div className="mt-3">
          <h2 className="font-medium text-sm mb-1" style={{ color: theme.colors.text.primary }}>Recent Successes</h2>
          <Sparkline data={trend.map(t => t.successes)} width={320} height={60} color="#16a34a" />
          <div className="text-xs mt-1" style={{ color: theme.colors.text.secondary }}>Runs: {trend.length} · Max: {Math.max(...trend.map(t => t.successes))}</div>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="space-y-2 mt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Recent Conflicts ({conflicts.length})</h2>
            <button className="px-3 py-1 rounded" onClick={flushOutbox} disabled={loading}
              style={{ backgroundColor: theme.colors.primary, color: theme.colors.text.inverse }}>Flush Outbox</button>
          </div>
          <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Type</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Entity</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Message</th>
              </tr>
            </thead>
            <tbody>
              {conflicts.map((c) => (
                <tr key={`mon-conf-${c.id}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{c.id}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{c.type}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{c.entity_id}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{c.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {serverEvents.length > 0 && (
        <div className="space-y-2 mt-4">
          <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Server Events ({serverEvents.length})</h2>
          <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Time</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Route</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Method</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Status</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Counts</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Conflicts</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {serverEvents.map((e, idx) => (
                <tr key={`evt-${idx}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{new Date(e.ts).toLocaleTimeString()}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.route}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.method}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.status}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.counts ? `${e.counts.created}/${e.counts.updated}/${e.counts.deleted}` : ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.conflicts ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{e.detail ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Cloud Data (samples) */}
      <div className="space-y-2 mt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Cloud Samples</h2>
          <button className="px-3 py-1 rounded border" onClick={loadCloudSamples}
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
            Load
          </button>
        </div>
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Status: {cloudSamplesStatus || 'idle'}</div>
        {cloudSamples.length > 0 && (
          <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Name</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Type</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {cloudSamples.map((s: any) => (
                <tr key={`cloud-sample-${s.id || s.sample_id || Math.random().toString(36)}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{s.id ?? s.sample_id ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{s.name ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{s.type ?? s.sample_type ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{s.updated_at ?? s.updatedAt ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cloud Data (slides) */}
      <div className="space-y-2 mt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Cloud Slides</h2>
          <div className="flex items-center gap-2">
            <input
              className="px-2 py-1 rounded border text-xs"
              placeholder="slideId"
              value={slideIdInput}
              onChange={(e) => setSlideIdInput(e.target.value)}
              style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            />
            <button className="px-3 py-1 rounded border" onClick={loadCloudSlides}
              style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
              Load
            </button>
          </div>
        </div>
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Status: {cloudSlidesStatus || 'idle'} · Note: single-slide fetch via /api/slides/:slideId</div>
        {cloudSlides.length > 0 && (
          <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Sample</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Name</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {cloudSlides.map((sl: any) => (
                <tr key={`cloud-slide-${sl.id || sl.slide_id || Math.random().toString(36)}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{sl.id ?? sl.slide_id ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{sl.sample_id ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{sl.name ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{sl.updated_at ?? sl.updatedAt ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cloud Data (media) */}
      <div className="space-y-2 mt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium" style={{ color: theme.colors.text.primary }}>Cloud Media</h2>
          <button className="px-3 py-1 rounded border" onClick={loadCloudMedia}
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}>
            Load
          </button>
        </div>
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Status: {cloudMediaStatus || 'idle'}</div>
        {cloudMedia.length > 0 && (
          <table className="text-xs w-full border" style={{ borderColor: theme.colors.border.primary }}>
            <thead>
              <tr style={{ backgroundColor: theme.colors.surface.secondary }}>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>ID</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Frame</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Type</th>
                <th className="text-left p-2 border" style={{ borderColor: theme.colors.border.primary }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {cloudMedia.map((m: any) => (
                <tr key={`cloud-media-${m.id || m.media_id || Math.random().toString(36)}`} style={{ backgroundColor: theme.colors.surface.primary }}>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.id ?? m.media_id ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.frame_id ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.kind ?? m.type ?? ''}</td>
                  <td className="p-2 border" style={{ borderColor: theme.colors.border.primary }}>{m.updated_at ?? m.updatedAt ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// Tiny sparkline component using SVG
function Sparkline({ data, width, height, color }: { data: number[]; width: number; height: number; color: string }) {
  const max = Math.max(1, ...data);
  const step = data.length > 1 ? width / (data.length - 1) : width;
  const points = data.map((v, i) => {
    const x = i * step;
    const y = height - (v / max) * (height - 4) - 2; // 2px padding
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polyline points={points} fill="none" stroke={color} strokeWidth={2} />
    </svg>
  );
}
