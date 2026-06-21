import React, { useEffect, useState, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const api = (): any => (window as any).electronAPI || {};

interface FarmConnection {
  id: string;
  farmLabel: string;
  ownerEmail: string;
  ownerId: string;
  apiKey: string;
  scopes: string[];
  verifiedAt: string;
  createdAt: string;
  activeSampleCount: number;
  autoSubmit: boolean;
}

const SCOPE_LABELS: Record<string, string> = {
  'sync:samples': 'Sync Samples',
  'sync:results': 'Push Results',
  'read:media': 'Read Media',
  'write:media': 'Write Media',
  'read:profile': 'Read Profile',
};

const ConnectedFarms: React.FC = () => {
  const { theme } = useTheme();
  const [connections, setConnections] = useState<FarmConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newKey, setNewKey] = useState('');

  const loadConnections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api().listFarmConnections?.();
      if (res?.ok) setConnections(res.connections || []);
    } catch {
      setConnections([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadConnections(); }, [loadConnections]);

  const handleAdd = async () => {
    if (!newLabel.trim() || !newKey.trim()) {
      setStatus('Farm name and API key are required');
      return;
    }
    setStatus('Verifying key...');
    try {
      const res = await api().addFarmConnection?.({ farmLabel: newLabel.trim(), apiKey: newKey.trim() });
      if (res?.ok) {
        setNewLabel('');
        setNewKey('');
        setIsAdding(false);
        setStatus(`Connected to "${res.connection.farmLabel}"`);
        loadConnections();
      } else {
        setStatus(`Error: ${res?.error || 'Could not add connection'}`);
      }
    } catch (e: unknown) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  const handleRemove = async (id: string, label: string) => {
    if (!confirm(`Remove connection to "${label}"? This won't revoke the API key.`)) return;
    setStatus('Removing...');
    try {
      const res = await api().removeFarmConnection?.(id);
      if (res?.ok) {
        setStatus('Connection removed.');
        loadConnections();
      } else {
        setStatus(`Error: ${res?.error || 'Could not remove'}`);
      }
    } catch (e: unknown) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  const toggleAutoSubmit = async (id: string, current: boolean) => {
    try {
      const res = await api().updateFarmConnection?.(id, { autoSubmit: !current });
      if (res?.ok) loadConnections();
    } catch { /* ignore */ }
  };

  const handleSendNow = async (id: string, label: string) => {
    if (!confirm(`Manually send all pending samples and media for "${label}" to the cloud?`)) return;
    setStatus(`Sending data for ${label}...`);
    try {
      await api().flushOutboxNow?.();
      setStatus(`Send requested for ${label}.`);
      setTimeout(() => setStatus(''), 3000);
    } catch (e: unknown) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-semibold" style={{ color: theme.colors.text.primary }}>
              Connected Farms ({connections.length})
            </h3>
            <p className="text-xs mt-0.5" style={{ color: theme.colors.text.secondary }}>
              Paste farmer API keys here. Samples are routed to the correct farm for results delivery.
            </p>
          </div>
          {!isAdding && connections.length < 50 && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="px-3 py-1 rounded text-sm"
              style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
            >
              + Add Farm
            </button>
          )}
        </div>

        {/* ── Add Farm Form ── */}
        {isAdding && (
          <div className="mb-4 p-4 rounded border" style={{
            borderColor: theme.colors.border.primary,
            backgroundColor: theme.colors.surface.secondary,
          }}>
            <h4 className="text-sm font-semibold mb-2" style={{ color: theme.colors.text.primary }}>
              Connect New Farm
            </h4>
            <div className="space-y-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Farm name (e.g. Green Acres)"
                className="w-full px-3 py-2 rounded border text-sm"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              />
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Paste farmer's API key (dsa_k_live_...)"
                className="w-full px-3 py-2 rounded border text-sm font-mono"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAdd}
                  className="px-4 py-2 rounded text-sm"
                  style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
                >
                  Verify & Connect
                </button>
                <button
                  type="button"
                  onClick={() => { setIsAdding(false); setNewLabel(''); setNewKey(''); }}
                  className="px-4 py-2 rounded border text-sm"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Connection List ── */}
        {loading ? (
          <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Loading...</div>
        ) : connections.length === 0 ? (
          <div
            className="p-6 rounded border text-center text-sm"
            style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary, backgroundColor: theme.colors.surface.secondary }}
          >
            <div className="text-3xl mb-2">🌾</div>
            <div>No farms connected yet.</div>
            <div className="text-xs mt-1">Add a farm to start receiving their samples.</div>
            {!isAdding && (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="mt-3 px-4 py-2 rounded text-sm"
                style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
              >
                Connect First Farm
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="p-3 rounded border"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
              >
                {/* Row 1: Name + actions */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-sm" style={{ color: theme.colors.text.primary }}>
                      {conn.farmLabel}
                    </span>
                    <span className="ml-2 text-xs" style={{ color: theme.colors.text.secondary }}>
                      ({conn.ownerEmail || conn.ownerId.slice(0, 8) + '...'})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(conn.id, conn.farmLabel)}
                    className="px-2 py-1 rounded border text-xs"
                    style={{ borderColor: '#ef4444', color: '#ef4444' }}
                  >
                    Remove
                  </button>
                </div>

                {/* Row 2: Key + stats */}
                <div className="mt-1 text-xs" style={{ color: theme.colors.text.secondary }}>
                  Key: {conn.apiKey.slice(0, 12)}...{conn.apiKey.slice(-8)} · Samples: {conn.activeSampleCount} · Added: {new Date(conn.createdAt).toLocaleDateString()}
                </div>

                {/* Row 3: Scopes */}
                <div className="mt-1 flex flex-wrap gap-1">
                  {conn.scopes.map((s: string) => (
                    <span
                      key={s}
                      className="px-1.5 py-0.5 rounded text-xs"
                      style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.secondary }}
                    >
                      {SCOPE_LABELS[s] || s}
                    </span>
                  ))}
                </div>

                {/* Row 4: Auto-submit toggle + Send Now */}
                <div className="mt-2 flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: theme.colors.text.secondary }}>
                    <input
                      type="checkbox"
                      checked={conn.autoSubmit}
                      onChange={() => toggleAutoSubmit(conn.id, conn.autoSubmit)}
                      className="h-3.5 w-3.5"
                    />
                    Auto-submit
                  </label>
                  <span className="text-xs" style={{ color: theme.colors.text.secondary }}>
                    {conn.autoSubmit ? 'Samples sync automatically' : 'Manual send only'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSendNow(conn.id, conn.farmLabel)}
                    className="px-2 py-1 rounded border text-xs font-medium"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                  >
                    Send to Cloud
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {status && (
        <div
          className="text-xs p-2 rounded"
          style={{
            color: status.startsWith('Error') ? '#991b1b' : theme.colors.text.secondary,
            backgroundColor: status.startsWith('Error') ? '#fee2e2' : theme.colors.surface.secondary,
          }}
        >
          {status}
        </div>
      )}
    </div>
  );
};

export default ConnectedFarms;
