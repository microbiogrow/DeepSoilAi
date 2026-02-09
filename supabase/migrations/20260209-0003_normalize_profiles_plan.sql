-- Migration: Normalize profiles.plan_id from latest active/trialing subscriptions
-- Date: 2026-02-09

WITH latest AS (
  SELECT DISTINCT ON (user_id)
    user_id,
    status,
    plan_id,
    updated_at,
    current_period_end
  FROM subscriptions
  WHERE plan_id IS NOT NULL
  ORDER BY user_id, COALESCE(updated_at, current_period_end) DESC NULLS LAST
)
UPDATE profiles p
SET plan_id = COALESCE(
  CASE WHEN l.status IN ('active','trialing') THEN l.plan_id END,
  'free'
)
FROM latest l
WHERE p.id = l.user_id;
