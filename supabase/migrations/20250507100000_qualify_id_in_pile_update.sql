-- supabase/migrations/20250507100000_qualify_id_in_pile_update.sql
-- Drops potentially conflicting old versions
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(UUID, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(UUID, UUID, TEXT, TEXT, JSONB);

-- Creates the function, ensuring id is qualified in pile update
CREATE OR REPLACE FUNCTION public.upsert_pile_recipe_with_ingredients(
    p_user_id UUID,
    p_pile_id UUID,
    p_recipe_notes TEXT,
    p_measurement_unit TEXT,
    p_ingredients JSONB
)
RETURNS TABLE(id UUID, pile_id UUID, recipe_notes TEXT, measurement_unit TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_id UUID := p_user_id;
    v_recipe_id UUID;
    ingredient_row RECORD;
BEGIN
    -- 1. Verify user owns the pile.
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

    -- << NEW LOGIC >>
    -- 2b. Conditionally update the pile stage to 'Prep' if it was 'New'.
    -- Assumes the ENUM type is 'public.pile_stage'. Adjust cast if needed.
    UPDATE public.piles
    SET current_stage = 'Prep'::public.pile_stage
    WHERE public.piles.id = p_pile_id AND current_stage = 'New'::public.pile_stage; -- Qualified public.piles.id
    -- << END NEW LOGIC >>

    -- 3. If a recipe was successfully inserted or updated, proceed with ingredients.
    IF v_recipe_id IS NOT NULL THEN
        DELETE FROM public.pile_recipe_ingredients WHERE recipe_id = v_recipe_id;

        FOR ingredient_row IN SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
            material_name TEXT,
            material_category public.pile_material_category,
            amount NUMERIC
        )
        LOOP
            INSERT INTO public.pile_recipe_ingredients (
                recipe_id,
                user_id,
                material_name,
                material_category,
                amount
            )
            VALUES (
                v_recipe_id,
                v_user_id,
                ingredient_row.material_name,
                ingredient_row.material_category,
                ingredient_row.amount
            );
        END LOOP;
    ELSE
        RAISE EXCEPTION 'Failed to upsert recipe for pile ID: %', p_pile_id;
    END IF;

    -- 4. Return the upserted recipe details.
    RETURN QUERY
    SELECT pr.id, pr.pile_id, pr.recipe_notes, pr.measurement_unit, pr.created_at, pr.updated_at
    FROM public.pile_recipes pr
    WHERE pr.id = v_recipe_id AND pr.user_id = v_user_id;

END;
$$; 