-- Add recipe_name column to pile_recipes table

ALTER TABLE public.pile_recipes
ADD COLUMN recipe_name TEXT NULL;

-- Optional: Add a comment to describe the new column
COMMENT ON COLUMN public.pile_recipes.recipe_name IS 'The descriptive name for this compost pile recipe.'; 