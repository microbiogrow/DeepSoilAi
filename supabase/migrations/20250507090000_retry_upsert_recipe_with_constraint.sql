-- supabase/migrations/20250507090000_retry_upsert_recipe_with_constraint.sql
-- Explicitly drop known overloaded versions of the function
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(UUID, TEXT, TEXT, JSONB); -- Old 4-argument version
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(UUID, UUID, TEXT, TEXT, JSONB); -- Any existing 5-argument version (to clear potential return type conflicts)

CREATE OR REPLACE FUNCTION public.upsert_pile_recipe_with_ingredients(
    p_user_id UUID, -- Added: The ID of the authenticated user
    p_pile_id UUID,
    p_recipe_notes TEXT,
    p_measurement_unit TEXT,
    p_ingredients JSONB
)
RETURNS TABLE(id UUID, pile_id UUID, recipe_notes TEXT, measurement_unit TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id UUID := p_user_id; -- Use the passed-in user ID
    v_recipe_id UUID;
    ingredient_row RECORD;
BEGIN
    -- 1. Verify user owns the pile specified by p_pile_id.
    IF NOT EXISTS (SELECT 1 FROM public.piles WHERE public.piles.id = p_pile_id AND public.piles.user_id = v_user_id) THEN
        RAISE EXCEPTION 'Pile not found (ID: %) or access denied for user ID: %', p_pile_id, v_user_id;
    END IF;

    -- 2. Upsert into pile_recipes table.
    INSERT INTO public.pile_recipes (pile_id, recipe_notes, measurement_unit, user_id)
    VALUES (p_pile_id, p_recipe_notes, p_measurement_unit, v_user_id)
    ON CONFLICT ON CONSTRAINT pile_recipes_pile_id_user_id_unique DO UPDATE SET
        recipe_notes = EXCLUDED.recipe_notes,
        measurement_unit = EXCLUDED.measurement_unit,
        updated_at = NOW()
    RETURNING public.pile_recipes.id INTO v_recipe_id;

    -- 3. If a recipe was successfully inserted or updated, proceed with ingredients.
    IF v_recipe_id IS NOT NULL THEN
        -- Delete existing ingredients for this recipe to handle updates correctly.
        DELETE FROM public.pile_recipe_ingredients WHERE recipe_id = v_recipe_id;

        -- Insert new ingredients from the p_ingredients JSONB array.
        -- Ensure the JSON structure matches what's expected (array of objects).
        -- The jsonb_to_recordset function expects keys like 'material_name', 'material_category', 'percentage_weight_fresh', 'percentage_volume'.
        FOR ingredient_row IN SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
            material_name TEXT,
            material_category TEXT,
            percentage_weight_fresh NUMERIC, -- Assuming NUMERIC, adjust if TEXT or other
            percentage_volume NUMERIC,     -- Assuming NUMERIC, adjust if TEXT or other
            actual_weight_kg NUMERIC,      -- Added based on likely schema
            actual_volume_liters NUMERIC   -- Added based on likely schema
            -- Add other fields from your pile_recipe_ingredients table here
            -- e.g., unit TEXT, notes TEXT
        )
        LOOP
            INSERT INTO public.pile_recipe_ingredients (
                recipe_id,
                user_id,
                material_name,
                material_category,
                percentage_weight_fresh,
                percentage_volume,
                actual_weight_kg,
                actual_volume_liters
                -- map other fields here
            )
            VALUES (
                v_recipe_id,
                v_user_id,
                ingredient_row.material_name,
                ingredient_row.material_category,
                ingredient_row.percentage_weight_fresh,
                ingredient_row.percentage_volume,
                ingredient_row.actual_weight_kg,
                ingredient_row.actual_volume_liters
                -- map other ingredient_row fields here
            );
        END LOOP;
    ELSE
        -- This case should ideally not be reached if UPSERT guarantees v_recipe_id.
        -- However, as a safeguard or if logic changes:
        RAISE EXCEPTION 'Failed to upsert recipe for pile ID: %', p_pile_id;
    END IF;

    -- 4. Return the upserted recipe details.
    -- This SELECT query will return the row that was just upserted.
    RETURN QUERY
    SELECT pr.id, pr.pile_id, pr.recipe_notes, pr.measurement_unit, pr.created_at, pr.updated_at
    FROM public.pile_recipes pr
    WHERE pr.id = v_recipe_id AND pr.user_id = v_user_id;

END;
$$; 