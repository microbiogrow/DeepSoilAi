import React, { useEffect, useState, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';

/** Decode JWT payload locally — no network, never throws on email extraction. */
function decodeJwtEmail(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.email || payload.user_metadata?.email || null;
  } catch {
    return null;
  }
}

const AccountPanel: React.FC = () => {
  const { theme } = useTheme();
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  // Track the last known signed-in token so we can JWT-decode locally even
  // if the IPC broadcast is delayed or the polling path hits a transient error.
  const lastTokenRef = useRef<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;

    // ── 1. Instant auth-state broadcast from main process ──
    anyWindow?.electronAPI?.onAuthState?.((info: { status: 'signed-in'|'signed-out'; email?: string|null; token?: string|null }) => {
      if (info.status === 'signed-in') {
        if (info.email) {
          setEmail(info.email);
        } else if (info.token) {
          // Main already decoded the email; fall back to local decode
          const decoded = decodeJwtEmail(info.token);
          setEmail(decoded);
        }
        if (info.token) lastTokenRef.current = info.token;
        setStatus('Signed in');
      } else {
        lastTokenRef.current = null;
        setEmail(null);
        setStatus('Signed out');
      }
    });

    // ── 2. Periodic poll (IPC JWT-decode — no network, no Supabase client) ──
    const refreshUser = async () => {
      // Only attempt refresh if we already know we're signed in;
      // otherwise we'd be hammering IPC for no reason.
      try {
        const r = await anyWindow?.electronAPI?.getAuthToken?.();
        const token: string | null = r?.token || null;

        if (token) {
          lastTokenRef.current = token;
          // Decode locally first (instant) and fall back to IPC if needed
          const localEmail = decodeJwtEmail(token);
          if (localEmail) {
            setEmail(localEmail);
            setStatus('Signed in');
            return;
          }
          // Local decode missed email (unusual); try IPC
          const res = await anyWindow?.electronAPI?.getSupabaseUser?.(token);
          if (res?.ok && res?.user?.email) {
            setEmail(res.user.email);
            setStatus('Signed in');
            return;
          }
          // Token exists but couldn't get email — don't null existing state
        }
        // No token → definitely signed out
        if (!token) {
          lastTokenRef.current = null;
          setEmail(null);
          setStatus('Signed out');
        }
      } catch {
        // Transient IPC error — do NOT null the email. The onAuthState
        // broadcast will keep it correct. Only clear if we have no token.
        if (!lastTokenRef.current) {
          setEmail(null);
        }
      }
    };

    // Boot: try to recover from localStorage token immediately
    try {
      const stored = window.localStorage.getItem('authToken');
      if (stored) {
        lastTokenRef.current = stored;
        const decoded = decodeJwtEmail(stored);
        if (decoded) {
          setEmail(decoded);
          setStatus('Signed in');
        }
        // Push to main process so it picks up the session
        anyWindow?.electronAPI?.setAuthToken?.(stored);
      }
    } catch {
      // ignore
    }

    refreshUser();
    const timer = setInterval(refreshUser, 5000); // 5s (was 2s — reduce IPC pressure)
    return () => {
      clearInterval(timer);
      try { anyWindow?.electronAPI?.removeAllListeners?.('auth:state'); } catch {}
    };
  }, []);

  const signOut = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      await anyWindow?.electronAPI?.setAuthToken?.('');
      try { window.localStorage.removeItem('authToken'); } catch {}
      lastTokenRef.current = null;
      setStatus('Signed out');
      setEmail(null);
    } catch {
      setStatus('Signed out');
      setEmail(null);
    }
  };

  const forgetCredentials = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      await anyWindow?.electronAPI?.deleteCredentials?.();
      setStatus('Saved credentials cleared');
    } catch {
      setStatus('Unable to clear credentials');
    }
  };

  return (
    <div className="space-y-3">
      <div className="text-sm" style={{ color: theme.colors.text.secondary }}>
        Status: <span className="font-medium" style={{ color: theme.colors.text.primary }}>{email ? 'Signed in' : 'Not signed in'}</span>
      </div>
      {email && (
        <div className="text-sm" style={{ color: theme.colors.text.secondary }}>
          Email: <span className="font-medium" style={{ color: theme.colors.text.primary }}>{email}</span>
        </div>
      )}
      <div className="flex items-center gap-2">
        <button type="button" className="px-3 py-2 rounded" style={{ backgroundColor: theme.colors.primary, color: '#fff' }} onClick={signOut}>Sign Out</button>
        <button type="button" className="px-3 py-2 rounded border" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, color: theme.colors.text.primary }} onClick={forgetCredentials}>Forget Saved Credentials</button>
      </div>
      {status && (
        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>{status}</div>
      )}
    </div>
  );
};

export default AccountPanel;
