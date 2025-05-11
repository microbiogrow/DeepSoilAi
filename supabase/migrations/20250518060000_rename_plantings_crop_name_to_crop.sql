-- Migration: Rename crop_name to crop in plantings table

-- 1. Rename the column
ALTER TABLE public.plantings
  RENAME COLUMN crop_name TO crop;

-- 2. (Optional) Update comment for the column if its meaning changes significantly
-- or if the old comment specifically mentioned 'crop_name'.
-- For a simple rename, this might not be necessary.
-- Example: COMMENT ON COLUMN public.plantings.crop IS 'Name of the crop planted (e.g., "Tomato", "Carrot").'; 