-- Migration: Add non-breaking columns and indexes for subscriptions & profiles
-- Date: 2026-02-09

-- Subscriptions: add columns if not present
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS plan_id text,
  ADD COLUMN IF NOT EXISTS price_id text,
  ADD COLUMN IF NOT EXISTS cycle text,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean,
  ADD COLUMN IF NOT EXISTS raw_payload jsonb,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text;

-- Subscriptions: indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_subs_stripe_sub_id
  ON subscriptions (stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subs_user_id ON subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_subs_plan_id ON subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_subs_price_id ON subscriptions (price_id);
CREATE INDEX IF NOT EXISTS idx_subs_customer_id ON subscriptions (stripe_customer_id);

-- Profiles: ensure required columns and unique index on stripe_customer_id
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS plan_id text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_stripe_cust
  ON profiles (stripe_customer_id);
