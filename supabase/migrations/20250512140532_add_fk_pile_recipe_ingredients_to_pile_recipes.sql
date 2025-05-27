ALTER TABLE public.pile_recipe_ingredients
ADD CONSTRAINT fk_pri_recipe_id -- Or a more descriptive name
FOREIGN KEY (recipe_id) REFERENCES public.pile_recipes(id)
ON UPDATE CASCADE ON DELETE CASCADE; -- Review ON DELETE: CASCADE is common here (if pile_recipe is gone, its ingredients are too) 