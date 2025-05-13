-- Migration to add several new columns to the public.garden_beds table.
-- These columns will store more detailed information about each garden bed.

ALTER TABLE public.garden_beds
  ADD COLUMN length NUMERIC,
  ADD COLUMN width NUMERIC,
  ADD COLUMN depth NUMERIC,
  ADD COLUMN unit TEXT,
  ADD COLUMN soil_type TEXT,
  ADD COLUMN notes TEXT,
  ADD COLUMN type TEXT, -- This column might have caused issues if it was a reserved keyword without quotes, but as a column name it's usually fine.
  ADD COLUMN soil_organic_matter NUMERIC,
  ADD COLUMN fungi_bacteria_ratio NUMERIC,
  ADD COLUMN last_amendment_date DATE,
  ADD COLUMN cover_crop_used TEXT,
  ADD COLUMN compost_applied BOOLEAN,
  ADD COLUMN mulch_type TEXT,
  ADD COLUMN biology_observations JSONB,
  ADD COLUMN successional_stage TEXT; 