-- 20250507093500_cleanup_old_upsert_recipe_function_overload.sql
-- Removes a specific leftover overloaded version of the upsert function.

-- Drop the specific incorrect overload identified from the UI
-- (Assumes arguments were UUID, TEXT, TEXT, NUMERIC, JSONB)
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(UUID, TEXT, TEXT, NUMERIC, JSONB); 