-- Migration to make garden_bed_id and plant_set_id nullable in the plantings table

-- Make garden_bed_id nullable
-- This allows a planting to exist without being immediately assigned to a specific garden bed.
ALTER TABLE public.plantings
ALTER COLUMN garden_bed_id DROP NOT NULL;

-- Make plant_set_id nullable
-- This ensures consistency and flexibility, although in the described scenario
-- ("Add Plant to Set"), plant_set_id would typically be populated.
-- If the column is already nullable, this command will not cause an error.
ALTER TABLE public.plantings
ALTER COLUMN plant_set_id DROP NOT NULL; 