-- Add unit column to pile_recipe_ingredients table
ALTER TABLE public.pile_recipe_ingredients
ADD COLUMN unit TEXT; -- Or VARCHAR(50) or whatever is appropriate

COMMENT ON COLUMN public.pile_recipe_ingredients.unit IS 'Unit for the ingredient amount (e.g., kg, lbs, bags, buckets).'; 