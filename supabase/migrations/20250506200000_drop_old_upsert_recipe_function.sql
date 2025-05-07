-- Drop the older version of upsert_pile_recipe_with_ingredients 
-- that takes only 4 arguments.
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(
    p_pile_id uuid,
    p_measurement_unit text,
    p_recipe_notes text,
    p_ingredients jsonb
); 