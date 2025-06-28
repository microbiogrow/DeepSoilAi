-- =================================================================
-- MIGRATION: Fix Token Purchase Balance Updates
--
-- PURPOSE:
-- This script corrects a critical bug where token purchases from Stripe
-- were not updating the user's balance. It addresses this by:
--   1. Ensuring the `profiles` table has an `ai_tokens_banked` column.
--   2. Creating a robust RPC function `add_banked_tokens` that the
--      Stripe webhook can call to atomically update a user's balance.
--
-- This script is idempotent and safe to re-run.
-- =================================================================

BEGIN;

-- Step 1: Ensure the `ai_tokens_banked` column exists in the `profiles` table.
--
-- We add the column only if it doesn't already exist. We also make sure
-- it cannot be null and defaults to 0, which enforces data integrity
-- for all new and existing user profiles.

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS ai_tokens_banked INTEGER NOT NULL DEFAULT 0;


-- Step 2: Create or Replace the `add_banked_tokens` database function.
--
-- This function is the new source of truth for adding purchased tokens.
-- The Stripe webhook handler calls this RPC function.

CREATE OR REPLACE FUNCTION public.add_banked_tokens(
    user_id_in uuid,
    tokens_to_add integer
)
RETURNS void
LANGUAGE plpgsql
-- SECURITY DEFINER is critical for security. It allows the function to execute
-- with the permissions of the function's owner (typically a superuser),
-- not the calling role ('authenticated'). This lets our backend update the
-- profiles table via this function without giving the 'authenticated' role
-- direct, broad UPDATE permissions on the entire table.
SECURITY DEFINER
-- Set a search path to prevent hijacking.
SET search_path = public
AS $$
BEGIN
    -- The core logic: Atomically update the `ai_tokens_banked` column for
    -- the specified user. `COALESCE` handles any legacy rows where the
    -- value might be NULL, treating it as 0 before adding the new amount.
    UPDATE public.profiles
    SET ai_tokens_banked = COALESCE(public.profiles.ai_tokens_banked, 0) + tokens_to_add
    WHERE id = user_id_in;
END;
$$;


-- Step 3: Grant necessary permissions.
--
-- We must explicitly grant permission for the `authenticated` role (which
-- the Supabase client uses) to call this new function.

GRANT EXECUTE
ON FUNCTION public.add_banked_tokens(user_id_in uuid, tokens_to_add integer)
TO authenticated;


-- Step 4: Revoke unnecessary public permissions (Security Best Practice).
--
-- By default, new functions can sometimes be a-ok to be executed by the `public` role.
-- We revoke this to ensure only explicitly granted roles can run this function.

REVOKE EXECUTE
ON FUNCTION public.add_banked_tokens(user_id_in uuid, tokens_to_add integer)
FROM public;


COMMIT;

-- =================================================================
-- END OF MIGRATION
-- ================================================================= 