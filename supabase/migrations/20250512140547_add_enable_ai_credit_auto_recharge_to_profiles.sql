-- Add enable_ai_credit_auto_recharge column to the 'profiles' table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS enable_ai_credit_auto_recharge BOOLEAN DEFAULT FALSE;

-- Add comment for the new column in 'profiles'
COMMENT ON COLUMN public.profiles.enable_ai_credit_auto_recharge IS 'User setting for enabling auto-recharge of AI credits.';

-- Ensure appropriate permissions for the authenticated role to select this new column
-- and for service_role to update it.
-- Note: Specific grant for SELECT on a new column to 'authenticated' is often not needed if SELECT on the whole table is already granted.
-- However, explicit UPDATE grant for 'service_role' on the new column is good practice if not covered by a blanket UPDATE.

-- Example: Grant SELECT on the new column to authenticated users if needed.
-- GRANT SELECT (enable_ai_credit_auto_recharge) ON public.profiles TO authenticated;

-- Example: Grant UPDATE on the new column to the service_role if needed.
-- GRANT UPDATE (enable_ai_credit_auto_recharge) ON public.profiles TO service_role;

SELECT 'Column enable_ai_credit_auto_recharge added to public.profiles table successfully.'; 