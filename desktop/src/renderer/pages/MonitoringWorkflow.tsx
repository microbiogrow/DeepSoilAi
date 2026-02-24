/**
 * Monitoring Workflow Dashboard
 * 
 * Purpose: Worker-focused dashboard for managing incoming samples and monitoring sync health
 * 
 * Layout:
 * 1. Incoming Samples - Queue of cloud samples waiting to be processed
 * 2. Current Work - Active sample quick access
 * 3. Sync Health - Simplified diagnostics (outbox, storage, connection)
 * 4. Quick Actions - Manual sync, clear completed, export diagnostics
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Clock,
  CloudOff,
  PlayCircle,
  StopCircle,
  Download,
  ExternalLink,
  ChevronRight,
  XCircle
} from 'lucide-react';

interface IncomingSample {
  id: string;
  name: string;
  collection_date?: string;
  status: 'pending' | 'in_progress' | 'completed';
  slides_count: number;
  priority?: 'high' | 'normal' | 'low';
  location?: string;
}

interface SyncHealth {
  connection: 'online' | 'offline' | 'degraded';
  outboxPending: number;
  outboxErrors: number;
  lastSync: string | null;
  storageUsed: string;
}

export default function MonitoringWorkflow() {
  const { themeName } = useTheme();
  const navigate = useNavigate();

  // Incoming samples state
  const [incomingSamples, setIncomingSamples] = useState<IncomingSample[]>([]);
  const [loadingSamples, setLoadingSamples] = useState(false);

  // Current work state
  const [activeSample, setActiveSample] = useState<any>(null);

  // Sync health state
  const [syncHealth, setSyncHealth] = useState<SyncHealth>({
    connection: 'offline',
    outboxPending: 0,
    outboxErrors: 0,
    lastSync: null,
    storageUsed: '0 MB'
  });

  // UI state
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const anyWindow: any = window as any;

  /**
   * Load incoming samples from cloud
   */
  const loadIncomingSamples = useCallback(async () => {
    setLoadingSamples(true);
    try {
      // Try both cloud sample endpoints
      const endpoints = ['/soil-samples?status=pending&limit=50', '/samples?status=pending&limit=50'];
      let samples: any[] = [];

      for (const endpoint of endpoints) {
        try {
          const result = await anyWindow.electronAPI?.cloudGet?.(endpoint);
          if (result?.ok && Array.isArray(result.body)) {
            samples = result.body;
            break;
          }
        } catch (err) {
          console.warn(`Failed to load from ${endpoint}:`, err);
        }
      }

      // Transform to our interface
      const incoming: IncomingSample[] = samples.map((s: any) => ({
        id: s.id,
        name: s.name || s.sample_name || s.sample_id || 'Unknown Sample',
        collection_date: s.collection_date || s.created_at,
        status: s.status || 'pending',
        slides_count: s.slides?.length || s.slides_count || 0,
        priority: s.priority || 'normal',
        location: s.location || s.field_name || s.farm_name
      }));

      setIncomingSamples(incoming.filter(s => s.status === 'pending'));
    } catch (err) {
      console.error('Failed to load incoming samples:', err);
      showToast('Failed to load incoming samples', 'error');
    } finally {
      setLoadingSamples(false);
    }
  }, [anyWindow]);

  /**
   * Load sync health metrics
   */
  const loadSyncHealth = useCallback(async () => {
    try {
      const [metrics, outboxData] = await Promise.all([
        anyWindow.electronAPI?.getMetrics?.() || {},
        Promise.all([
          anyWindow.electronAPI?.getOutbox?.('pending'),
          anyWindow.electronAPI?.getOutbox?.('error')
        ])
      ]);

      const [pending, errors] = outboxData;

      setSyncHealth({
        connection: anyWindow.navigator?.onLine ? 'online' : 'offline',
        outboxPending: (pending || []).length,
        outboxErrors: (errors || []).length,
        lastSync: metrics?.last_outbox_run || null,
        storageUsed: '0 MB' // TODO: Get actual storage usage
      });
    } catch (err) {
      console.error('Failed to load sync health:', err);
    }
  }, [anyWindow]);

  /**
   * Claim/start processing a sample
   */
  const claimSample = async (sampleId: string) => {
    try {
      const result = await anyWindow.electronAPI?.labClaimSample?.(sampleId);
      if (result?.ok) {
        showToast('Sample claimed successfully', 'success');
        loadIncomingSamples();
        // Navigate to camera/sample view
        navigate(`/camera?sample=${sampleId}`);
      } else {
        showToast(result?.error || 'Failed to claim sample', 'error');
      }
    } catch (err) {
      showToast('Failed to claim sample', 'error');
    }
  };

  /**
   * Manual sync trigger
   */
  const triggerSync = async () => {
    setIsSyncing(true);
    try {
      await anyWindow.electronAPI?.syncNow?.();
      showToast('Sync completed', 'success');
      loadSyncHealth();
    } catch (err) {
      showToast('Sync failed', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Show toast notification
   */
  const showToast = (message: string, kind: 'success' | 'error') => {
    setToast({ message, kind });
    setTimeout(() => setToast(null), 3000);
  };

  /**
   * Export diagnostics report
   */
  const exportDiagnostics = async () => {
    try {
      const report = {
        timestamp: new Date().toISOString(),
        syncHealth,
        incomingSamples: incomingSamples.length,
        activeSample: activeSample?.id || null
      };

      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dsai-diagnostics-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);

      showToast('Diagnostics exported', 'success');
    } catch (err) {
      showToast('Failed to export diagnostics', 'error');
    }
  };

  //Initialize - load data on mount and set up refresh interval
  useEffect(() => {
    loadIncomingSamples();
    loadSyncHealth();

    const interval = setInterval(() => {
      loadIncomingSamples();
      loadSyncHealth();
    }, 30000); // Refresh every 30s

    return () => clearInterval(interval);
  }, [loadIncomingSamples, loadSyncHealth]);

  const isDark = themeName === 'dark';

  return (
    <div className={`min-h-screen ${isDark ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      {/* Header */}
      <div className={`border-b ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-200 bg-white'}`}>
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Lab Workflow Dashboard</h1>
              <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                Monitor incoming samples and sync health
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={triggerSync}
                disabled={isSyncing}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  isDark
                    ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500'
                    : 'bg-blue-500 hover:bg-blue-600 text-white disabled:bg-gray-300'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync Now'}
              </button>

              <button
                onClick={exportDiagnostics}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  isDark
                    ? 'bg-gray-800 hover:bg-gray-700'
                    : 'bg-gray-200 hover:bg-gray-300'
                }`}
              >
                <Download className="w-4 h-4" />
                Export Report
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed top-4 right-4 px-4 py-3 rounded-lg shadow-lg z-50 flex items-center gap-2 ${
              toast.kind === 'success'
                ? 'bg-green-500 text-white'
                : 'bg-red-500 text-white'
            }`}
          >
            {toast.kind === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <XCircle className="w-5 h-5" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Sync Health Banner */}
        <div
          className={`mb-6 p-4 rounded-lg border ${
            syncHealth.connection === 'online'
              ? isDark
                ? 'bg-green-900/20 border-green-800'
                : 'bg-green-50 border-green-200'
              : isDark
              ? 'bg-red-900/20 border-red-800'
              : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {syncHealth.connection === 'online' ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <CloudOff className="w-5 h-5 text-red-500" />
              )}
              <div>
                <p className="font-semibold">
                  {syncHealth.connection === 'online' ? 'Cloud Connected' : 'Cloud Disconnected'}
                </p>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  {syncHealth.outboxPending} pending · {syncHealth.outboxErrors} errors
                  {syncHealth.lastSync && ` · Last sync: ${new Date(syncHealth.lastSync).toLocaleTimeString()}`}
                </p>
              </div>
            </div>

            {syncHealth.outboxErrors > 0 && (
              <button
                onClick={() => navigate('/sync-test')}
                className="text-sm underline hover:no-underline"
              >
                View Errors →
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Incoming Samples - Takes more space */}
          <div className="lg:col-span-2">
            <div
              className={`rounded-lg border ${
                isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              }`}
            >
              <div className="px-6 py-4 border-b border-gray-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-500" />
                    <h2 className="text-lg font-semibold">Incoming Samples</h2>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        isDark ? 'bg-blue-900 text-blue-200' : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {incomingSamples.length}
                    </span>
                  </div>

                  <button
                    onClick={loadIncomingSamples}
                    disabled={loadingSamples}
                    className={`transition-transform ${loadingSamples ? 'animate-spin' : ''}`}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {loadingSamples ? (
                  <div className="text-center py-8">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                    <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                      Loading samples...
                    </p>
                  </div>
                ) : incomingSamples.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-500 opacity-50" />
                    <p className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      All caught up!
                    </p>
                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                      No pending samples at the moment.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {incomingSamples.map((sample) => (
                      <div
                        key={sample.id}
                        className={`p-4 rounded-lg border transition-colors hover:border-blue-500 cursor-pointer ${
                          isDark
                            ? 'bg-gray-900 border-gray-700'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                        onClick={() => claimSample(sample.id)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-semibold">{sample.name}</h3>
                              {sample.priority === 'high' && (
                                <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-500 text-white">
                                  HIGH PRIORITY
                                </span>
                              )}
                            </div>

                            <div className={`text-sm space-y-1 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                              {sample.location && (
                                <p>📍 {sample.location}</p>
                              )}
                              {sample.collection_date && (
                                <p>📅 {new Date(sample.collection_date).toLocaleDateString()}</p>
                              )}
                              <p>🔬 {sample.slides_count} slide{sample.slides_count !== 1 ? 's' : ''}</p>
                            </div>
                          </div>

                          <ChevronRight className="w-5 h-5 text-blue-500" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar - Current Work + Quick Stats */}
          <div className="space-y-6">
            {/* Current Work */}
            <div
              className={`rounded-lg border ${
                isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              }`}
            >
              <div className="px-6 py-4 border-b border-gray-700">
                <div className="flex items-center gap-2">
                  <PlayCircle className="w-5 h-5 text-green-500" />
                  <h2 className="text-lg font-semibold">Current Work</h2>
                </div>
              </div>

              <div className="p-6">
                {activeSample ? (
                  <div>
                    <p className="font-medium mb-2">{activeSample.name}</p>
                    <button
                      onClick={() => navigate(`/camera?sample=${activeSample.id}`)}
                      className="w-full px-4 py-2 rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors"
                    >
                      Open in Camera
                    </button>
                  </div>
                ) : (
                  <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                    No active sample. Select one from incoming samples to start.
                  </p>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div
              className={`rounded-lg border ${
                isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              }`}
            >
              <div className="px-6 py-4 border-b border-gray-700">
                <h2 className="text-lg font-semibold">Quick Stats</h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                    Pending Uploads
                  </span>
                  <span className="font-semibold">{syncHealth.outboxPending}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                    Sync Errors
                  </span>
                  <span className={`font-semibold ${syncHealth.outboxErrors > 0 ? 'text-red-500' : ''}`}>
                    {syncHealth.outboxErrors}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                    Storage Used
                  </span>
                  <span className="font-semibold">{syncHealth.storageUsed}</span>
                </div>
              </div>
            </div>

            {/* Diagnostic Link */}
            <button
              onClick={() => navigate('/sync-test')}
              className={`w-full px-4 py-3 rounded-lg border transition-colors flex items-center justify-between ${
                isDark
                  ? 'border-gray-700 hover:bg-gray-800'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <span className="text-sm font-medium">Advanced Diagnostics</span>
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
