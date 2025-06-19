-- Remove Unused Role Column from Profiles Table
-- 
-- This migration safely removes the varchar 'role' column that appears to be unused.
-- The 'user_role' enum column is the one actually being used by the application.
-- 
-- Background: The profiles table has both a varchar 'role' column and an enum 'user_role' column.
-- Analysis shows that the application uses 'user_role' for business logic and permissions,
-- while the varchar 'role' column is not referenced in the codebase.

-- Step 1: Safely remove the unused 'role' column if it exists
-- Using IF EXISTS pattern to ensure idempotent migration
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
        RAISE NOTICE 'Removing unused varchar role column from profiles table';
        
        -- Drop the unused role column
        ALTER TABLE public.profiles DROP COLUMN role;
        
        RAISE NOTICE 'Successfully removed role column from profiles table';
    ELSE
        RAISE NOTICE 'Column role does not exist in profiles table - no action needed';
    END IF;
END $$;

-- Step 2: Add comprehensive documentation to the user_role column
-- This ensures the purpose and usage of the remaining role column is clear
COMMENT ON COLUMN public.profiles.user_role IS 'Business workflow roles that determine user permissions and feature access. Valid values: user (standard customer), consultant (professional service provider), admin (system administrator). This enum column is actively used by the application for role-based access control (RBAC) and workflow routing.';

-- Step 3: Add table-level comment about the role system
COMMENT ON TABLE public.profiles IS 'User profile information and preferences. The user_role column determines permissions and available features for each user type in the business workflow system.';

-- Migration completed successfully
-- The unused varchar 'role' column has been removed
-- The enum 'user_role' column remains as the authoritative role field
-- Documentation has been added for clarity and maintainability 