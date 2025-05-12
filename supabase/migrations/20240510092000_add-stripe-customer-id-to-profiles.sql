-- Migration: Add stripe_customer_id column to profiles table
-- Context: Required for Stripe integration in the frontend app.
-- Safe to run multiple times.

alter table profiles add column if not exists stripe_customer_id text; 