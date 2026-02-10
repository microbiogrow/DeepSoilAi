-- Migration: Backfill subscriptions.plan_id and subscriptions.cycle from Stripe price_id
-- Date: 2026-02-09

-- Create a temporary mapping table for price_id -> plan_id + cycle
CREATE TEMP TABLE price_plan_map (
  price_id text PRIMARY KEY,
  plan_id text NOT NULL,
  cycle text NOT NULL CHECK (cycle IN ('monthly','annual'))
);

-- Insert LIVE Stripe Price IDs from pricing.ts
-- Beginner
INSERT INTO price_plan_map (price_id, plan_id, cycle) VALUES
  ('price_1RVH3VEhxGZwkYUhHSJlMrcm', 'beginner', 'monthly'),
  ('price_1RVH3VEhxGZwkYUh04TL09Rh', 'beginner', 'annual');

-- GroPro (and legacy 'pro' alias share same IDs; DB uses 'gropro')
INSERT INTO price_plan_map (price_id, plan_id, cycle) VALUES
  ('price_1RVLz3EhxGZwkYUhKwTHj1Yr', 'gropro', 'monthly'),
  ('price_1RVM4REhxGZwkYUhbJGGSDGo', 'gropro', 'annual');

-- Backfill subscriptions where mapping exists and values are missing
UPDATE subscriptions s
SET plan_id = m.plan_id,
    cycle = m.cycle
FROM price_plan_map m
WHERE s.price_id = m.price_id
  AND (s.plan_id IS NULL OR s.cycle IS NULL);

-- Drop temp map table
DROP TABLE price_plan_map;
