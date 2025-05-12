-- Migration: Add stripe_subscription_id column to profiles table
-- Context: Required for Stripe subscription management in the app.
-- Safe to run multiple times.

alter table profiles add column if not exists stripe_subscription_id text; 