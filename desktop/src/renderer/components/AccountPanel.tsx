import React, { useEffect, useState } from 'react';
import { getSupabase } from '../services/supabase';
import { useTheme } from '../contexts/ThemeContext';

const AccountPanel: React.FC = () => {
  const { theme } = useTheme();
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    // Subscribe for instant auth updates
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    anyWindow?.electronAPI?.onAuthState?.((info: { status: 'signed-in'|'signed-out'; email?: string|null; token?: string|null }) => {
      try {
        if (info.status === 'signed-in') {
          if (info.email) setEmail(info.email);
          else if (info.token) {
            anyWindow?.electronAPI?.getSupabaseUser?.(info.token).then((res: any) => {
              if (res?.ok && res.user) setEmail(res.user.email || null);
            }).catch(() => {});
          } else {
            const supabase = getSupabase();
            supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email || null)).catch(() => {});
          }
          setStatus('Signed in');
        } else {
          setEmail(null);
          setStatus('Signed out');
        }
      } catch {}
    });
    const refreshUser = async () => {
      try {
        const supabase = getSupabase();
        const r = await anyWindow?.electronAPI?.getAuthToken?.();
        const token = r?.token || '';
        if (token) {
          const res = await anyWindow?.electronAPI?.getSupabaseUser?.(token);
          if (res?.ok && res.user) setEmail(res.user.email || null);
          else {
            const { data } = await supabase.auth.getUser(token);
            setEmail(data.user?.email || null);
          }
        } else {
          const { data } = await supabase.auth.getUser();
          setEmail(data.user?.email || null);
        }
      } catch {
        setEmail(null);
      }
    };
    refreshUser();
    const timer = setInterval(refreshUser, 2000);
    return () => { clearInterval(timer); anyWindow?.electronAPI?.removeAllListeners?.('auth:state'); };
  }, []);

  const signOut = async () => {
    try {
      const supabase = getSupabase();
      await supabase.auth.signOut();
    } catch {}
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyWindow: any = window as any;
      await anyWindow?.electronAPI?.setAuthToken?.('');
      setStatus('Signed out');
      setEmail(null);
    } catch {
      setStatus('Signed out');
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
