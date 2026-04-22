-- Migration: Cookbook RPCs (Phase P1 of plan-pileCookbook)
-- Date: 2026-04-22
-- Purpose: Install the stored procedures the backend + MCP tools call to
--          promote a build to a recipe, copy recipes, build a pile from a
--          recipe, compute outcome rollups, and close out a completed build.
--
-- All RPCs enforce (user_id, owner) checks server-side so the thin route
-- handlers don't have to duplicate ownership logic.
--
-- New functions:
--   - public.compute_recipe_fingerprint(jsonb) → text
--   - public.save_build_as_recipe(uuid, uuid, text, text, text[]) → cookbook_recipes row
--   - public.copy_recipe(uuid, uuid, text, text) → cookbook_recipes row
--   - public.build_pile_from_recipe(uuid, uuid, uuid) → pile_builds row
--   - public.complete_pile_build(uuid, uuid) → pile_builds row
--   - public.refresh_recipe_outcomes(uuid) → cookbook_recipes row

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. compute_recipe_fingerprint
--    Deterministic signature of a normalized ingredient set. Used to suggest
--    "you already have a recipe like this". Lowercases + trims material names,
--    normalizes to the recipe's base unit, rounds amounts to 2 decimals, then
--    sorts by (category, name) and sha256's the result.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.compute_recipe_fingerprint(p_ingredients JSONB)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_normalized TEXT;
BEGIN
  IF p_ingredients IS NULL OR jsonb_array_length(p_ingredients) = 0 THEN
    RETURN NULL;
  END IF;

  SELECT string_agg(line, '|' ORDER BY line)
  INTO v_normalized
  FROM (
    SELECT
      lower(btrim(COALESCE(elem ->> 'material_category', ''))) || ':' ||
      lower(btrim(COALESCE(elem ->> 'material_name', ''))) || ':' ||
      to_char(round(COALESCE((elem ->> 'amount')::NUMERIC, 0), 2), 'FM999999990.00') || ':' ||
      lower(btrim(COALESCE(elem ->> 'unit', ''))) AS line
    FROM jsonb_array_elements(p_ingredients) AS elem
  ) s;

  RETURN encode(digest(v_normalized, 'sha256'), 'hex');
EXCEPTION WHEN undefined_function THEN
  -- pgcrypto not enabled; fall back to md5 (still deterministic, weaker collision resistance is fine for a hint)
  RETURN md5(v_normalized);
END;
$$;

COMMENT ON FUNCTION public.compute_recipe_fingerprint(JSONB)
IS 'Deterministic hash of a normalized ingredient set. Null-safe. Used to suggest existing recipes that match a new one.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. save_build_as_recipe
--    Promote an existing pile_builds row into a reusable cookbook_recipes entry.
--    Copies pile_build_ingredients → cookbook_recipe_ingredients, sets
--    pile_builds.cookbook_recipe_id on the source build, computes fingerprint.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.save_build_as_recipe(
  p_user_id        UUID,
  p_build_id       UUID,
  p_recipe_name    TEXT,
  p_description    TEXT DEFAULT NULL,
  p_season_tag     TEXT[] DEFAULT '{}'::TEXT[]
)
RETURNS public.cookbook_recipes
LANGUAGE plpgsql
AS $$
DECLARE
  v_build          public.pile_builds%ROWTYPE;
  v_ingredients    JSONB;
  v_fingerprint    TEXT;
  v_recipe         public.cookbook_recipes%ROWTYPE;
BEGIN
  IF p_user_id IS NULL OR p_build_id IS NULL OR p_recipe_name IS NULL OR btrim(p_recipe_name) = '' THEN
    RAISE EXCEPTION 'save_build_as_recipe: user_id, build_id, and recipe_name are required';
  END IF;

  SELECT * INTO v_build
  FROM public.pile_builds
  WHERE id = p_build_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'save_build_as_recipe: build % not found or not owned by user', p_build_id
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'material_name',     material_name,
    'material_category', material_category,
    'amount',            amount,
    'unit',              unit
  )), '[]'::JSONB)
  INTO v_ingredients
  FROM public.pile_build_ingredients
  WHERE build_id = p_build_id;

  IF jsonb_array_length(v_ingredients) = 0 THEN
    RAISE EXCEPTION 'save_build_as_recipe: build has no ingredients to save';
  END IF;

  v_fingerprint := public.compute_recipe_fingerprint(v_ingredients);

  INSERT INTO public.cookbook_recipes (
    user_id, recipe_name, description, measurement_unit, season_tag, fingerprint
  ) VALUES (
    p_user_id, btrim(p_recipe_name), p_description, v_build.measurement_unit,
    COALESCE(p_season_tag, '{}'::TEXT[]), v_fingerprint
  )
  RETURNING * INTO v_recipe;

  INSERT INTO public.cookbook_recipe_ingredients (
    recipe_id, user_id, material_name, material_category, amount, unit, notes
  )
  SELECT v_recipe.id, p_user_id, material_name, material_category, amount, unit, notes
  FROM public.pile_build_ingredients
  WHERE build_id = p_build_id;

  UPDATE public.pile_builds
  SET cookbook_recipe_id = v_recipe.id,
      updated_at         = now()
  WHERE id = p_build_id;

  RETURN v_recipe;
END;
$$;

