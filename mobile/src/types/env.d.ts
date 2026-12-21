/**
 * Environment variable declarations for the Expo mobile app.
 * Mirrors NEXT_PUBLIC_* pattern from the web frontend.
 */

/**
 * React Native's build-mode flag (true in dev bundles, false in release).
 * Declared here because this project's type resolution does not pull in
 * React Native's global typings.
 */
declare const __DEV__: boolean;

declare namespace NodeJS {
  interface ProcessEnv {
    readonly NODE_ENV: 'development' | 'production' | 'test';

    /** Supabase project URL (e.g., https://xxxxxxxxxxxx.supabase.co) */
    readonly EXPO_PUBLIC_SUPABASE_URL: string;
    /** Supabase anonymous key (safe for client-side) */
    readonly EXPO_PUBLIC_SUPABASE_ANON_KEY: string;
    /** Backend API base URL (e.g., https://api.deepsoilai.com or http://localhost:3001) */
    readonly EXPO_PUBLIC_API_URL: string;
    /** Optional: app's public URL */
    readonly EXPO_PUBLIC_APP_URL?: string;
    /** Optional: Stripe publishable key for payments */
    readonly EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY?: string;
    /** Enable auth debug logging */
    readonly EXPO_PUBLIC_AUTH_DIAGNOSTICS?: string;
    /** Enable API debug logging */
    readonly EXPO_PUBLIC_API_DEBUG?: string;
  }
}
