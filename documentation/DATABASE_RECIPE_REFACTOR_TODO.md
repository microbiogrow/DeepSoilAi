# TODO: Refactor Recipe System for Reusability

This document outlines the plan to refactor the recipe-related tables to support reusable recipe templates and track their specific applications to compost piles.

## Current Problematic Migrations to Revisit After Refactor:
- `20250512140531_add_fk_pile_recipes_to_recipes.sql` (Incorrect FK target)
- `20250512140532_add_fk_pile_recipe_ingredients_to_pile_recipes.sql` (Depends on correct `pile_recipes` structure)

## Proposed 3-Table Model:

1.  **`public.recipe_templates` (NEW TABLE - Master/Conceptual Recipes)**
    *   Purpose: Stores unique, reusable recipe definitions/fingerprints.
    *   Key Columns:
        *   `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` (Identifier for the template)
        *   `user_assigned_name TEXT` (User-friendly name for the template)
        *   `fingerprint TEXT UNIQUE` (Application-generated unique signature based on ingredients/proportions for matching)
        *   `description TEXT`
        *   `created_by_user_id UUID REFERENCES auth.users(id)` (Optional: user who first "identified" this template)
        *   `created_at TIMESTAMPTZ`
        *   `updated_at TIMESTAMPTZ`

2.  **`public.pile_recipe_instances` (Refactor of current `public.pile_recipes`)**
    *   Purpose: Represents a specific recipe as applied to a specific pile. Links a pile to a recipe template.
    *   Key Columns:
        *   `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` (Unique ID for this specific *instance* of a recipe on a pile)
        *   `pile_id UUID NOT NULL REFERENCES public.piles(id)`
        *   `recipe_template_id UUID NULL REFERENCES public.recipe_templates(id)` (Links to the master template; NULL if not yet matched/defined)
        *   `instance_name TEXT` (Optional: user's name for this specific application on this pile)
        *   `date_applied TIMESTAMPTZ`
        *   `notes TEXT` (Notes specific to this application)
        *   ... (any other columns currently in `public.pile_recipes` that describe the *instance* of use)

3.  **`public.recipe_ingredient_details` (Refactor of current `public.pile_recipe_ingredients`)**
    *   Purpose: Lists ingredients for a specific `pile_recipe_instance`.
    *   Key Columns:
        *   `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
        *   `pile_recipe_instance_id UUID NOT NULL REFERENCES public.pile_recipe_instances(id) ON DELETE CASCADE`
        *   `ingredient_name TEXT NOT NULL`
        *   `quantity NUMERIC`
        *   `unit TEXT`
        *   `notes TEXT`
        *   ... (any other columns currently in `public.pile_recipe_ingredients`)

## Workflow Summary:
1.  User adds ingredients to a pile => New `pile_recipe_instances` row created (with `recipe_template_id = NULL`), and `recipe_ingredient_details` rows are linked.
2.  User "completes recipe" => Application generates a `fingerprint`.
3.  System checks `recipe_templates` for the `fingerprint`.
    *   **Match:** `pile_recipe_instances.recipe_template_id` is updated with the ID of the matched template. User is informed.
    *   **No Match:** User can opt to save this as a new template.
        *   If yes: New row in `recipe_templates` is created. `pile_recipe_instances.recipe_template_id` is updated.
        *   If no: `pile_recipe_instances.recipe_template_id` remains `NULL`.

## Migration Steps Needed for Refactor:

1.  **Get Current Schemas:** Document the exact current `CREATE TABLE` statements for existing `public.pile_recipes` and `public.pile_recipe_ingredients`.
2.  **Create `public.recipe_templates` Table:** New migration file.
3.  **Alter `public.pile_recipes`:**
    *   New migration file.
    *   Rename to `public.pile_recipe_instances` (optional, but good for clarity).
    *   If it has a `pile_id` column that directly links it to one pile, this is good (it's an instance).
    *   The existing `recipe_id` column in `pile_recipes` needs to be:
        *   Renamed to `recipe_template_id`.
        *   Type changed to `UUID` (if not already).
        *   Made `NULLABLE`.
        *   An FK constraint added to `public.recipe_templates(id)`.
    *   Remove any incorrect FK constraints currently on it (like the one to `public.recipes`).
4.  **Alter `public.pile_recipe_ingredients`:**
    *   New migration file.
    *   Rename to `public.recipe_ingredient_details` (optional).
    *   Ensure its FK column (e.g., `recipe_id` or ideally `pile_recipe_instance_id`) correctly points to the primary key of the (renamed) `public.pile_recipe_instances` table.
5.  **Data Migration (if necessary):** If there's existing data, plan how to migrate it to the new structure.
6.  **Re-evaluate/Re-implement `...40531...` and `...40532...`:** The logic from these files for adding FKs will likely be incorporated into the `ALTER` steps above or new, corrected FK migrations. 