-- Migration: Enforce Plan ID Integrity
-- Description: This migration addresses a critical data integrity issue where users
-- could be created with a `null` `plan_id`, causing application errors.
-- This migration performs two actions:
-- 1. DATA CLEANUP: It finds all existing user profiles with a `null` `plan_id`
--    and assigns them the default 'free' plan.
-- 2. SCHEMA ENFORCEMENT: It modifies the `profiles` table to ensure the
--    `plan_id` column can no longer be null and defaults to 'free' for all
--    newly created records.

-- STEP 1: DATA CLEANUP
-- Assign 'free' plan to all users where plan_id is currently NULL.
-- This ensures that all existing records are valid before we apply the new constraint.
-- This step prevents constraint violations when we add the NOT NULL constraint.
UPDATE public.profiles
SET plan_id = 'free'
WHERE plan_id IS NULL;

-- STEP 2: SCHEMA ENFORCEMENT
-- Add a `DEFAULT 'free'` constraint to the plan_id column.
-- This ensures any new user profile created without a specified plan_id will automatically be assigned the 'free' plan.
-- This provides a safety net for future user creation processes.
ALTER TABLE public.profiles
ALTER COLUMN plan_id SET DEFAULT 'free';

-- Add a `NOT NULL` constraint to the plan_id column.
-- This prevents any future operation from setting this critical field to NULL.
-- This constraint ensures data integrity and prevents application errors.
ALTER TABLE public.profiles
ALTER COLUMN plan_id SET NOT NULL;

-- VERIFICATION: Check the current state of the plan_id column
-- This query confirms that the plan_id column is not nullable and has a default value.
-- It should show that the column is properly configured after the migration.
SELECT 
  column_name, 
  is_nullable, 
  column_default,
  data_type
FROM information_schema.columns
WHERE table_name = 'profiles' AND column_name = 'plan_id';

-- VERIFICATION: Confirm no NULL plan_id values remain
-- This query should return 0 if the cleanup was successful.
-- Any non-zero result indicates that some records still have NULL plan_id values.
SELECT 
  'NULL plan_id count' as check_type,
  COUNT(*) as count
FROM public.profiles
WHERE plan_id IS NULL;

-- VERIFICATION: Show current plan distribution
-- This query shows the distribution of plan types after the migration.
-- It helps confirm that the 'free' plan assignment worked correctly.
SELECT 
  'Plan distribution after migration' as info,
  plan_id,
  COUNT(*) as user_count
FROM public.profiles
GROUP BY plan_id
ORDER BY user_count DESC;

-- VERIFICATION: Check for any invalid plan references
-- This query identifies any plan_id values that might not be expected.
-- It helps ensure data integrity by catching any unexpected plan types.
SELECT 
  'Invalid plan types' as issue,
  plan_id,
  COUNT(*) as count
FROM public.profiles
WHERE plan_id NOT IN ('free', 'beginner', 'pro', 'enterprise', 'custom')
GROUP BY plan_id;

-- Log migration completion
-- This comment serves as a record that the plan_id integrity enforcement was successfully applied.
-- The verification queries above should confirm that all constraints are properly set and no NULL values remain. 