-- Migration: Add USD credit columns and budget guardrail fields to tokens table
-- Phase 2: USD Credit System — replaces token packages with dollar-based credits
-- Date: 2026-06-22

-- ============================================================================
-- Add columns to tokens table for USD credit system
-- ============================================================================

-- Credit rate: how many platform tokens a user gets per $1.00 USD
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS credit_rate_tokens_per_dollar INTEGER DEFAULT 1200;

-- Auto-recharge: dollar amount (in cents) to charge on each auto-recharge
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS auto_recharge_amount_cents INTEGER DEFAULT NULL;

-- Budget guardrails: monthly spend cap in cents (NULL = no cap)
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS monthly_spend_cap_cents INTEGER DEFAULT NULL;

-- Budget guardrails: daily spend cap in cents (NULL = no cap)
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS daily_spend_cap_cents INTEGER DEFAULT NULL;

-- Notification thresholds: JSON array of percentages at which to warn the user
-- e.g., [50, 80, 90, 100] means email at 50%, 80%, 90%, and 100% of monthly cap
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS spend_notification_thresholds JSONB DEFAULT '[50, 80, 100]';

-- Per-feature caps: JSON object mapping feature names to monthly spend caps in cents
-- e.g., {"ai_chat": 1000, "sample_analysis": 2000, "mcp_tools": 500}
ALTER TABLE public.tokens
ADD COLUMN IF NOT EXISTS per_feature_caps_cents JSONB DEFAULT '{}';

COMMENT ON COLUMN public.tokens.credit_rate_tokens_per_dollar IS 'Platform tokens credited per $1.00 USD purchased (default 1200 = $0.00083/token)';
COMMENT ON COLUMN public.tokens.auto_recharge_amount_cents IS 'Amount in USD cents to charge on each auto-recharge trigger (NULL uses legacy bundle)';
COMMENT ON COLUMN public.tokens.monthly_spend_cap_cents IS 'Monthly USD spend cap in cents — soft cap warns, hard cap blocks (NULL = no cap)';
COMMENT ON COLUMN public.tokens.daily_spend_cap_cents IS 'Daily USD spend cap in cents (NULL = no cap)';
COMMENT ON COLUMN public.tokens.spend_notification_thresholds IS 'JSON array of percentages [0-100] at which to email spend warnings';
COMMENT ON COLUMN public.tokens.per_feature_caps_cents IS 'JSON object: {"feature_name": cap_in_cents} — per-feature monthly spend caps';
