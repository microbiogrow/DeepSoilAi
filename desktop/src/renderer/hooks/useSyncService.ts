/**
 * useSyncService — central sync orchestration hook
 *
 * Exposes cloud connectivity, sync state, manual trigger, and auto-sync.
 * Intended to be used once at the App level and passed down via context,
 * or used individually in pages that need sync interactions.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchDelta, applyDeltaToLocal, getLastCursor, persistCursor, setSyncUserId } from '../services/syncClient';

export type CloudStatus = 'connected' | 'checking' | 'offline' | 'auth-error';
export type SyncPhase = 'idle' | 'pulling' | 'pushing' | 'error';

export interface SyncState {
  /** Cloud API reachability */
  cloudStatus: CloudStatus;
  /** Current sync operation phase */
  phase: SyncPhase;
  /** ISO timestamp of last successful sync */
  lastSyncedAt: string | null;
  /** Outbox counts */
  outbox: { pending: number; errors: number; conflicts: number };
  /** Last error message */
  lastError: string | null;
  /** Whether auto-sync is active */
  autoSyncEnabled: boolean;
}

export interface SyncActions {
  /** Manually trigger a full pull+push sync cycle */
  syncNow: () => Promise<void>;
  /** Toggle auto-sync on/off */
  setAutoSync: (enabled: boolean) => void;
  /** Flush outbox immediately */
  flushOutbox: () => Promise<void>;
  /** Refresh cloud status check */
  checkHealth: () => Promise<void>;
}

const AUTOSYNC_INTERVAL_MS = 60_000; // 60 seconds
const HEALTH_CHECK_INTERVAL_MS = 30_000; // 30 seconds

