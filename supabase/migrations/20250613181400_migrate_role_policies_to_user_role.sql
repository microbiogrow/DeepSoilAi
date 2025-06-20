-- Migrate RLS Policies from 'role' to 'user_role' Column
-- 
-- This migration updates all Row Level Security policies that currently depend on the 
-- varchar 'role' column to use the enum 'user_role' column instead.
-- After updating policies, it safely removes the unused 'role' column.
-- Updated: Ready for deployment - all RLS policies will be migrated safely

-- Step 1: Update all RLS policies that reference profiles.role to use profiles.user_role

-- Policy 1: admin_pricing_access on ai_model_pricing table
DROP POLICY IF EXISTS "admin_pricing_access" ON public.ai_model_pricing;
CREATE POLICY "admin_pricing_access" ON public.ai_model_pricing
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 2: admin_history_access on pricing_change_history table  
DROP POLICY IF EXISTS "admin_history_access" ON public.pricing_change_history;
CREATE POLICY "admin_history_access" ON public.pricing_change_history
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 3: admin_stats_access on admin_system_stats table
DROP POLICY IF EXISTS "admin_stats_access" ON public.admin_system_stats;
CREATE POLICY "admin_stats_access" ON public.admin_system_stats
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 4: admin_session_access on admin_session_log table
DROP POLICY IF EXISTS "admin_session_access" ON public.admin_session_log;
CREATE POLICY "admin_session_access" ON public.admin_session_log
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 5: Admin users can view all provider pricing changes on provider_pricing_changes table
DROP POLICY IF EXISTS "Admin users can view all provider pricing changes" ON public.provider_pricing_changes;
CREATE POLICY "Admin users can view all provider pricing changes" ON public.provider_pricing_changes
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 6: Admin users can update provider pricing change status on provider_pricing_changes table
DROP POLICY IF EXISTS "Admin users can update provider pricing change status" ON public.provider_pricing_changes;
CREATE POLICY "Admin users can update provider pricing change status" ON public.provider_pricing_changes
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 7: Admin users can manage margin config on pricing_margin_config table
DROP POLICY IF EXISTS "Admin users can manage margin config" ON public.pricing_margin_config;
CREATE POLICY "Admin users can manage margin config" ON public.pricing_margin_config
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Policy 8: Admin users can view monitor runs on pricing_monitor_runs table
DROP POLICY IF EXISTS "Admin users can view monitor runs" ON public.pricing_monitor_runs;
CREATE POLICY "Admin users can view monitor runs" ON public.pricing_monitor_runs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.user_role = 'admin'
        )
    );

-- Step 2: Now safely remove the unused 'role' column
-- All policies have been updated to use 'user_role' instead
DO $$ 
BEGIN
    -- Check if the 'role' column exists before attempting to drop it
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' 
        AND column_name = 'role'
        AND table_schema = 'public'
    ) THEN
        -- Log the removal for audit purposes
        RAISE NOTICE 'All policies updated - now removing unused varchar role column from profiles table';
        
        -- Drop the unused role column (now safe since policies use user_role)
        ALTER TABLE public.profiles DROP COLUMN role;
        
        RAISE NOTICE 'Successfully removed role column from profiles table after policy migration';
    ELSE
        RAISE NOTICE 'Column role does not exist in profiles table - no action needed';
    END IF;
END $$;

-- Step 3: Add comprehensive documentation to the user_role column
COMMENT ON COLUMN public.profiles.user_role IS 'Business workflow roles that determine user permissions and feature access. Valid values: user (standard customer), consultant (professional service provider), admin (system administrator). This enum column is actively used by the application for role-based access control (RBAC), workflow routing, and all RLS policies.';

-- Step 4: Add table-level comment about the role system
COMMENT ON TABLE public.profiles IS 'User profile information and preferences. The user_role column determines permissions and available features for each user type in the business workflow system. All admin-level RLS policies reference this column.';

-- Migration completed successfully
-- All RLS policies have been migrated from varchar 'role' to enum 'user_role'
-- The unused varchar 'role' column has been safely removed
-- Documentation has been added for clarity and maintainability 