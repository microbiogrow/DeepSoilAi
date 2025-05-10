-- Migration: Rename 'spaces' to 'beds' and update related schema
-- 1. Rename the spaces table to beds
ALTER TABLE public.spaces RENAME TO beds;

-- 2. Rename space_id to bed_id in plant_sets
ALTER TABLE public.plant_sets RENAME COLUMN space_id TO bed_id;

-- 3. Update foreign key constraint in plant_sets
ALTER TABLE public.plant_sets DROP CONSTRAINT IF EXISTS plant_sets_space_id_fkey;
ALTER TABLE public.plant_sets
  ADD CONSTRAINT plant_sets_bed_id_fkey
  FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE CASCADE;

-- 4. Rename indexes (adjust names as needed)
ALTER INDEX IF EXISTS spaces_pkey RENAME TO beds_pkey;
ALTER INDEX IF EXISTS idx_spaces_user_id RENAME TO idx_beds_user_id;
ALTER INDEX IF EXISTS idx_spaces_facility_id RENAME TO idx_beds_facility_id;
ALTER INDEX IF EXISTS idx_spaces_type RENAME TO idx_beds_type;

-- 5. Ensure SFW/Regen Ag fields exist in beds
ALTER TABLE public.beds
  ADD COLUMN IF NOT EXISTS soil_organic_matter NUMERIC,
  ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC,
  ADD COLUMN IF NOT EXISTS biology_observations JSONB,
  ADD COLUMN IF NOT EXISTS successional_stage TEXT;

-- 6. Add comments for clarity
COMMENT ON TABLE public.beds IS 'Represents a physical growing space (bed, container, shelf, etc.) within a facility. Formerly spaces.';
COMMENT ON COLUMN public.beds.successional_stage IS 'Plant successional stage for the bed (e.g., early annual, mid-succession perennial, late-succession forest, etc.).';
COMMENT ON COLUMN public.beds.fungi_bacteria_ratio IS 'Fungi to bacteria ratio for the bed, SFW indicator.'; 