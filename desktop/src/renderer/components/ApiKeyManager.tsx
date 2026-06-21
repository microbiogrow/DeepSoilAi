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

const DEFAULT_SCOPES = ['sync:samples', 'sync:results', 'read:media', 'read:profile'];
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

const ApiKeyManager: React.FC = () => {
  const { theme } = useTheme();
  const [keys, setKeys] = useState<ApiKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [expiresInDays, setExpiresInDays] = useState<number>(365);
  const [connectKey, setConnectKey] = useState('');
  const [connectResult, setConnectResult] = useState<string | null>(null);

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

  const handleGenerate = async () => {
    setStatus('Generating...');
    setGeneratedKey(null);
    try {
      const res = await api().generateApiKey?.({
        label: label.trim() || undefined,
        scopes: DEFAULT_SCOPES,
        expiresInDays,
      });
      if (res?.ok && res.key?.key) {
        setGeneratedKey(res.key.key);
        setLabel('');
        setStatus('Key generated! Copy it now — it will not be shown again.');
        loadKeys();
      } else {
        setStatus(`Error: ${res?.error || 'Unknown error'}`);
      }
    } catch (e: unknown) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  const handleRevoke = async (keyId: string) => {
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

  const handleConnect = async () => {
    if (!connectKey.trim()) return;
    setConnectResult(null);
    try {
      const res = await api().verifyApiKey?.(connectKey.trim());
      if (res?.ok && res.info) {
        const info = res.info;
        setConnectResult(
          `✅ Valid key for "${info.label || info.ownerId}". Scopes: ${(info.scopes || []).join(', ')}.`
        );
        setConnectKey('');
      } else {
        setConnectResult(`❌ ${res?.error || 'Invalid key'}`);
      }
    } catch (e: unknown) {
      setConnectResult(`❌ ${(e as Error).message}`);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <div className="space-y-6">
      {/* ── Generate New Key ── */}
      <div className="p-4 rounded border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
        <h3 className="text-base font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
          Generate API Key
        </h3>
        <p className="text-xs mb-3" style={{ color: theme.colors.text.secondary }}>
          Generate a key to give to a lab or partner so they can sync samples and
          push results to your account. Each key has limited scopes and can be
          revoked at any time.
        </p>

        <div className="space-y-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (e.g. Green Acres Lab)"
            className="w-full px-3 py-2 rounded border text-sm"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
          />
          <div className="flex items-center gap-2">
            <label className="text-xs" style={{ color: theme.colors.text.secondary }}>
              Expires in:
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                className="ml-2 px-2 py-1 rounded border text-xs"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
                <option value={180}>6 months</option>
                <option value={365}>1 year</option>
                <option value={730}>2 years</option>
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            className="px-4 py-2 rounded text-sm"
            style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
          >
            Generate Key
          </button>
        </div>

        {generatedKey && (
          <div className="mt-3 p-3 rounded border text-xs" style={{ borderColor: '#f59e0b', backgroundColor: '#fef3c7', color: '#92400e' }}>
            <div className="font-semibold mb-1">Your new API key (copy now!):</div>
            <div
              className="font-mono break-all select-all cursor-pointer bg-white/50 p-2 rounded"
              onClick={() => copyToClipboard(generatedKey)}
            >
              {generatedKey}
            </div>
            <button
              type="button"
              onClick={() => copyToClipboard(generatedKey)}
              className="mt-2 px-2 py-1 rounded border text-xs"
              style={{ borderColor: '#d97706', color: '#92400e' }}
            >
              Copy to Clipboard
            </button>
          </div>
        )}
      </div>

      {/* ── Existing Keys ── */}
      <div>
        <h3 className="text-base font-semibold mb-2" style={{ color: theme.colors.text.primary }}>
          Your API Keys
        </h3>
        {loading ? (
          <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Loading...</div>
        ) : keys.length === 0 ? (
          <div className="text-xs" style={{ color: theme.colors.text.secondary }}>No API keys yet.</div>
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
                  ID: {key.id.slice(0, 8)}... &middot;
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
      </div>

      {/* ── Connect to a Farm/Lab ── */}
      <div className="p-4 rounded border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
        <h3 className="text-base font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
          Connect to Farm / Lab
        </h3>
        <p className="text-xs mb-3" style={{ color: theme.colors.text.secondary }}>
          Enter an API key from another DeepSoilAI user to connect. Your app
          will sync with their account according to the key&apos;s scopes.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={connectKey}
            onChange={(e) => setConnectKey(e.target.value)}
            placeholder="dsa_k_live_..."
            className="flex-1 px-3 py-2 rounded border text-sm font-mono"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
          />
          <button
            type="button"
            onClick={handleConnect}
            className="px-4 py-2 rounded text-sm whitespace-nowrap"
            style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
          >
            Verify &amp; Connect
          </button>
        </div>
        {connectResult && (
          <div className="mt-2 text-xs" style={{ color: connectResult.startsWith('✅') ? '#166534' : '#991b1b' }}>
            {connectResult}
          </div>
        )}
      </div>

      {status && (
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>{status}</div>
      )}
    </div>
  );
};

export default ApiKeyManager;
