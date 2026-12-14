import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { resolveApiKeyIdentity, getApiKeyIdentity, ApiKeyIdentity } from '../services/apiKeyIdentity';

const ApiKeySetup: React.FC = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [status, setStatus] = useState('');
  const [keyPresent, setKeyPresent] = useState(false);
  const [identity, setIdentity] = useState<ApiKeyIdentity | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      setChecking(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      try {
        const r = await anyWindow?.electronAPI?.getApiKeyPresent?.();
        if (r?.keyPresent) {
          setKeyPresent(true);
          // Resolve identity from existing key
          const id = await resolveApiKeyIdentity();
          if (id) {
            setIdentity(id);
            setStatus(`Connected as ${id.email || 'lab owner'}`);
          } else {
            setStatus('API key found but identity not resolved. Check connectivity.');
          }
        } else {
          setKeyPresent(false);
          setStatus('Enter your Cloud Sync Key to get started.');
        }
      } catch {
        setStatus('Could not check API key status.');
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  const saveAndContinue = async () => {
    const key = apiKeyInput.trim();
    if (!key) {
      setStatus('Please enter an API key.');
      return;
    }
    setStatus('Applying key...');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;

    try {
      // Apply key to main process (runtime)
      const r = await anyWindow?.electronAPI?.setApiKey?.(key);
      if (!r?.ok) {
        setStatus(r?.error || 'Failed to apply key');
        return;
      }
      setKeyPresent(true);
      setApiKeyInput('');

      // Persist to Keychain (best-effort)
      try {
        await anyWindow?.electronAPI?.storeApiKey?.(key);
      } catch { /* best-effort */ }

      // Main resolves identity before returning; prefer that over a second call.
      if (r?.identity?.userId) {
        const mainIdentity: ApiKeyIdentity = {
          userId: r.identity.userId,
          email: r.identity.email ?? null,
          planId: r.identity.planId || 'free',
          planName: r.identity.planName || r.identity.planId || 'Free',
          role: r.identity.role || 'user',
          labs: Array.isArray(r.identity.labs) ? r.identity.labs : [],
          resolvedAt: new Date().toISOString(),
        };
        setIdentity(mainIdentity);
        setStatus(`Connected as ${mainIdentity.email || 'lab owner'}. Redirecting...`);
        try { window.localStorage.removeItem('authToken'); } catch {}
        try { window.localStorage.removeItem('apiKeyOnlyMode'); } catch {}
        const from = (location.state as any)?.from?.pathname || '/';
        setTimeout(() => navigate(from, { replace: true }), 800);
        return;
      }

      // Resolve identity
      setStatus('Resolving identity...');
      const id = await resolveApiKeyIdentity();
      if (id) {
        setIdentity(id);
        setStatus(`Connected as ${id.email || 'lab owner'}. Redirecting...`);
        // Clear any old JWT localStorage
        try { window.localStorage.removeItem('authToken'); } catch {}
        try { window.localStorage.removeItem('apiKeyOnlyMode'); } catch {}
        // Navigate to dashboard
        const from = (location.state as any)?.from?.pathname || '/';
        setTimeout(() => navigate(from, { replace: true }), 800);
      } else {
        setStatus('Key applied but identity not resolved. Check connectivity and try again.');
      }
    } catch (e: any) {
      setStatus(e?.message || 'Error applying key');
    }
  };

  const continueToDashboard = () => {
    const from = (location.state as any)?.from?.pathname || '/';
    navigate(from, { replace: true });
  };

  if (checking) {
    return (
      <div className="max-w-md mx-auto p-6 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
        <div className="text-center" style={{ color: theme.colors.text.secondary }}>Checking API key status...</div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto p-6 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
      <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
        🔑 Cloud Sync Setup
      </h2>
      <p className="text-sm mt-1" style={{ color: theme.colors.text.secondary }}>
        Enter your lab&apos;s provisioned API key to connect to the DeepSoilAI cloud.
        Your admin can provide this key — it looks like <code style={{ backgroundColor: theme.colors.surface.primary, padding: '1px 4px', borderRadius: 3 }}>dsa_pk_live_...</code>
      </p>

      {/* Identity display */}
      {identity && (
        <div className="mt-4 p-3 rounded border" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
          <div className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
            {identity.email || 'Lab Owner'}
          </div>
          <div className="text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
            Plan: {identity.planName || identity.planId} • Role: {identity.role}
            {identity.labs.length > 0 && <> • Labs: {identity.labs.map(l => l.name).join(', ')}</>}
          </div>
        </div>
      )}

      {/* Key input */}
      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="apikey" className="block text-sm mb-1" style={{ color: theme.colors.text.secondary }}>
            Cloud Sync Key
          </label>
          <input
            type="password"
            id="apikey"
            name="apikey"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={keyPresent ? '•••••••••••••••• (key is set)' : 'dsa_pk_live_...'}
            className="w-full px-3 py-2 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            onKeyDown={(e) => { if (e.key === 'Enter') saveAndContinue(); }}
            autoFocus={!keyPresent}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={saveAndContinue}
            className="px-4 py-2 rounded text-sm font-medium"
            style={{ backgroundColor: theme.colors.primary, color: '#fff' }}
          >
            Save &amp; Continue
          </button>
          {keyPresent && identity && (
            <button
              type="button"
              onClick={continueToDashboard}
              className="px-4 py-2 rounded text-sm border"
              style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            >
              Go to Dashboard
            </button>
          )}
        </div>

        {status && (
          <div className="text-xs" style={{ color: theme.colors.text.secondary }}>
            {status}
          </div>
        )}
      </div>

      {/* Help text */}
      <div className="mt-6 pt-4 border-t text-xs" style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}>
        <p className="mb-1"><strong>Don&apos;t have a key?</strong> Contact your DeepSoilAI admin to provision a lab API key.</p>
        <p>You can change your key anytime in Settings → API Keys.</p>
      </div>
    </div>
  );
};

export default ApiKeySetup;
