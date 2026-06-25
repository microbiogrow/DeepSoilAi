/**
 * User API client — profile, entitlements.
 */

import { apiGet, apiPut } from './client';

export interface UserEntitlements {
  plan_id?: string | null;
  plan_name?: string | null;
  ai_credits_monthly_allowance?: number | null;
  ai_credits_remaining_monthly?: number | null;
  ai_credits_banked?: number | null;
  subscription_status?: string | null;
  subscription_current_period_end?: string | null;
}

export interface UserProfile {
  id: string;
  email?: string;
  user_role?: string;
  created_at?: string;
  entitlements?: UserEntitlements;
}

export async function fetchUserProfile(): Promise<UserProfile> {
  return apiGet<UserProfile>('users/me');
}

export async function fetchUserEntitlements(): Promise<UserEntitlements> {
  const data = await apiGet<unknown>('users/me/entitlements');
  return data as UserEntitlements;
}

export async function updateUserPreferences(prefs: Record<string, unknown>): Promise<void> {
  await apiPut('users/me/preferences', prefs);
}
