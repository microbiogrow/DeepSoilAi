-- YYYYMMDDHHMMSS_add_unique_constraint_to_pile_recipes.sql
-- Adds a unique constraint to ensure only one recipe exists per pile per user.

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipes_pile_id_user_id_unique' AND conrelid = 'public.pile_recipes'::regclass
    ) THEN
        ALTER TABLE public.pile_recipes
        ADD CONSTRAINT pile_recipes_pile_id_user_id_unique UNIQUE (pile_id, user_id);
    END IF;
END$$;

-- Optional: Add a comment to the constraint for clarity in database documentation
COMMENT ON CONSTRAINT pile_recipes_pile_id_user_id_unique ON public.pile_recipes IS 'Ensures that each combination of pile_id and user_id is unique, allowing only one recipe per pile for each user.'; 