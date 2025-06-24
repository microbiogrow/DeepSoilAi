-- =================================================================
-- MIGRATION: Fix and Consolidate Garden Beds RLS Policies
-- Description: This migration addresses two performance issues
-- related to the `garden_beds` table:
-- 1. `auth_rls_initplan`: Replaces direct `auth.uid()` calls.
-- 2. `multiple_permissive_policies`: Consolidates multiple
--    conflicting and duplicate permissive policies into a single policy.
-- =================================================================

-- Step 1: Drop all old, conflicting, and inefficient policies on `garden_beds`.
-- Dropping both sets of policies identified by the linter and found in the archive.
DROP POLICY IF EXISTS "Users can delete their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Users can insert their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Users can update their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Users can view their own garden beds" ON public.garden_beds;

DROP POLICY IF EXISTS "Allow users to delete their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Allow users to insert their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Allow users to update their own garden beds" ON public.garden_beds;
DROP POLICY IF EXISTS "Allow users to select their own garden beds" ON public.garden_beds;

-- Step 2: Create a single, consolidated, and performant policy for `garden_beds`.
-- This policy allows users to perform any action on their own garden beds.
CREATE POLICY "Users can manage their own garden beds"
ON public.garden_beds
FOR ALL
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid())); 