-- Migration: Change plantings.plant_set_id foreign key to ON DELETE SET NULL
-- Why: So deleting a plant set will set plantings.plant_set_id to NULL instead of deleting the planting
-- How: Drops the old constraint IF IT EXISTS and adds a new one with ON DELETE SET NULL
-- Timestamp: 20250512140000 (sequential, 2025)

ALTER TABLE public.plantings -- Added public schema qualifier for robustness
  DROP CONSTRAINT IF EXISTS plantings_plant_set_id_fkey; -- Changed to IF EXISTS

ALTER TABLE public.plantings -- Added public schema qualifier
  ADD CONSTRAINT plantings_plant_set_id_fkey
    FOREIGN KEY (plant_set_id) REFERENCES public.plant_sets(id) ON DELETE SET NULL; 