-- supabase/migrations/20240510092000_add_stripe_customer_id_to_profiles.sql
-- Purpose: Adds the stripe_customer_id to the public.profiles table.
-- This file is being restored to Git history to align with the production database's
-- migration log, where this migration version is already marked as applied.
-- The IF NOT EXISTS clause ensures it's safe if run against a DB
-- where the column might already exist.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;

COMMENT ON COLUMN public.profiles.stripe_customer_id IS 'Stripe Customer ID for billing'; 