export function useSyncService(): [SyncState, SyncActions] {
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>('checking');
  const [phase, setPhase] = useState<SyncPhase>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [outbox, setOutbox] = useState({ pending: 0, errors: 0, conflicts: 0 });
  const [lastError, setLastError] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);

  const syncInProgress = useRef(false);
  const autoSyncTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const healthTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingAuthSync = useRef<ReturnType<typeof setTimeout> | null>(null);

  const anyWindow = typeof window !== 'undefined' ? (window as any) : null;
  const syncUserIdRef = useRef<string | null>(null);

  const getSyncedAtKey = useCallback((uid?: string | null) => {
    const target = typeof uid === 'undefined' ? syncUserIdRef.current : uid;
    return target ? `sync:lastSyncedAt:${target}` : 'sync:lastSyncedAt';
  }, []);

  const refreshSyncIdentity = useCallback(async () => {
    try {
      const result = await anyWindow?.electronAPI?.getAuthUserId?.();
      const uid = result?.userId || null;
      syncUserIdRef.current = uid;
      setSyncUserId(uid);
      setLastSyncedAt(localStorage.getItem(getSyncedAtKey(uid)));
    } catch {
      syncUserIdRef.current = null;
      setSyncUserId(null);
      setLastSyncedAt(localStorage.getItem(getSyncedAtKey(null)));
    }
  }, [anyWindow, getSyncedAtKey]);

  useEffect(() => {
    refreshSyncIdentity();
  }, [refreshSyncIdentity]);

  const setCloudStatusIfChanged = useCallback((next: CloudStatus) => {
    setCloudStatus(prev => (prev === next ? prev : next));
  }, []);

  // --- Health check ---
  const checkHealth = useCallback(async () => {
    try {
      const result = await anyWindow?.electronAPI?.apiHealth?.();
      if (result?.ok) {
        setCloudStatusIfChanged('connected');
      } else if (result?.status === 401 || result?.status === 403) {
        setCloudStatusIfChanged('auth-error');
      } else {
        setCloudStatusIfChanged('offline');
      }
    } catch {
      setCloudStatusIfChanged('offline');
    }
  }, [anyWindow, setCloudStatusIfChanged]);

  // --- Refresh outbox counts ---
  const refreshOutbox = useCallback(async () => {
    try {
      const [pending, errors, conflicts] = await Promise.all([
        anyWindow?.electronAPI?.getOutbox?.('pending').then((r: any[]) => r?.length ?? 0).catch(() => 0),
        anyWindow?.electronAPI?.getOutbox?.('error').then((r: any[]) => r?.length ?? 0).catch(() => 0),
        anyWindow?.electronAPI?.getOutbox?.('conflict').then((r: any[]) => r?.length ?? 0).catch(() => 0),
      ]);
      setOutbox({ pending, errors, conflicts });
    } catch {
      // Ignore
    }
  }, []);

  // --- Core sync: pull delta + flush outbox ---
  const syncNow = useCallback(async () => {
    if (syncInProgress.current) return;
    if (!syncUserIdRef.current) return; // Don't sync before auth token is set
    syncInProgress.current = true;
    setLastError(null);
    let retryAfterRefresh = false;
    let refreshAttempted = false;

    try {
      // 1. Pull cloud changes
      setPhase('pulling');
      const cursor = getLastCursor() ?? undefined;
      // Backend requires 'since' on every call, even with cursor
      const since = lastSyncedAt || new Date(0).toISOString();
      const delta = await fetchDelta({ since, cursor, limit: 100 });
      const result = await applyDeltaToLocal(delta);
      if (delta.cursor) {
        persistCursor(delta.cursor);
      }

      // If there are more pages, keep pulling
      let hasMore = delta.hasMore;
      let nextCursor = delta.cursor;
      while (hasMore && nextCursor) {
        const moreDelta = await fetchDelta({ since, cursor: nextCursor, limit: 100 });
        await applyDeltaToLocal(moreDelta);
        if (moreDelta.cursor) {
          persistCursor(moreDelta.cursor);
          nextCursor = moreDelta.cursor;
        }
        hasMore = moreDelta.hasMore;
      }

      // 2. Push pending outbox items
      setPhase('pushing');
      await anyWindow?.electronAPI?.flushOutboxNow?.();

      // 3. Mark success
      const now = new Date().toISOString();
      setLastSyncedAt(now);
      localStorage.setItem(getSyncedAtKey(), now);
      setPhase('idle');
      setCloudStatus('connected');
    } catch (err: any) {
      const msg = err?.message || 'Sync failed';
      const isAuthError = msg.includes('401') || msg.includes('403');
      if (isAuthError && !refreshAttempted) {
        refreshAttempted = true;
        try {
          console.log('🔄 Sync got auth error, attempting token refresh...');
          const refreshResult = await anyWindow?.electronAPI?.refreshAuthToken?.();
          if (refreshResult?.ok) {
            console.log('✅ Token refreshed, scheduling sync retry');
            retryAfterRefresh = true;
            setPhase('idle');
            setLastError(null);
          } else {
            // If refresh failed, check if we have an API key to fall back to
            try {
              const keyCheck = await anyWindow?.electronAPI?.getApiKeyPresent?.();
              if (keyCheck?.keyPresent) {
                console.log('🔄 Token refresh failed but API key is present — continuing with API key');
                // Clear auth-error since API key can still work
                setPhase('idle');
                setLastError('Token refresh failed; using API key for sync. Sign in to restore full access.');
                // Schedule retry — api:fetch will use API key when no JWT
                retryAfterRefresh = true;
              } else {
                setCloudStatus('auth-error');
              }
            } catch {
              setCloudStatus('auth-error');
            }
          }
        } catch {
          setCloudStatus('auth-error');
        }
      }
      if (!retryAfterRefresh) {
        if (isAuthError) {
          setCloudStatus('auth-error');
        }
        setLastError(msg);
        setPhase('error');
      }
    } finally {
      syncInProgress.current = false;
      // Refresh outbox counts after sync
      refreshOutbox();
      if (retryAfterRefresh) {
        setTimeout(() => {
          if (!syncInProgress.current) {
            syncNow();
          }
        }, 500);
      }
    }
  }, [refreshOutbox]);

  useEffect(() => {
    const unsubscribe = anyWindow?.electronAPI?.onAuthState?.((info?: { status?: 'signed-in' | 'signed-out' }) => {
      refreshSyncIdentity();
      if (info?.status === 'signed-in') {
        if (pendingAuthSync.current) clearTimeout(pendingAuthSync.current);
        pendingAuthSync.current = setTimeout(() => {
          syncNow();
        }, 2000);
      }
    });
    return () => {
      if (pendingAuthSync.current) clearTimeout(pendingAuthSync.current);
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [anyWindow, refreshSyncIdentity, syncNow]);

  // --- Flush outbox ---
  const flushOutbox = useCallback(async () => {
    try {
      setPhase('pushing');
      await anyWindow?.electronAPI?.flushOutboxNow?.();
      setPhase('idle');
    } catch (err: any) {
      setLastError(err?.message || 'Flush failed');
      setPhase('error');
    } finally {
      refreshOutbox();
    }
  }, [refreshOutbox]);

  // --- Auto-sync toggle ---
  const setAutoSync = useCallback((enabled: boolean) => {
    setAutoSyncEnabled(enabled);
    localStorage.setItem('sync:autoSyncEnabled', enabled ? '1' : '0');
  }, []);

  // --- Lifecycle ---
  useEffect(() => {
    // Initial health check + outbox refresh
    checkHealth();
    refreshOutbox();

    // Listen for auth-required broadcasts from main process
    const unsubAuthRequired = anyWindow?.electronAPI?.onAuthRequired?.(() => {
      setCloudStatus('auth-error');
    });

    // Listen for outbox/sync events
    const unsubUpload = anyWindow?.electronAPI?.onMediaUploadStatus?.(() => {
      refreshOutbox();
    });

    return () => {
      // Cleanup listeners if possible
    };
  }, [checkHealth, refreshOutbox]);

  // Health check interval
  useEffect(() => {
    healthTimer.current = setInterval(checkHealth, HEALTH_CHECK_INTERVAL_MS);
    return () => {
      if (healthTimer.current) clearInterval(healthTimer.current);
    };
  }, [checkHealth]);

  // Auto-sync interval
  useEffect(() => {
    // Restore preference
    const stored = localStorage.getItem('sync:autoSyncEnabled');
    if (stored === '0') {
      setAutoSyncEnabled(false);
      return;
    }

    if (autoSyncEnabled && cloudStatus === 'connected') {
      // Do initial sync if we haven't synced recently
      const lastSync = localStorage.getItem(getSyncedAtKey());
      const stale = !lastSync || (Date.now() - new Date(lastSync).getTime()) > AUTOSYNC_INTERVAL_MS;
      if (stale && syncUserIdRef.current) {
        syncNow();
      }

      autoSyncTimer.current = setInterval(() => {
        if (cloudStatus === 'connected' && syncUserIdRef.current) {
          syncNow();
        }
      }, AUTOSYNC_INTERVAL_MS);
    }

    return () => {
      if (autoSyncTimer.current) clearInterval(autoSyncTimer.current);
    };
  }, [autoSyncEnabled, cloudStatus, syncNow]);

  // Refresh outbox counts periodically (every 30s to reduce log spam)
  useEffect(() => {
    const t = setInterval(refreshOutbox, 30_000);
    return () => clearInterval(t);
  }, [refreshOutbox]);

  const state: SyncState = {
    cloudStatus,
    phase,
    lastSyncedAt,
    outbox,
    lastError,
    autoSyncEnabled,
  };

  const actions: SyncActions = {
    syncNow,
    setAutoSync,
    flushOutbox,
    checkHealth,
  };

  return [state, actions];
}
