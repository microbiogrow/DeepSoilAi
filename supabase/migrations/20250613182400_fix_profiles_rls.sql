-- =================================================================
-- MIGRATION: Fix and Consolidate Profiles RLS Policies
-- Description: This migration addresses performance issues
-- related to the `profiles` table by consolidating multiple
-- permissive policies for SELECT and UPDATE into single,
-- performant policies.
-- =================================================================

-- Step 1: Drop all the old, conflicting, and inefficient policies on `profiles`.
DROP POLICY IF EXISTS "Allow individual read access" ON public.profiles;
DROP POLICY IF EXISTS "Consultants can read profiles they are assigned to" ON public.profiles;
DROP POLICY IF EXISTS "Users can read their own profile" ON public.profiles;

DROP POLICY IF EXISTS "Allow individual update access" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;


-- Step 2: Create a consolidated and performant SELECT policy.
-- This allows users to view their own profile, and allows consultants
-- to view the profiles of users they are assigned to.
-- It assumes an `assigned_consultant` column exists on the profiles table.
CREATE POLICY "Allow read access for own or assigned profiles"
ON public.profiles
FOR SELECT
USING (
  (id = (SELECT auth.uid())) OR
  (assigned_consultant = (SELECT auth.uid()))
);


-- Step 3: Create a consolidated and performant UPDATE policy.
-- This allows users to update their own profile.
CREATE POLICY "Allow update for own profile"
ON public.profiles
FOR UPDATE
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid())); 