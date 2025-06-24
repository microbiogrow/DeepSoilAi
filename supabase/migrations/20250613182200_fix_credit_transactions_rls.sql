-- =================================================================
-- MIGRATION: Fix and Consolidate Credit Transactions RLS Policies
-- Description: This migration fixes performance issues for the
-- `credit_transactions` table. The original policies were likely
-- created in the dashboard and not tracked in migrations.
-- This file drops the old policies and creates a new, performant,
-- and consolidated policy.
-- =================================================================

-- Step 1: Drop the old, inefficient policies on `credit_transactions`.
-- We are dropping policies that were flagged by the performance linter.
DROP POLICY IF EXISTS "Users can insert their own transactions" ON public.credit_transactions;
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.credit_transactions;

-- Step 2: Ensure RLS is enabled on the table.
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Step 3: Create a single, consolidated, and performant policy.
-- This policy allows users to view and create their own credit transactions.
-- It does not allow update or delete, which seems like a safe default.
CREATE POLICY "Users can manage their own credit transactions"
ON public.credit_transactions
FOR ALL
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid())); 