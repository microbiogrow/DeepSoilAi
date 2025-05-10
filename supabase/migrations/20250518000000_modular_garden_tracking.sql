-- Migration: Modular Garden Tracking System
-- Implements facilities, spaces, plant_sets, and plantings tables with SFW/regen ag columns

-- 1. Facilities Table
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

-- 2. Spaces Table
CREATE TABLE IF NOT EXISTS public.spaces (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id UUID REFERENCES public.facilities(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- e.g., 'bed', 'container', 'shelf', etc.
    user_container_id TEXT, -- user-friendly code for containers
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

-- 3. Plant Sets Table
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

-- 4. Plantings Table
CREATE TABLE IF NOT EXISTS public.plantings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plant_set_id UUID NOT NULL REFERENCES public.plant_sets(id) ON DELETE CASCADE,
    variety TEXT,
    status TEXT,
    notes_sfw TEXT,
    biology_observations JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plantings_user_id ON public.plantings(user_id);
-- CREATE INDEX IF NOT EXISTS idx_plantings_plant_set_id ON public.plantings(plant_set_id);
-- (Commented out: plant_set_id may not exist yet. This index is created in a later migration after the column is added.)

-- Add comments for clarity
COMMENT ON TABLE public.facilities IS 'Top-level context for organizing growing spaces (e.g., farm, greenhouse, home).';
COMMENT ON TABLE public.spaces IS 'Represents a physical growing space (bed, container, shelf, etc.) within a facility.';
COMMENT ON TABLE public.plant_sets IS 'Represents a group of plants planted together in a space.';
COMMENT ON TABLE public.plantings IS 'Represents an individual plant or planting event, linked to a plant set.'; 