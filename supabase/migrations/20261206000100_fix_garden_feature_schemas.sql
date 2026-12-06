-- Migration: Align garden/farm API schemas with the live database
-- Date: 2026-12-06

-- 1. Facilities: store coordinates used by the frontend weather card.
ALTER TABLE public.facilities
  ADD COLUMN IF NOT EXISTS latitude NUMERIC,
  ADD COLUMN IF NOT EXISTS longitude NUMERIC;

-- 2. Plant sets: support the description field exposed by the frontend.
ALTER TABLE public.plant_sets
  ADD COLUMN IF NOT EXISTS description TEXT;

-- 3. Plant species: persist the growing/environment fields exposed by the UI.
ALTER TABLE public.plant_species
  ADD COLUMN IF NOT EXISTS family TEXT,
  ADD COLUMN IF NOT EXISTS genus TEXT,
  ADD COLUMN IF NOT EXISTS hardiness_zone TEXT,
  ADD COLUMN IF NOT EXISTS sun_exposure TEXT,
  ADD COLUMN IF NOT EXISTS soil_ph TEXT,
  ADD COLUMN IF NOT EXISTS watering_needs TEXT,
  ADD COLUMN IF NOT EXISTS bloom_time TEXT,
  ADD COLUMN IF NOT EXISTS flower_color TEXT,
  ADD COLUMN IF NOT EXISTS native_area TEXT,
  ADD COLUMN IF NOT EXISTS plant_type TEXT,
  ADD COLUMN IF NOT EXISTS is_edible BOOLEAN,
  ADD COLUMN IF NOT EXISTS is_medicinal BOOLEAN,
  ADD COLUMN IF NOT EXISTS is_ornamental BOOLEAN,
  ADD COLUMN IF NOT EXISTS research_notes TEXT;

-- 4. Spaces: create the table used by /api/spaces and the MCP list_spaces tool.
CREATE TABLE IF NOT EXISTS public.spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  dimensions JSONB,
  soil_type TEXT,
  soil_organic_matter TEXT,
  fungi_bacteria_ratio TEXT,
  cover_crop_used TEXT,
  compost_applied TEXT,
  mulch_type TEXT,
  biology_observations JSONB,
  notes TEXT,
  notes_sfw TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT spaces_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT spaces_type_not_empty CHECK (length(trim(type)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_spaces_user_id ON public.spaces(user_id);
CREATE INDEX IF NOT EXISTS idx_spaces_facility_id ON public.spaces(facility_id);

ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own spaces" ON public.spaces;
DROP POLICY IF EXISTS "Users can insert their own spaces" ON public.spaces;
DROP POLICY IF EXISTS "Users can update their own spaces" ON public.spaces;
DROP POLICY IF EXISTS "Users can delete their own spaces" ON public.spaces;

CREATE POLICY "Users can view their own spaces" ON public.spaces
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own spaces" ON public.spaces
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own spaces" ON public.spaces
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own spaces" ON public.spaces
  FOR DELETE USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trigger_spaces_updated_at ON public.spaces;
CREATE TRIGGER trigger_spaces_updated_at
  BEFORE UPDATE ON public.spaces
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.spaces TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
