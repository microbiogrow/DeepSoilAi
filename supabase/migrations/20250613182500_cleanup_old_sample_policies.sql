-- =================================================================
-- MIGRATION: Cleanup Old RLS Policies on Sample Tables
-- Description: This migration removes old, redundant, and likely
-- dashboard-created RLS policies from the `sample_cores` and
-- `sample_core_media` tables.
--
-- The correct policies for these tables were created in the
-- `20250613181800_consolidate_and_fix_rls_policies.sql` migration.
-- This file just cleans up the legacy policies that are now
-- causing `multiple_permissive_policies` warnings.
-- =================================================================

-- Step 1: Drop the old, redundant policy from `sample_cores`.
DROP POLICY IF EXISTS "Users can manage cores for their own samples" ON public.sample_cores;

-- Step 2: Drop the old, redundant policy from `sample_core_media`.
DROP POLICY IF EXISTS "Users can manage core media for their own samples" ON public.sample_core_media; 