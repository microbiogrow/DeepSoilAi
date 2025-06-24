-- =================================================================
-- MIGRATION: Fix and Consolidate Calendar Events RLS Policies
-- Description: This migration addresses two performance issues
-- related to the `calendar_events` table:
-- 1. `auth_rls_initplan`: Replaces direct `auth.uid()` calls.
-- 2. `multiple_permissive_policies`: Consolidates multiple
--    permissive policies into a single policy.
--
-- The original policies were found in an archived migration,
-- so this brings the policy definitions back into the active
-- migration path and fixes them.
-- =================================================================

-- Step 1: Drop all the old, conflicting, and inefficient policies on `calendar_events`.
-- These policies were identified by the Supabase Performance Advisor.
DROP POLICY IF EXISTS "Allow individual delete access" ON public.calendar_events;
DROP POLICY IF EXISTS "Allow individual insert access" ON public.calendar_events;
DROP POLICY IF EXISTS "Allow individual read access" ON public.calendar_events;
DROP POLICY IF EXISTS "Allow individual update access" ON public.calendar_events;
-- Dropping other policies flagged in the report, just in case they exist.
DROP POLICY IF EXISTS "Allow individual Read Access" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable delete for users based on user_id" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.calendar_events;
DROP POLICY IF EXISTS "Enable update for users based on email" ON public.calendar_events;

-- Step 2: Create a single, consolidated, and performant policy for `calendar_events`.
-- This policy allows users to perform any action on their own events.
CREATE POLICY "Users can manage their own calendar events"
ON public.calendar_events
FOR ALL
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid())); 