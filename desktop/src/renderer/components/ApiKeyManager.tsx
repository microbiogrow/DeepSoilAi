import React, { useEffect, useState, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const api = (): any => (window as any).electronAPI || {};

interface ApiKeyInfo {
  id: string;
  label: string | null;
  scopes: string[];
  environment: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  isActive: boolean;
}

const SCOPE_LABELS: Record<string, string> = {
  'sync:samples': 'Sync Samples',
  'sync:results': 'Push Results',
  'read:media': 'Read Media',
  'write:media': 'Write Media',
  'read:profile': 'Read Profile',
  'read:labs': 'Read Labs',
  'write:labs': 'Write Labs',
  'read:analytics': 'Read Analytics',
  'read:inventory': 'Read Inventory',
};

/**
 * READ-ONLY view of API keys generated on the cloud web app.
 * Keys are created at https://app.deepsoil.ai/settings/api-keys
 */
const ApiKeyManager: React.FC = () => {
  const { theme } = useTheme();
  const [keys, setKeys] = useState<ApiKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api().listApiKeys?.();
      if (res?.ok) setKeys(res.keys || []);
    } catch {
      setKeys([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadKeys(); }, [loadKeys]);

  const handleRevoke = async (keyId: string) => {
    if (!confirm('Revoke this key? Any app using it will lose access immediately.')) return;
    setStatus('Revoking...');
    try {
      const res = await api().revokeApiKey?.(keyId);
      if (res?.ok) {
        setStatus('Key revoked.');
        loadKeys();
      } else {
        setStatus(`Error: ${res?.error || 'Unknown error'}`);
      }
    } catch (e: unknown) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Cloud-Only Banner ── */}
      <div
        className="p-4 rounded border text-sm"
        style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
      >
        <h3 className="text-base font-semibold mb-2" style={{ color: theme.colors.text.primary }}>
          Your API Keys
        </h3>
        <p className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>
          API keys are generated on the cloud web app. This panel shows keys tied to
          your account so you can revoke compromised keys from here.
        </p>
        <button
          type="button"
          onClick={() => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const anyWindow: any = window as any;
            anyWindow?.electronAPI?.openExternalUrl?.('https://app.deepsoil.ai/settings/api-keys');
          }}
          className="inline-block px-3 py-1.5 rounded text-xs font-medium"
          style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
        >
          Open Cloud API Keys →
        </button>
      </div>

      {/* ── Key List ── */}
      {loading ? (
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Loading...</div>
      ) : keys.length === 0 ? (
        <div
          className="p-6 rounded border text-center text-sm"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary, backgroundColor: theme.colors.surface.secondary }}
        >
          <div className="text-2xl mb-2">🔑</div>
          <div>No API keys found for this account.</div>
          <div className="text-xs mt-1">Sign in and generate keys on the cloud web app.</div>
        </div>
      ) : (
        <div className="space-y-2">
          {keys.map((key) => (
            <div
              key={key.id}
              className="p-3 rounded border text-xs"
              style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium" style={{ color: theme.colors.text.primary }}>
                  {key.label || 'Unnamed Key'}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-xs"
                  style={{
                    backgroundColor: key.isActive ? '#dcfce7' : '#fee2e2',
                    color: key.isActive ? '#166534' : '#991b1b',
                  }}
                >
                  {key.isActive ? 'Active' : key.revokedAt ? 'Revoked' : 'Expired'}
                </span>
              </div>
              <div className="mt-1" style={{ color: theme.colors.text.secondary }}>
                Created: {new Date(key.createdAt).toLocaleDateString()}
                {key.lastUsedAt && ` · Last used: ${new Date(key.lastUsedAt).toLocaleDateString()}`}
                {key.expiresAt && ` · Expires: ${new Date(key.expiresAt).toLocaleDateString()}`}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {key.scopes.map((s) => (
                  <span
                    key={s}
                    className="px-1.5 py-0.5 rounded text-xs"
                    style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.secondary }}
                  >
                    {SCOPE_LABELS[s] || s}
                  </span>
                ))}
              </div>
              {key.isActive && (
                <button
                  type="button"
                  onClick={() => handleRevoke(key.id)}
                  className="mt-2 px-2 py-1 rounded border text-xs"
                  style={{ borderColor: '#ef4444', color: '#ef4444' }}
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {status && (
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>{status}</div>
      )}
    </div>
  );
};

export default ApiKeyManager;
