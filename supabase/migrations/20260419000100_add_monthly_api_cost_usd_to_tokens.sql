-- Migration: Add monthly_api_cost_usd to tokens table for per-user API spend cap enforcement
-- Applied: 2026-04-19
--
-- Purpose:
--   Track estimated provider API costs (Anthropic + OpenAI) attributed to each user
--   per calendar month. Used by tokenService.deductTokens() to enforce a soft cap
--   ($10/mo warn) and hard cap ($20/mo block) so a single user cannot generate
--   unbounded provider costs.
--
-- Reset: This column should be zeroed at the start of each calendar month.
--   Add a pg_cron job or Supabase Edge Function cron to run:
--     UPDATE tokens SET monthly_api_cost_usd = 0
--     WHERE date_trunc('month', updated_at) < date_trunc('month', now());
--   OR reset per-row the first time deductTokens() is called in a new month.

ALTER TABLE tokens
  ADD COLUMN IF NOT EXISTS monthly_api_cost_usd DECIMAL(10, 6) NOT NULL DEFAULT 0.0;

-- Index is not needed here — queries are always by user_id (already indexed on PK/user_id).

-- Comment for schema docs
COMMENT ON COLUMN tokens.monthly_api_cost_usd IS
  'Estimated provider API cost (USD) attributed to this user in the current calendar month. '
  'Used for per-user spend cap enforcement. Reset to 0 at month rollover. '
  'Soft cap: $10 (logs warning). Hard cap: $20 (blocks deduction). '
  'Overridable via MONTHLY_API_SPEND_SOFT_CAP_USD and MONTHLY_API_SPEND_HARD_CAP_USD env vars.';
