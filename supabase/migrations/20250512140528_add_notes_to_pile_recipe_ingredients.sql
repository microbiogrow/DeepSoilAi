-- Add notes column to pile_recipe_ingredients table
ALTER TABLE public.pile_recipe_ingredients
ADD COLUMN notes TEXT; -- TEXT allows for longer notes

COMMENT ON COLUMN public.pile_recipe_ingredients.notes IS 'Optional notes specific to this ingredient in this recipe (e.g., preparation, source).'; 