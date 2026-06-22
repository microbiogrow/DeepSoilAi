-- Migration: Add recipe template support to pile cookbook
-- Date: 2026-06-21
-- Purpose: Add is_template flag to cookbook_recipes and seed 4 starter
--          template recipes that new users can build from immediately.
--
-- Changes:
--   1. ALTER TABLE cookbook_recipes ADD COLUMN is_template (default false)
--   2. ALTER COLUMN user_id DROP NOT NULL (templates have no owner)
--   3. RLS policy to let all authenticated users SELECT template rows
--   4. INSERT 4 curated template recipes with ingredients
--   5. ALTER COLUMN cookbook_recipe_ingredients.user_id DROP NOT NULL
--   6. CREATE OR REPLACE build_pile_from_recipe RPC (allows templates)
--   7. CREATE OR REPLACE copy_recipe RPC (allows copying templates)

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Add is_template column
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.cookbook_recipes
  ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.cookbook_recipes.is_template
  IS 'System-curated starter template. Templates are visible to all users in the cookbook.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. RLS: allow all authenticated users to SELECT template rows
-- ─────────────────────────────────────────────────────────────────────────────

-- Existing RLS policy on cookbook_recipes (from migration 20260422130000)
-- restricts SELECT to rows WHERE user_id = auth.uid().  Templates have no
-- user_id, so we add a permissive policy to let anyone read them.
DROP POLICY IF EXISTS "Users can view template recipes" ON public.cookbook_recipes;
CREATE POLICY "Users can view template recipes" ON public.cookbook_recipes
  FOR SELECT
  TO authenticated
  USING (is_template = true);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Seed template recipes
-- ─────────────────────────────────────────────────────────────────────────────

-- Template owner: use the special UUID constant.  The auth.users FK constraint
-- means we cannot use NULL, so we use the well-known "00000000-…" sentinel.
-- (The templeos user won't exist; alter the column to make user_id nullable
--  for templates only, or make the seed belong to the supabase_admin.)

-- Make user_id nullable for template rows only.  We'll use NULL for templates.
-- The FK was NOT NULL, so we relax it.  Existing user recipes still require
-- user_id (enforced by application logic / backend routes).

-- ⚠️ Destructive-ish: ALTER COLUMN to drop NOT NULL.  Verified no backend code
-- relies on user_id being NOT NULL at DB level (backend routes always populate
-- user_id from req.user.id on create).

ALTER TABLE public.cookbook_recipes
  ALTER COLUMN user_id DROP NOT NULL;

-- Re-add the FK constraint comment so it's clear NULL is for templates only.
COMMENT ON COLUMN public.cookbook_recipes.user_id
  IS 'Owner of the recipe. NULL for system template recipes (is_template = true).';

-- Also drop NOT NULL on cookbook_recipe_ingredients.user_id since template
-- ingredients have no owner.  Must happen BEFORE the seed INSERTs below.
ALTER TABLE public.cookbook_recipe_ingredients
  ALTER COLUMN user_id DROP NOT NULL;

COMMENT ON COLUMN public.cookbook_recipe_ingredients.user_id
  IS 'Owner of the ingredient row. NULL for system template recipe ingredients.';

-- Seed 4 curated template recipes.

INSERT INTO public.cookbook_recipes (
  id, user_id, recipe_name, recipe_code, description,
  measurement_unit, target_cn_ratio, season_tag, is_template
)
VALUES
  -- Template 1: Classic Hot Compost
  (
    '00000000-0000-0000-0000-000000000001',
    NULL,
    'Classic Hot Compost',
    'TPL-HOT-01',
    'A balanced starter recipe for fast, hot composting. Good C:N ratio for rapid decomposition. Works well for kitchen scraps and yard waste.',
    'lbs',
    30,
    '{spring,summer,fall}',
    true
  ),
  -- Template 2: High-Nitrogen Boost
  (
    '00000000-0000-0000-0000-000000000002',
    NULL,
    'High-Nitrogen Boost',
    'TPL-NIT-02',
    'Nitrogen-heavy recipe for kick-starting a cold pile or processing large amounts of fresh greens and food scraps.',
    'lbs',
    20,
    '{spring,summer}',
    true
  ),
  -- Template 3: Leaf Mold Base
  (
    '00000000-0000-0000-0000-000000000003',
    NULL,
    'Leaf Mold Base',
    'TPL-LEAF-03',
    'Carbon-rich recipe built around fall leaves. Slow, cool composting that produces excellent leaf mold for soil conditioning.',
    'lbs',
    50,
    '{fall,winter}',
    true
  ),
  -- Template 4: Woody Carbon Mix
  (
    '00000000-0000-0000-0000-000000000004',
    NULL,
    'Woody Carbon Mix',
    'TPL-WOOD-04',
    'Heavy on woody materials (wood chips, sawdust, straw). Best for long-term piles that will be turned infrequently.',
    'lbs',
    60,
    '{spring,summer,fall,winter}',
    true
  );

