-- Migration: Drop deprecated profiles.stripe_subscription_id now that code paths are cleaned
-- Date: 2026-02-09

ALTER TABLE profiles
  DROP COLUMN IF EXISTS stripe_subscription_id;
