-- Migration: Make date_planted column nullable in plant_sets table

-- 1. Alter the date_planted column to remove the NOT NULL constraint
ALTER TABLE public.plant_sets
  ALTER COLUMN date_planted DROP NOT NULL;

-- 2. (Optional) Update comment for the column if needed
-- If the previous comment for plant_sets.date_planted indicated it was NOT NULL,
-- you might want to update it. For now, we assume the existing comment is general enough
-- or will be updated manually if specific.
-- Example: COMMENT ON COLUMN public.plant_sets.date_planted IS 'Date the plant set was planted (optional).'; 