-- Seed ingredients for each template recipe.

-- Template 1: Classic Hot Compost  (target C:N ≈ 30)
INSERT INTO public.cookbook_recipe_ingredients (
  recipe_id, user_id, material_name, material_category, amount, unit
)
VALUES
  ('00000000-0000-0000-0000-000000000001', NULL, 'Kitchen Scraps',   'Greens',      30, 'lbs'),
  ('00000000-0000-0000-0000-000000000001', NULL, 'Fresh Grass Clippings', 'Greens', 20, 'lbs'),
  ('00000000-0000-0000-0000-000000000001', NULL, 'Coffee Grounds',  'Hi-Nitrogen', 5,  'lbs'),
  ('00000000-0000-0000-0000-000000000001', NULL, 'Dry Leaves',      'Woody',       30, 'lbs'),
  ('00000000-0000-0000-0000-000000000001', NULL, 'Straw',           'Woody',       15, 'lbs');

-- Template 2: High-Nitrogen Boost  (target C:N ≈ 20)
INSERT INTO public.cookbook_recipe_ingredients (
  recipe_id, user_id, material_name, material_category, amount, unit
)
VALUES
  ('00000000-0000-0000-0000-000000000002', NULL, 'Fresh Grass Clippings', 'Greens',      35, 'lbs'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Vegetable Scraps',      'Greens',      25, 'lbs'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Coffee Grounds',        'Hi-Nitrogen', 10, 'lbs'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Alfalfa Meal',          'Hi-Nitrogen', 5,  'lbs'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Straw',                 'Woody',       15, 'lbs'),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Sawdust (untreated)',   'Woody',       10, 'lbs');

-- Template 3: Leaf Mold Base  (target C:N ≈ 50)
INSERT INTO public.cookbook_recipe_ingredients (
  recipe_id, user_id, material_name, material_category, amount, unit
)
VALUES
  ('00000000-0000-0000-0000-000000000003', NULL, 'Dry Leaves (shredded)', 'Woody',  50, 'lbs'),
  ('00000000-0000-0000-0000-000000000003', NULL, 'Straw',                 'Woody',  20, 'lbs'),
  ('00000000-0000-0000-0000-000000000003', NULL, 'Cardboard (shredded)',  'Woody',  15, 'lbs'),
  ('00000000-0000-0000-0000-000000000003', NULL, 'Fresh Grass Clippings', 'Greens', 10, 'lbs'),
  ('00000000-0000-0000-0000-000000000003', NULL, 'Kitchen Scraps',        'Greens', 5,  'lbs');

-- Template 4: Woody Carbon Mix  (target C:N ≈ 60)
INSERT INTO public.cookbook_recipe_ingredients (
  recipe_id, user_id, material_name, material_category, amount, unit
)
VALUES
  ('00000000-0000-0000-0000-000000000004', NULL, 'Wood Chips',           'Woody',      40, 'lbs'),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Sawdust (untreated)',   'Woody',      20, 'lbs'),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Straw',                 'Woody',      15, 'lbs'),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Dry Leaves',            'Woody',      15, 'lbs'),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Fresh Grass Clippings', 'Greens',     5,  'lbs'),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Coffee Grounds',        'Hi-Nitrogen', 5, 'lbs');

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Update build_pile_from_recipe RPC to allow templates (user_id NULL)
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.build_pile_from_recipe(
  p_user_id    UUID,
  p_recipe_id  UUID,
  p_pile_id    UUID
)
RETURNS public.pile_builds
LANGUAGE plpgsql
AS $$
DECLARE
  v_recipe public.cookbook_recipes%ROWTYPE;
  v_build  public.pile_builds%ROWTYPE;
