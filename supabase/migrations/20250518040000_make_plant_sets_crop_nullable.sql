-- Migration: Make crop column nullable in plant_sets table

-- 1. Alter the crop column to remove the NOT NULL constraint
ALTER TABLE public.plant_sets
  ALTER COLUMN crop DROP NOT NULL;

-- 2. (Optional) Update comment for the column if needed
-- If the previous comment for plant_sets.crop mentioned it was NOT NULL, 
-- you might want to update it. For now, we assume the existing comment is general enough
-- or will be updated manually if specific.
-- Example: COMMENT ON COLUMN public.plant_sets.crop IS 'Name of the crop or plant type for the set (optional).'; 