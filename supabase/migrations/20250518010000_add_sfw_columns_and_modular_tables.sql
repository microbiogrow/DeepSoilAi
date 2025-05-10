-- Migration: Add SFW/Regen Ag Columns and Modular Tables
-- 1. Create new modular tables if not present

CREATE TABLE IF NOT EXISTS public.facilities (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT,
    location TEXT,
    management_practices TEXT,
    certifications TEXT,
    climate_zone TEXT,
    water_source TEXT,
    notes_sfw TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_facilities_user_id ON public.facilities(user_id);

CREATE TABLE IF NOT EXISTS public.spaces (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id UUID REFERENCES public.facilities(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    user_container_id TEXT,
    length NUMERIC,
    width NUMERIC,
    depth NUMERIC,
    units TEXT,
    soil_type TEXT,
    soil_organic_matter NUMERIC,
    fungi_bacteria_ratio NUMERIC,
    last_amendment_date DATE,
    cover_crop_used TEXT,
    compost_applied BOOLEAN,
    mulch_type TEXT,
    biology_observations JSONB,
    notes_sfw TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_spaces_user_id ON public.spaces(user_id);
CREATE INDEX IF NOT EXISTS idx_spaces_facility_id ON public.spaces(facility_id);
CREATE INDEX IF NOT EXISTS idx_spaces_type ON public.spaces(type);

CREATE TABLE IF NOT EXISTS public.plant_sets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    space_id UUID NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
    name TEXT,
    crop TEXT NOT NULL,
    date_planted DATE NOT NULL,
    cover_crop_interplanted BOOLEAN,
    companion_plants TEXT,
    compost_applied BOOLEAN,
    mulch_applied BOOLEAN,
    biology_observations JSONB,
    notes_sfw TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plant_sets_user_id ON public.plant_sets(user_id);
CREATE INDEX IF NOT EXISTS idx_plant_sets_space_id ON public.plant_sets(space_id);

-- 2. Add SFW/regen ag columns to garden_beds if not present
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS type TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS length NUMERIC;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS width NUMERIC;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS depth NUMERIC;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS units TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS soil_type TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS soil_organic_matter NUMERIC;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS fungi_bacteria_ratio NUMERIC;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS last_amendment_date DATE;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS cover_crop_used TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS compost_applied BOOLEAN;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS mulch_type TEXT;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS biology_observations JSONB;
ALTER TABLE public.garden_beds ADD COLUMN IF NOT EXISTS notes_sfw TEXT;

-- 3. Add SFW/regen ag columns to plantings if not present
ALTER TABLE public.plantings ADD COLUMN IF NOT EXISTS plant_set_id UUID REFERENCES public.plant_sets(id) ON DELETE CASCADE;
ALTER TABLE public.plantings ADD COLUMN IF NOT EXISTS notes_sfw TEXT;
ALTER TABLE public.plantings ADD COLUMN IF NOT EXISTS biology_observations JSONB;
CREATE INDEX IF NOT EXISTS idx_plantings_plant_set_id ON public.plantings(plant_set_id);

-- Add comments for new columns in garden_beds
COMMENT ON COLUMN public.garden_beds.type IS 'Type of garden bed (e.g., raised_bed, in_ground, container, etc.).';
COMMENT ON COLUMN public.garden_beds.length IS 'Length of the garden bed.';
COMMENT ON COLUMN public.garden_beds.width IS 'Width of the garden bed.';
COMMENT ON COLUMN public.garden_beds.depth IS 'Depth of the garden bed.';
COMMENT ON COLUMN public.garden_beds.units IS 'Units for dimensions (e.g., feet, meters).';
COMMENT ON COLUMN public.garden_beds.soil_type IS 'Description of the soil type in the bed.';
COMMENT ON COLUMN public.garden_beds.soil_organic_matter IS 'Percent organic matter in the soil.';
COMMENT ON COLUMN public.garden_beds.fungi_bacteria_ratio IS 'Fungi to bacteria ratio, SFW indicator.';
COMMENT ON COLUMN public.garden_beds.last_amendment_date IS 'Date of the last soil amendment.';
COMMENT ON COLUMN public.garden_beds.cover_crop_used IS 'Cover crop used in the bed.';
COMMENT ON COLUMN public.garden_beds.compost_applied IS 'Whether compost was applied.';
COMMENT ON COLUMN public.garden_beds.mulch_type IS 'Type of mulch used.';
COMMENT ON COLUMN public.garden_beds.biology_observations IS 'Flexible field for SFW microscope or lab results.';
COMMENT ON COLUMN public.garden_beds.notes_sfw IS 'General SFW/regen ag notes.'; 