BEGIN
  IF p_user_id IS NULL OR p_recipe_id IS NULL OR p_pile_id IS NULL THEN
    RAISE EXCEPTION 'build_pile_from_recipe: user_id, recipe_id, and pile_id are required';
  END IF;

  -- Ownership: user owns the recipe OR it's a template (user_id IS NULL).
  SELECT * INTO v_recipe
  FROM public.cookbook_recipes
  WHERE id = p_recipe_id AND (user_id = p_user_id OR is_template = true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'build_pile_from_recipe: recipe % not found or not owned by user', p_recipe_id
      USING ERRCODE = '42501';
  END IF;

  -- Ownership: user owns the pile.
  IF NOT EXISTS (SELECT 1 FROM public.piles WHERE id = p_pile_id AND user_id = p_user_id) THEN
    RAISE EXCEPTION 'build_pile_from_recipe: pile % not found or not owned by user', p_pile_id
      USING ERRCODE = '42501';
  END IF;

  -- Upsert the build row for this pile.
  INSERT INTO public.pile_builds (
    pile_id, user_id, cookbook_recipe_id, build_name, measurement_unit
  ) VALUES (
    p_pile_id, p_user_id, v_recipe.id, v_recipe.recipe_name, v_recipe.measurement_unit
  )
  ON CONFLICT ON CONSTRAINT pile_builds_pile_id_unique DO UPDATE SET
    cookbook_recipe_id = EXCLUDED.cookbook_recipe_id,
    build_name         = EXCLUDED.build_name,
    measurement_unit   = EXCLUDED.measurement_unit,
    updated_at         = now()
  RETURNING * INTO v_build;

  -- Replace ingredients with the recipe's canonical set.
  DELETE FROM public.pile_build_ingredients WHERE build_id = v_build.id;

  INSERT INTO public.pile_build_ingredients (
    build_id, user_id, material_name, material_category, amount, unit, notes
  )
  SELECT v_build.id, p_user_id, material_name, material_category, amount, unit, notes
  FROM public.cookbook_recipe_ingredients
  WHERE recipe_id = v_recipe.id;

  -- Nudge the pile out of 'New' since ingredients are loaded.
  UPDATE public.piles
  SET current_stage = 'Prep'::public.pile_stage
  WHERE id = p_pile_id AND current_stage = 'New'::public.pile_stage;

  RETURN v_build;
END;
$$;

COMMENT ON FUNCTION public.build_pile_from_recipe(UUID, UUID, UUID)
IS 'Applies a cookbook recipe (including templates with NULL user_id) to a pile by upserting its pile_builds row and copying the ingredient list.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Update copy_recipe RPC to allow copying templates
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.copy_recipe(
  p_user_id          UUID,
  p_source_recipe_id UUID,
  p_new_name         TEXT,
  p_description      TEXT DEFAULT NULL
)
RETURNS public.cookbook_recipes
LANGUAGE plpgsql
AS $$
DECLARE
  v_source public.cookbook_recipes%ROWTYPE;
  v_new    public.cookbook_recipes%ROWTYPE;
BEGIN
  IF p_user_id IS NULL OR p_source_recipe_id IS NULL OR p_new_name IS NULL OR btrim(p_new_name) = '' THEN
    RAISE EXCEPTION 'copy_recipe: user_id, source_recipe_id, and new_name are required';
  END IF;

  SELECT * INTO v_source
  FROM public.cookbook_recipes
  WHERE id = p_source_recipe_id AND (user_id = p_user_id OR is_template = true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'copy_recipe: recipe % not found or not owned by user', p_source_recipe_id
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.cookbook_recipes (
    user_id, recipe_name, description, target_cn_ratio, measurement_unit,
    season_tag, parent_recipe_id, fingerprint
  ) VALUES (
    p_user_id, btrim(p_new_name),
    COALESCE(p_description, v_source.description),
    v_source.target_cn_ratio, v_source.measurement_unit,
    v_source.season_tag, v_source.id, v_source.fingerprint
  )
  RETURNING * INTO v_new;

  INSERT INTO public.cookbook_recipe_ingredients (
    recipe_id, user_id, material_name, material_category, amount, unit, notes
  )
  SELECT v_new.id, p_user_id, material_name, material_category, amount, unit, notes
  FROM public.cookbook_recipe_ingredients
  WHERE recipe_id = v_source.id;

  RETURN v_new;
END;
$$;

COMMENT ON FUNCTION public.copy_recipe(UUID, UUID, TEXT, TEXT)
IS 'Forks a cookbook_recipes row (including templates) and all its ingredients into a new recipe with parent_recipe_id set to the source.';

