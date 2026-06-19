import { getSupabase } from './supabase';

export type LoginResponse = {
  token: string;
  expiresAt?: string;
};

export async function login(email: string, password: string): Promise<LoginResponse> {
  // Prefer main-process sign-in to avoid renderer CORS
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  const env: any = (import.meta as any)?.env || (anyWindow?.__appEnv) || {};
  const url = env?.VITE_SUPABASE_URL as string | undefined;
  const anon = env?.VITE_SUPABASE_ANON_KEY as string | undefined;
  // Try IPC bridge — main process resolves its own env if url/anon are missing
  if (anyWindow?.electronAPI?.supabaseSignInPassword) {
    const r = await anyWindow.electronAPI.supabaseSignInPassword(email, password, url, anon);
    if (r?.ok && r?.token) {
      return { token: r.token };
    }
    // Fall through to renderer client if main-process call fails
    if (r?.error) {
      // eslint-disable-next-line no-console
      console.warn('Main-process sign-in failed:', r.error);
      throw new Error(`Login failed: ${r.error}`);
    }
  }
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(`Login failed: ${error.message}`);
  }
  const token = data.session?.access_token;
  if (!token) throw new Error('Login failed: no access token');
  return { token };
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem('authToken');
  } catch {
    return null;
  }
}

export function storeToken(token: string): void {
  try {
    window.localStorage.setItem('authToken', token);
  } catch {
    // ignore
  }
}
