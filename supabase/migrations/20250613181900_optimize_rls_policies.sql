-- =================================================================
-- MIGRATION: Optimize RLS Policies for Performance
-- Description: This migration fixes performance issues in several
-- RLS policies by replacing direct calls to `auth.uid()` with
-- `(SELECT auth.uid())`. This ensures the function is only
-- called once per query, not for every row.
-- This change addresses the `auth_rls_initplan` warnings from
-- the Supabase Performance Advisor.
-- =================================================================

-- Step 1: Drop the inefficient policies from the `provider_pricing_changes` table.
DROP POLICY IF EXISTS "Admin users can view all provider pricing changes" ON public.provider_pricing_changes;
DROP POLICY IF EXISTS "Admin users can update provider pricing change status" ON public.provider_pricing_changes;

-- Step 2: Recreate the policies for `provider_pricing_changes` with the optimized query pattern.
CREATE POLICY "Admin users can view all provider pricing changes"
ON public.provider_pricing_changes
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.profiles
  WHERE profiles.id = (SELECT auth.uid()) AND profiles.role IN ('admin', 'super_admin')
));

CREATE POLICY "Admin users can update provider pricing change status"
ON public.provider_pricing_changes
FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM public.profiles
  WHERE profiles.id = (SELECT auth.uid()) AND profiles.role IN ('admin', 'super_admin')
));

-- Step 3: Drop the inefficient policy from the `pricing_margin_config` table.
DROP POLICY IF EXISTS "Admin users can manage margin config" ON public.pricing_margin_config;

-- Step 4: Recreate the policy for `pricing_margin_config` with the optimized query pattern.
CREATE POLICY "Admin users can manage margin config"
ON public.pricing_margin_config
FOR ALL
USING (EXISTS (
  SELECT 1 FROM public.profiles
  WHERE profiles.id = (SELECT auth.uid()) AND profiles.role IN ('admin', 'super_admin')
));

-- Step 5: Drop the inefficient policy from the `pricing_monitor_runs` table.
DROP POLICY IF EXISTS "Admin users can view monitor runs" ON public.pricing_monitor_runs;

-- Step 6: Recreate the policy for `pricing_monitor_runs` with the optimized query pattern.
CREATE POLICY "Admin users can view monitor runs"
ON public.pricing_monitor_runs
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.profiles
  WHERE profiles.id = (SELECT auth.uid()) AND profiles.role IN ('admin', 'super_admin')
));

-- Step 7: Drop the inefficient policies from the `admin_notifications` table.
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.admin_notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.admin_notifications;

-- Step 8: Recreate the policies for `admin_notifications` with the optimized query pattern.
CREATE POLICY "Users can view their own notifications"
ON public.admin_notifications
FOR SELECT
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their own notifications"
ON public.admin_notifications
FOR UPDATE
USING (user_id = (SELECT auth.uid())); 