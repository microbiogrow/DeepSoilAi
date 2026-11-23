/**
 * Auth context provider — React Context wrapping Supabase auth state.
 * Provides user, session, loading state, and signIn/signUp/signOut methods.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User, AuthChangeEvent } from '@supabase/supabase-js';
import { supabase } from '../supabase/client';
import { apiRequest, setCachedToken, clearCachedToken } from '../api/client';

// ── Types ────────────────────────────────────────────────────────────────────

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    metadata?: Record<string, unknown>,
  ) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
}

interface GatewaySession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user?: User;
}

interface GatewaySignupResponse {
  success: boolean;
  user: User;
  session: GatewaySession | null;
  requiresEmailConfirmation: boolean;
  message: string;
}

// ── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// ── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    isLoading: true,
    isAuthenticated: false,
  });

  // Listen for auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        const user = session?.user ?? null;
        setState({
          user,
          session,
          isLoading: false,
          isAuthenticated: !!session,
        });

        // Sync token with API client cache
        if (session?.access_token) {
          setCachedToken(session.access_token);
        } else {
          clearCachedToken();
        }
      },
    );

    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user ?? null;
      setState({
        user,
        session,
        isLoading: false,
        isAuthenticated: !!session,
      });

      if (session?.access_token) {
        setCachedToken(session.access_token);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const auth = await apiRequest<GatewaySession>('auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuth: true,
      });

      if (!auth.access_token || !auth.refresh_token) {
        return { error: 'Login failed: no session returned.' };
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: auth.access_token,
        refresh_token: auth.refresh_token,
      });

      if (error) return { error: error.message };

      const session = data.session ?? null;
      if (session?.access_token) setCachedToken(session.access_token);
      setState({
        user: session?.user ?? null,
        session,
        isLoading: false,
        isAuthenticated: !!session,
      });

      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Sign in failed' };
    }
  }, []);

  const signUp = useCallback(async (
    email: string,
    password: string,
    metadata?: Record<string, unknown>,
  ) => {
    try {
      const result = await apiRequest<GatewaySignupResponse>('auth/signup', {
        method: 'POST',
        body: { email, password, metadata },
        skipAuth: true,
      });

      if (!result.success) {
        return { error: result.message || 'Sign up failed' };
      }

      if (!result.session) {
        return {
          message: result.message,
        };
      }

      const { data, error } = await supabase.auth.setSession({
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token,
      });

      if (error) return { error: error.message };

      const session = data.session ?? null;
      if (session?.access_token) setCachedToken(session.access_token);
      setState({
        user: session?.user ?? null,
        session,
        isLoading: false,
        isAuthenticated: !!session,
      });

      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Sign up failed' };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      clearCachedToken();
      setState({
        user: null,
        session: null,
        isLoading: false,
        isAuthenticated: false,
      });
    }
  }, []);

  const value: AuthContextValue = {
    ...state,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