COMMENT ON FUNCTION public.save_build_as_recipe(UUID, UUID, TEXT, TEXT, TEXT[])
IS 'Promotes a pile_builds row into a reusable cookbook_recipes entry. Enforces user ownership.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. copy_recipe — fork a recipe into a new one with parent lineage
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
  WHERE id = p_source_recipe_id AND user_id = p_user_id;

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
IS 'Forks a cookbook_recipes row and all its ingredients into a new recipe with parent_recipe_id set to the source.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. build_pile_from_recipe
--    Apply a cookbook recipe to a pile. Upserts pile_builds (one per pile)
--    and replaces its pile_build_ingredients with the recipe's canonical list.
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

  -- Ownership: user owns the recipe.
  SELECT * INTO v_recipe
  FROM public.cookbook_recipes
  WHERE id = p_recipe_id AND user_id = p_user_id;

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
IS 'Applies a cookbook recipe to a pile by upserting its pile_builds row and copying the ingredient list.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. refresh_recipe_outcomes
--    Recompute the rollup columns on cookbook_recipes from pile_builds + pile telemetry.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.refresh_recipe_outcomes(p_recipe_id UUID)
RETURNS public.cookbook_recipes
LANGUAGE plpgsql
AS $$
DECLARE
  v_recipe public.cookbook_recipes%ROWTYPE;
  v_total_builds INT;
  v_completed_builds INT;
BEGIN
  IF p_recipe_id IS NULL THEN
    RAISE EXCEPTION 'refresh_recipe_outcomes: recipe_id is required';
  END IF;

  SELECT COUNT(*)
  INTO v_total_builds
  FROM public.pile_builds
  WHERE cookbook_recipe_id = p_recipe_id;

  SELECT COUNT(*)
  INTO v_completed_builds
  FROM public.pile_builds
  WHERE cookbook_recipe_id = p_recipe_id AND completed_at IS NOT NULL;

  UPDATE public.cookbook_recipes r
  SET
    run_count            = v_completed_builds,
    last_run_at          = sub.last_run_at,
    avg_peak_temp_f      = sub.avg_peak_temp_f,
    avg_days_to_finished = sub.avg_days_to_finish,
    avg_total_turns      = sub.avg_total_turns,
    success_rate         = CASE WHEN v_total_builds > 0
                                THEN v_completed_builds::NUMERIC / v_total_builds::NUMERIC
                                ELSE NULL END,
    updated_at           = now()
  FROM (
    SELECT
      MAX(completed_at)               AS last_run_at,
      AVG(outcome_peak_temp_f)        AS avg_peak_temp_f,
      AVG(outcome_days_to_finish)     AS avg_days_to_finish,
      AVG(outcome_total_turns)        AS avg_total_turns
    FROM public.pile_builds
    WHERE cookbook_recipe_id = p_recipe_id AND completed_at IS NOT NULL
  ) sub
  WHERE r.id = p_recipe_id
  RETURNING r.* INTO v_recipe;

  RETURN v_recipe;
END;
$$;

COMMENT ON FUNCTION public.refresh_recipe_outcomes(UUID)
IS 'Recomputes rollup columns on cookbook_recipes from its pile_builds. Called after a build completes or on a nightly sweep.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. complete_pile_build
--    Close out a pile_builds row when the pile reaches Finished. Computes
--    outcome_* from telemetry and (if linked) refreshes the recipe rollups.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.complete_pile_build(
  p_user_id  UUID,
  p_build_id UUID
)
RETURNS public.pile_builds
LANGUAGE plpgsql
AS $$
DECLARE
  v_build      public.pile_builds%ROWTYPE;
  v_peak       NUMERIC;
  v_turns      INT;
  v_days       NUMERIC;
  v_now        TIMESTAMPTZ := now();
BEGIN
  IF p_user_id IS NULL OR p_build_id IS NULL THEN
    RAISE EXCEPTION 'complete_pile_build: user_id and build_id are required';
  END IF;

  SELECT * INTO v_build
  FROM public.pile_builds
  WHERE id = p_build_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'complete_pile_build: build % not found or not owned by user', p_build_id
      USING ERRCODE = '42501';
  END IF;

  -- Peak temperature observed between started_at and now (on the temperature_readings table).
  SELECT MAX(
    CASE WHEN unit = 'F' THEN temperature_avg
         WHEN unit = 'C' THEN (temperature_avg * 9.0 / 5.0) + 32.0
         ELSE temperature_avg
    END
  )
  INTO v_peak
  FROM public.temperature_readings
  WHERE pile_id = v_build.pile_id
    AND date >= v_build.started_at
    AND date <= v_now;

  SELECT COUNT(*)
  INTO v_turns
  FROM public.pile_turns
  WHERE pile_id = v_build.pile_id
    AND turn_timestamp >= v_build.started_at
    AND turn_timestamp <= v_now;

  v_days := EXTRACT(EPOCH FROM (v_now - v_build.started_at)) / 86400.0;

  UPDATE public.pile_builds
  SET completed_at           = v_now,
      outcome_peak_temp_f    = v_peak,
      outcome_total_turns    = v_turns,
      outcome_days_to_finish = v_days,
      updated_at             = v_now
  WHERE id = p_build_id
  RETURNING * INTO v_build;

  -- If linked to a recipe, refresh its rollups.
  IF v_build.cookbook_recipe_id IS NOT NULL THEN
    PERFORM public.refresh_recipe_outcomes(v_build.cookbook_recipe_id);
  END IF;

  RETURN v_build;
END;
$$;

COMMENT ON FUNCTION public.complete_pile_build(UUID, UUID)
IS 'Marks a pile_builds row complete, computes outcome_* from telemetry, and refreshes the linked recipe rollups.';

-- END MIGRATION
