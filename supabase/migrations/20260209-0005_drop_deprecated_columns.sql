-- Migration: Drop deprecated columns (guarded; run after code cleanup)
-- Date: 2026-02-09

-- IMPORTANT: The backend currently selects profiles.stripe_subscription_id in some code paths.
-- To avoid breaking runtime, keep this DROP commented until deprecated usages are removed.

-- ALTER TABLE profiles
--   DROP COLUMN IF EXISTS stripe_subscription_id;
