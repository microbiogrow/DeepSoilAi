-- File: supabase/migrations/20250506220000_debug_upsert_recipe_function.sql

-- This migration updates the upsert_pile_recipe_with_ingredients function
-- to correctly handle snake_case field names (material_name, material_category) 
-- in the p_ingredients JSONB array parameter, AND INCLUDES DEBUG LOGGING.
-- It assumes the composite type public.rpc_recipe_result_row exists and matches the function's return structure.

-- Make sure this type definition is uncommented and placed BEFORE the function definition.
-- Also, ensure the columns and types here EXACTLY match the final SELECT statement of the function.
DROP TYPE IF EXISTS public.rpc_recipe_result_row CASCADE; 
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'rpc_recipe_result_row' AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
        CREATE TYPE public.rpc_recipe_result_row AS (
            recipe_id uuid,
            pile_id uuid,
            user_id uuid,
            measurement_unit text,
            recipe_notes text,
            target_cn_ratio numeric, -- Verify this column exists in pile_recipes or remove
            created_at timestamptz,
            updated_at timestamptz,
            ingredient_id uuid,
            ing_material_name text,
            ing_material_category public.pile_material_category, -- Adjust if your ENUM type name is different
            ing_amount numeric,
            ing_created_at timestamptz,
            ing_updated_at timestamptz
        );
    END IF;
END$$;

-- Function to upsert pile recipe and its ingredients
-- Ensures that ingredient keys in p_ingredients JSON are snake_case (material_name, material_category)
CREATE OR REPLACE FUNCTION public.upsert_pile_recipe_with_ingredients(
    p_pile_id uuid,
    p_measurement_unit text,
    p_recipe_notes text,
    p_ingredients jsonb,
    p_target_cn_ratio numeric DEFAULT NULL -- Optional: verify if this column exists in your pile_recipes table
)
RETURNS SETOF public.rpc_recipe_result_row -- Returns a set of rows matching the defined TYPE
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id UUID := auth.uid(); -- Get the ID of the user calling the function
    v_recipe_id UUID;
    ingredient_row RECORD; 
BEGIN
    -- DEBUGGING LINES --
    RAISE NOTICE 'DEBUG Inside RPC: auth.uid() is: %', auth.uid();
    RAISE NOTICE 'DEBUG Inside RPC: v_user_id is: %', v_user_id;
    -- END DEBUGGING LINES --

    -- 1. Verify user owns the pile.
    IF NOT EXISTS (
        SELECT 1 FROM public.piles
        WHERE id = p_pile_id AND user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Pile not found (ID: %) or access denied.', p_pile_id;
    END IF;

    -- 2. UPSERT Recipe Header for the given pile_id.
    -- user_id for pile_recipes is set using v_user_id (auth.uid()).
    INSERT INTO public.pile_recipes (pile_id, user_id, measurement_unit, recipe_notes, target_cn_ratio, updated_at, created_at)
    VALUES (p_pile_id, v_user_id, p_measurement_unit, p_recipe_notes, p_target_cn_ratio, NOW(), NOW())
    ON CONFLICT (pile_id) -- IMPORTANT: If user_id is part of the unique key, change to ON CONFLICT (pile_id, user_id)
    DO UPDATE SET
        measurement_unit = EXCLUDED.measurement_unit,
        recipe_notes     = EXCLUDED.recipe_notes,
        target_cn_ratio  = EXCLUDED.target_cn_ratio, -- remove if column doesn't exist
        updated_at       = NOW()
    RETURNING id INTO v_recipe_id;

    -- 3. Delete existing ingredients for this recipe to prevent duplicates.
    DELETE FROM public.pile_recipe_ingredients WHERE recipe_id = v_recipe_id;

    -- 4. Insert new ingredients from the JSONB array.
    -- Expects snake_case keys in p_ingredients: material_name, material_category, amount.
    FOR ingredient_row IN
        SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
            material_name TEXT,
            material_category public.pile_material_category, 
            amount NUMERIC
        )
    LOOP
        INSERT INTO public.pile_recipe_ingredients (recipe_id, user_id, material_name, material_category, amount, created_at, updated_at)
        VALUES (v_recipe_id, v_user_id, ingredient_row.material_name, ingredient_row.material_category, ingredient_row.amount, NOW(), NOW());
    END LOOP;

    -- 5. Return the newly created/updated recipe and its ingredients.
    RETURN QUERY
    SELECT
        pr.id                 AS recipe_id,
        pr.pile_id            AS pile_id,
        pr.user_id            AS user_id,
        pr.measurement_unit   AS measurement_unit,
        pr.recipe_notes       AS recipe_notes,
        pr.target_cn_ratio    AS target_cn_ratio,     -- remove if column doesn't exist
        pr.created_at         AS created_at,
        pr.updated_at         AS updated_at,
        pri.id                AS ingredient_id,
        pri.material_name     AS ing_material_name,
        pri.material_category AS ing_material_category,
        pri.amount            AS ing_amount,
        pri.created_at        AS ing_created_at,
        pri.updated_at        AS ing_updated_at
    FROM public.pile_recipes pr
    LEFT JOIN public.pile_recipe_ingredients pri ON pr.id = pri.recipe_id
    WHERE pr.id = v_recipe_id;

END;
$$; 