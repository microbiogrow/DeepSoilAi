-- Supabase Migration: Finalize 'Credits' to 'Tokens' Refactoring
--
-- This script aligns the entire database schema with the application's refactoring 
-- from a "credit" system to a "token" system. It performs two critical tasks:
-- 1. Renames all `ai_credits_*` columns in the 'profiles' table to `ai_tokens_*`.
-- 2. Renames the `credit_transactions` table to `token_transactions`.
--
-- Running this single migration is essential for the backend services to function correctly.
-- It consolidates all necessary database changes for the token system into one file.

BEGIN;

-- Step 1: Rename columns in the 'profiles' table
-- =================================================

-- Rename 'ai_credits_banked' to 'ai_tokens_banked'
ALTER TABLE public.profiles
RENAME COLUMN ai_credits_banked TO ai_tokens_banked;

-- Rename 'ai_credits_monthly_allowance' to 'ai_tokens_monthly_allowance'
ALTER TABLE public.profiles
RENAME COLUMN ai_credits_monthly_allowance TO ai_tokens_monthly_allowance;

-- Rename 'ai_credits_remaining_monthly' to 'ai_tokens_remaining_monthly'
ALTER TABLE public.profiles
RENAME COLUMN ai_credits_remaining_monthly TO ai_tokens_remaining_monthly;

-- Rename 'enable_ai_credit_auto_recharge' to 'enable_ai_token_auto_recharge'
ALTER TABLE public.profiles
RENAME COLUMN enable_ai_credit_auto_recharge TO enable_ai_token_auto_recharge;


-- Step 2: Rename the 'credit_transactions' table to 'token_transactions'
-- =======================================================================
-- This table is used extensively for logging all token deductions and additions.

ALTER TABLE public.credit_transactions
RENAME TO token_transactions;


COMMIT; 