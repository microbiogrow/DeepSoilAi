import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { login, getStoredToken, storeToken } from '../services/authClient';
import { getSupabase } from '../services/supabase';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VITE: any = (import.meta as any).env || {};

const Login: React.FC = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [remember, setRemember] = useState<boolean>(true);
  const [oauthStatus, setOauthStatus] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<'signin'|'signup'>('signin');
  const [envInfo, setEnvInfo] = useState<{ supabaseUrl?: string; supabaseKey?: boolean; apiBase?: string; apiHealth?: string }>({});
  const [diag, setDiag] = useState<Array<{ ts: string; event: string; detail?: string }>>([]);

  const logEvent = (event: string, detail?: string) => {
    const ts = new Date().toISOString();
    // Keep latest 50 entries
    setDiag((prev) => [{ ts, event, detail }, ...prev.slice(0, 49)]);
    // Also mirror to console for DevTools
    // eslint-disable-next-line no-console
    console.log(`[LoginDiag ${ts}] ${event}${detail ? ` :: ${detail}` : ''}`);
  };

  useEffect(() => {
    // Env diagnostics
    const apiBase = VITE?.VITE_API_BASE_URL as string | undefined;
    const supUrl = VITE?.VITE_SUPABASE_URL as string | undefined;
    const supKeyPresent = Boolean(VITE?.VITE_SUPABASE_ANON_KEY);
    // Expose env to global as a fallback for modules that can't access import.meta.env reliably
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__appEnv = VITE;
    } catch {}
    setEnvInfo({ supabaseUrl: supUrl, supabaseKey: supKeyPresent, apiBase, apiHealth: 'checking…' });
    logEvent('env:init', `apiBase=${apiBase} supUrl=${supUrl} supKey=${supKeyPresent}`);
    if (apiBase) {
      // Prefer main-process proxy to avoid CORS issues in dev
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      anyWindow?.electronAPI?.apiHealth?.()
        .then((res: any) => {
          const reachable = res?.status && res.status > 0;
          const label = res?.ok ? 'ok' : (reachable ? `reachable (status ${res.status})` : 'unreachable');
          setEnvInfo((prev) => ({ ...prev, apiHealth: label }));
          logEvent('api:health', label);
        })
        .catch(() => setEnvInfo((prev) => ({ ...prev, apiHealth: 'unreachable' })));
    } else {
      setEnvInfo((prev) => ({ ...prev, apiHealth: 'no VITE_API_BASE_URL' }));
    }
    // Restore token on mount and inform main via IPC
    const existing = getStoredToken();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    if (existing) {
      setToken(existing);
      anyWindow?.electronAPI?.setAuthToken?.(existing);
      setStatus('Signed in');
      logEvent('token:restore', 'sessionStorage token found');
    } else {
      // Try keychain autofill for convenience
      anyWindow?.electronAPI?.getSavedCredentials?.()
        .then((creds: { email: string; password: string }) => {
          if (creds?.email) setEmail(creds.email);
          if (creds?.password) setPassword(creds.password);
          logEvent('keychain:loaded', creds?.email ? 'email present' : 'no creds');
        })
        .catch(() => {});
      // Subscribe to OAuth callback deep link
      anyWindow?.electronAPI?.onOAuthCallback?.(async (cbUrl: string) => {
        try {
          logEvent('oauth:callback', cbUrl);
          const url = new URL(cbUrl);
          const code = url.searchParams.get('code');
          const error = url.searchParams.get('error');
          if (error) {
            setOauthStatus(`OAuth error: ${error}`);
            logEvent('oauth:error', error);
            return;
          }
          if (!code) return;
          const supabase = getSupabase();
          logEvent('oauth:exchange:start');
          const { data, error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchErr) {
            setOauthStatus(`OAuth exchange failed: ${exchErr.message}`);
            logEvent('oauth:exchange:error', exchErr.message);
            return;
          }
          const token = data.session?.access_token;
          if (!token) {
            setOauthStatus('OAuth succeeded but no token');
            logEvent('oauth:exchange:no-token');
            return;
          }
          storeToken(token);
          setToken(token);
          logEvent('token:store', 'oauth token stored');
          await anyWindow?.electronAPI?.setAuthToken?.(token);
          logEvent('ipc:setAuthToken', 'ok');
          setStatus('Signed in');
          setOauthStatus('');
          const from = (location.state as any)?.from?.pathname || '/';
          logEvent('navigate', from);
          navigate(from, { replace: true });
        } catch (e: any) {
          setOauthStatus(`OAuth callback handling error: ${e?.message || String(e)}`);
          logEvent('oauth:callback:error', e?.message || String(e));
        }
      });
    }
  }, []);

  const onSubmit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    logEvent('submit:click', `mode=${mode} email=${email || ''}`);
    if (mode === 'signin') {
      setStatus('Signing in…');
      try {
        logEvent('supabase:signIn:start');
        const resp = await login(email, password);
        logEvent('supabase:signIn:ok');
        storeToken(resp.token);
        setToken(resp.token);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyWindow: any = window as any;
        try {
          await anyWindow?.electronAPI?.setAuthToken?.(resp.token);
          logEvent('ipc:setAuthToken', 'ok');
        } catch (ipcErr: any) {
          logEvent('ipc:setAuthToken:error', ipcErr?.message || String(ipcErr));
        }
        // Main will broadcast auth state upon token set
        if (remember && email && password) {
          try {
            await anyWindow?.electronAPI?.saveCredentials?.(email, password);
            logEvent('keychain:save', 'ok');
          } catch (kcErr: any) {
            logEvent('keychain:save:error', kcErr?.message || String(kcErr));
          }
        }
        setStatus('Signed in');
        logEvent('status', 'Signed in');
        const from = (location.state as any)?.from?.pathname || '/';
        logEvent('navigate', from);
        navigate(from, { replace: true });
      } catch (err: any) {
        setStatus(`Error: ${err?.message || String(err)}`);
        logEvent('supabase:signIn:error', err?.message || String(err));
      }
    } else {
      setStatus('Creating account…');
      try {
        if (!email || !password) {
          setStatus('Error: email and password required');
          logEvent('signup:validation:error', 'missing fields');
          return;
        }
        if (password !== confirmPassword) {
          setStatus('Error: passwords do not match');
          logEvent('signup:validation:error', 'password mismatch');
          return;
        }
        const supabase = getSupabase();
        logEvent('supabase:signUp:start');
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: 'deepsoilai://auth-callback'
          }
        });
        if (error) {
          setStatus(`Sign up failed: ${error.message}`);
          logEvent('supabase:signUp:error', error.message);
          return;
        }
        if (data.session?.access_token) {
          // If email auto-confirm is enabled, a session may be returned
          const t = data.session.access_token;
          storeToken(t);
          setToken(t);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const anyWindow: any = window as any;
          await anyWindow?.electronAPI?.setAuthToken?.(t);
          logEvent('ipc:setAuthToken', 'ok');
          setStatus('Account created and signed in');
          logEvent('status', 'Account created and signed in');
        } else {
          setStatus('Account created. Check your email to verify, then sign in.');
          logEvent('signup:emailVerification', 'required');
          setMode('signin');
        }
      } catch (e: any) {
        setStatus(`Error: ${e?.message || String(e)}`);
        logEvent('signup:error', e?.message || String(e));
      }
    }
  };

  const startOAuth = async (provider: 'google'|'github') => {
    setOauthStatus('Starting OAuth…');
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          skipBrowserRedirect: true,
          redirectTo: 'deepsoilai://auth-callback'
        }
      });
      if (error) {
        setOauthStatus(`OAuth init failed: ${error.message}`);
        return;
      }
      const url = data?.url;
      if (!url) {
        setOauthStatus('OAuth init failed: no URL');
        return;
      }
      // Open in external browser (system default)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      await anyWindow?.electronAPI?.openExternalUrl?.(url);
      setOauthStatus('Continue in browser…');
    } catch (e: any) {
      setOauthStatus(`OAuth error: ${e?.message || String(e)}`);
    }
  };

  const onSignOut = async () => {
    try {
      setToken(null);
      try { window.localStorage.removeItem('authToken'); } catch {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      await anyWindow?.electronAPI?.setAuthToken?.('');
      setStatus('Signed out');
    } catch {
      setStatus('Signed out');
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
      <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>{mode === 'signin' ? '🔐 Sign In' : '✨ Create Account'}</h2>
      <p className="text-sm mt-1" style={{ color: theme.colors.text.secondary }}>
        {mode === 'signin' ? 'Sign in once; your token will be remembered for future sessions.' : 'Create your DeepSoilAI account to get started.'}
      </p>

      <form className="mt-4 space-y-3" onSubmit={onSubmit} autoComplete="on" name="login" id="login-form">
        <div>
          <label htmlFor="email" className="block text-sm mb-1" style={{ color: theme.colors.text.secondary }}>Email</label>
          <input
            type="email"
            id="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            required
            inputMode="email"
            autoComplete="username email"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm mb-1" style={{ color: theme.colors.text.secondary }}>Password</label>
          <input
            type="password"
            id="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            required
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          />
        </div>
        {mode === 'signup' && (
          <div>
            <label htmlFor="confirm-password" className="block text-sm mb-1" style={{ color: theme.colors.text.secondary }}>Confirm Password</label>
            <input
              type="password"
              id="confirm-password"
              name="confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded border"
              style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
              required
              autoComplete="new-password"
            />
          </div>
        )}
        {mode === 'signin' && (
          <label className="flex items-center gap-2 text-sm" style={{ color: theme.colors.text.secondary }}>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember credentials (macOS Keychain)
          </label>
        )}
        <div className="flex items-center gap-2">
          <button type="submit" className="px-3 py-2 rounded" style={{ backgroundColor: theme.colors.primary, color: '#fff' }}>{mode === 'signin' ? 'Sign In' : 'Create Account'}</button>
          {token && (
            <button type="button" className="bg-gray-600 text-white px-3 py-2 rounded" onClick={onSignOut}>Sign Out</button>
          )}
        </div>
        <div className="text-sm mt-2" style={{ color: theme.colors.text.secondary }}>
          {mode === 'signin' ? (
            <button type="button" onClick={() => setMode('signup')} className="underline" style={{ color: theme.colors.text.primary }}>
              Need an account? Sign Up
            </button>
          ) : (
            <button type="button" onClick={() => setMode('signin')} className="underline" style={{ color: theme.colors.text.primary }}>
              Already have an account? Sign In
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            className="px-3 py-2 rounded border inline-flex items-center gap-2"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            onClick={() => startOAuth('google')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path fill="#EA4335" d="M12 10.2v3.6h5.1c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.8-4.1 2.8-6.9 0-.6-.1-1.3-.2-1.9H12z"/>
              <path fill="#34A853" d="M6.6 14.3l-1 3.1-3 .1C4 20 7.7 22 12 22c3.1 0 5.7-1 7.6-2.8l-3.1-2.4c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1z"/>
              <path fill="#4A90E2" d="M21.6 7.5l3-2.3C22.7 3.1 17.8 2 12 2 7.7 2 4 4 2.6 7.3l3 2.3c.8-2.3 3-4.1 5.6-4.1 1.7 0 3.3.6 4.5 1.7l2.9-2.7z"/>
              <path fill="#FBBC05" d="M2.6 7.3L.5 5C-.2 6.5-.2 8.3.5 9.8l3.1-2.5z"/>
            </svg>
            <span>Sign in with Google</span>
          </button>
          <button
            type="button"
            className="px-3 py-2 rounded border inline-flex items-center gap-2"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            onClick={() => startOAuth('github')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path fill={theme.colors.text.primary} d="M12 .5C5.7.5.9 5.3.9 11.6c0 4.9 3.2 9.1 7.6 10.6.6.1.8-.3.8-.6v-2.2c-3.1.7-3.8-1.5-3.8-1.5-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.3 1.8 1.3 1.1 1.8 2.9 1.3 3.6 1 .1-.8.4-1.3.7-1.6-2.5-.3-5.1-1.3-5.1-5.8 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.6.1-3.3 0 0 1-.3 3.3 1.2.9-.2 1.9-.3 2.8-.3.9 0 1.9.1 2.8.3 2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 3 .1 3.3.8.8 1.2 1.9 1.2 3.2 0 4.5-2.6 5.5-5.1 5.8.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6 4.4-1.5 7.6-5.7 7.6-10.6C23.1 5.3 18.3.5 12 .5z"/>
            </svg>
            <span>Sign in with GitHub</span>
          </button>
        </div>
      </form>

      {/* Skip sign-in — enter API-key-only mode for lab use */}
      <div className="mt-4 pt-4 border-t" style={{ borderColor: theme.colors.border.primary }}>
        <p className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>
          Running as a lab? You don&apos;t need to sign in. Add a Cloud Sync Key in Settings → API Keys, or connect to farms directly.
        </p>
        <button
          type="button"
          className="px-4 py-2 rounded text-sm w-full"
          style={{ backgroundColor: theme.colors.surface.primary, border: `1px solid ${theme.colors.border.primary}`, color: theme.colors.text.primary }}
          onClick={() => {
            logEvent('skip-signin');
            try { window.localStorage.setItem('apiKeyOnlyMode', 'true'); } catch {}
            const from = (location.state as any)?.from?.pathname || '/';
            navigate(from, { replace: true });
          }}
        >
          Continue without signing in
        </button>
      </div>

      <div className="mt-3 text-sm" style={{ color: theme.colors.text.secondary }}>
        Status: <span className="font-medium" style={{ color: theme.colors.text.primary }}>{status || (token ? 'Signed in' : 'Not signed in')}</span>
        {oauthStatus && <div className="mt-1 text-xs" style={{ color: theme.colors.text.secondary }}>{oauthStatus}</div>}
      </div>

      {/* Diagnostics */}
      <div className="mt-3 p-3 rounded border text-xs" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}>
        <div className="font-medium mb-1" style={{ color: theme.colors.text.primary }}>Environment</div>
        <div>Supabase URL: <span className="font-mono" style={{ color: theme.colors.text.primary }}>{envInfo.supabaseUrl || 'missing'}</span></div>
        <div>Supabase Key: <span style={{ color: envInfo.supabaseKey ? theme.colors.status.success : theme.colors.status.error }}>{envInfo.supabaseKey ? 'present' : 'missing'}</span></div>
        <div>API Base: <span className="font-mono" style={{ color: theme.colors.text.primary }}>{envInfo.apiBase || 'not set'}</span></div>
        <div>API /health: <span style={{ color: envInfo.apiHealth === 'ok' ? theme.colors.status.success : theme.colors.status.warning }}>{envInfo.apiHealth}</span></div>
        <div className="font-medium mt-3 mb-1" style={{ color: theme.colors.text.primary }}>Login Events</div>
        <div className="space-y-1 max-h-40 overflow-auto">
          {diag.length === 0 && <div className="italic">No events yet</div>}
          {diag.map((d, idx) => (
            <div key={`${d.ts}-${idx}`} className="flex gap-2">
              <span className="font-mono" style={{ color: theme.colors.text.secondary }}>{new Date(d.ts).toLocaleTimeString()}</span>
              <span className="font-medium" style={{ color: theme.colors.text.primary }}>{d.event}</span>
              {d.detail && (<span className="truncate" title={d.detail}>{d.detail}</span>)}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            className="px-2 py-1 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            onClick={async () => {
              try {
                const supabase = getSupabase();
                logEvent('supabase:getUser:start');
                const { data } = await supabase.auth.getUser();
                logEvent('supabase:getUser:ok', data?.user?.email || 'no user');
              } catch (e: any) {
                logEvent('supabase:getUser:error', e?.message || String(e));
              }
            }}
          >Test getUser()</button>
          <button
            type="button"
            className="px-2 py-1 rounded border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            onClick={async () => {
              try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const anyWindow: any = window as any;
                const res = await anyWindow?.electronAPI?.apiHealth?.();
                const reachable = res?.status && res.status > 0;
                const label = res?.ok ? 'ok' : (reachable ? `reachable (status ${res.status})` : 'unreachable');
                logEvent('api:health', label);
                setEnvInfo((prev) => ({ ...prev, apiHealth: label }));
              } catch {
                logEvent('api:health', 'fail');
                setEnvInfo((prev) => ({ ...prev, apiHealth: 'unreachable' }));
              }
            }}
          >Recheck health</button>
        </div>
      </div>
    </div>
  );
};

export default Login;
