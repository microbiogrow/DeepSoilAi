-- Migration to add several new columns to the public.garden_beds table.
-- These columns will store more detailed information about each garden bed.
-- Modified to include IF NOT EXISTS to ensure idempotency.

ALTER TABLE public.garden_beds
  ADD COLUMN IF NOT EXISTS length NUMERIC,
  ADD COLUMN IF NOT EXISTS width NUMERIC,
  ADD COLUMN IF NOT EXISTS depth NUMERIC,
  ADD COLUMN IF NOT EXISTS unit TEXT,
  ADD COLUMN IF NOT EXISTS soil_type TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS type TEXT, -- This column might have caused issues if it was a reserved keyword without quotes, but as a column name it's usually fine.
  ADD COLUMN IF NOT EXISTS soil_organic_matter NUMERIC,
  ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC,
  ADD COLUMN IF NOT EXISTS last_amendment_date DATE,
  ADD COLUMN IF NOT EXISTS cover_crop_used TEXT,
  ADD COLUMN IF NOT EXISTS compost_applied BOOLEAN,
  ADD COLUMN IF NOT EXISTS mulch_type TEXT,
  ADD COLUMN IF NOT EXISTS biology_observations JSONB,
  ADD COLUMN IF NOT EXISTS successional_stage TEXT; 