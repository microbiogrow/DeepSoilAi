-- =================================================================
-- MIGRATION: Fix and Consolidate Compost Applications RLS Policies
-- Description: This migration addresses performance issues for the
-- `compost_applications` table by:
-- 1. Fixing `auth_rls_initplan` warnings by using `(SELECT auth.uid())`.
-- 2. Consolidating multiple policies into a single, simpler policy
--    for easier management.
-- =================================================================

-- Step 1: Drop the old, inefficient policies on `compost_applications`.
DROP POLICY IF EXISTS "Users can view their own compost applications" ON public.compost_applications;
DROP POLICY IF EXISTS "Users can insert their own compost applications" ON public.compost_applications;
DROP POLICY IF EXISTS "Users can delete their own compost applications" ON public.compost_applications;

-- Step 2: Create a single, consolidated, and performant policy.
-- This policy allows users to manage their own compost application records.
-- An update policy is implicitly included and will use the same check.
CREATE POLICY "Users can manage their own compost applications"
ON public.compost_applications
FOR ALL
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid())); 