-- Migration: Add Successional Stage and Fungi:Bacteria Ratio
-- Adds successional_stage and fungi_bacteria_ratio to key tables for SFW tracking

-- 1. Facilities
ALTER TABLE public.facilities ADD COLUMN IF NOT EXISTS successional_stage TEXT;
ALTER TABLE public.facilities ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC;
COMMENT ON COLUMN public.facilities.successional_stage IS 'Plant successional stage for the facility (e.g., early annual, mid-succession perennial, late-succession forest, etc.).';
COMMENT ON COLUMN public.facilities.fungi_bacteria_ratio IS 'Fungi to bacteria ratio for the facility, SFW indicator.';

-- 2. Spaces
ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS successional_stage TEXT;
ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC;
COMMENT ON COLUMN public.spaces.successional_stage IS 'Plant successional stage for the space (e.g., bed, container, etc.).';
COMMENT ON COLUMN public.spaces.fungi_bacteria_ratio IS 'Fungi to bacteria ratio for the space, SFW indicator.';

-- 3. Plant Sets
ALTER TABLE public.plant_sets ADD COLUMN IF NOT EXISTS successional_stage TEXT;
ALTER TABLE public.plant_sets ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC;
COMMENT ON COLUMN public.plant_sets.successional_stage IS 'Plant successional stage for the plant set.';
COMMENT ON COLUMN public.plant_sets.fungi_bacteria_ratio IS 'Fungi to bacteria ratio for the plant set, SFW indicator.';

-- 4. Garden Beds (legacy)
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS successional_stage TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC;
COMMENT ON COLUMN public.garden_beds.successional_stage IS 'Plant successional stage for the garden bed.';
COMMENT ON COLUMN public.garden_beds.fungi_bacteria_ratio IS 'Fungi to bacteria ratio for the garden bed, SFW indicator.'; 