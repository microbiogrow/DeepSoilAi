-- Migration: Repoint plant_sets.bed_id foreign key to garden_beds
-- Why: Correcting the foreign key to reference the intended garden_beds table instead of beds
-- How: Drops the old FK constraint and adds a new one pointing to garden_beds.id
-- Timestamp: 20250512140300 (sequential, 2025)

-- Step 1: Drop the existing foreign key constraint pointing to 'beds'.
ALTER TABLE public.plant_sets
DROP CONSTRAINT IF EXISTS plant_sets_bed_id_fkey;

-- Step 2: Add the new foreign key constraint pointing to 'garden_beds'.
-- Assumes the primary key of 'garden_beds' is 'id'.
-- Includes ON DELETE CASCADE - adjust if different behavior is needed (e.g., SET NULL, RESTRICT).
ALTER TABLE public.plant_sets
ADD CONSTRAINT plant_sets_bed_id_fkey
FOREIGN KEY (bed_id) REFERENCES public.garden_beds(id) ON DELETE CASCADE; 