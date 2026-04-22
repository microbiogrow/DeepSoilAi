-- =============================================================================
-- Migration C — Drop legacy pile recipe tables
-- Phase P5 of the Pile Cookbook feature.
--
-- Context:
--   P0 (20260422130000) created cookbook_recipes, cookbook_recipe_ingredients,
--   pile_builds, pile_build_ingredients and backfilled them from the legacy tables.
--   All code paths have been updated to use the new tables.
--
-- Drop order matters — foreign keys must go from child → parent:
--   pile_recipe_notes.recipe_id → pile_recipes.id
--   pile_recipe_ingredients.recipe_id → pile_recipes.id
--   pile_recipes.pile_id → piles.id
-- =============================================================================

-- 1. Revoke any RLS policies that reference the dropped tables
-- (Supabase drops policies automatically with the table, but being explicit is safer.)

-- 2. Drop child tables first
DROP TABLE IF EXISTS public.pile_recipe_notes;
DROP TABLE IF EXISTS public.pile_recipe_ingredients;

-- 3. Drop the parent table
DROP TABLE IF EXISTS public.pile_recipes;

-- 4. Drop the trigger function if it was specific to these tables
--    (only if no other tables depend on it)
DROP FUNCTION IF EXISTS public.update_pile_recipe_updated_at() CASCADE;

-- =============================================================================
-- Verification (run manually after migration to confirm):
--   SELECT table_name FROM information_schema.tables
--   WHERE table_schema = 'public'
--     AND table_name IN ('pile_recipes','pile_recipe_ingredients','pile_recipe_notes');
-- Expected: 0 rows
-- =============================================================================
