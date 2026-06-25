/**
 * Profile type — mirrors DSAI_frontend/src/types/profile.ts.
 */

import type { User as SupabaseUser } from '@supabase/supabase-js';

export interface Profile extends SupabaseUser {
  preferences?: Record<string, unknown>;
  user_role?: 'user' | 'consultant' | 'admin' | 'super_admin';

  // Plan & subscription
  plan_id?: string | null;
  ai_credits_monthly_allowance?: number | null;
  ai_credits_remaining_monthly?: number | null;
  ai_credits_banked?: number | null;

  // Billing
  stripe_customer_id?: string | null;
  enable_ai_credit_auto_recharge?: boolean | null;
  subscription_status?: string | null;
  subscription_current_period_end?: string | null;

  // Xylo evolution
  knowledge_points?: number | null;
}
