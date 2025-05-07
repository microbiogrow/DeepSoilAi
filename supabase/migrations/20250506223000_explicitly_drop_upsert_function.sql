-- File: supabase/migrations/20250506223000_explicitly_drop_upsert_function.sql

-- Step 1: Explicitly drop the potentially problematic function.
-- This targets the 5-argument version we believe is currently active.
DROP FUNCTION IF EXISTS public.upsert_pile_recipe_with_ingredients(
    p_pile_id uuid,
    p_measurement_unit text,
    p_recipe_notes text,
    p_ingredients jsonb,
    p_target_cn_ratio numeric
);

-- Step 2: Drop the type it returns and depends on. 
-- This is important because a function cannot exist without its return type.
-- CASCADE will also drop any functions that depend on this type.
DROP TYPE IF EXISTS public.rpc_recipe_result_row CASCADE; 