-- Migration to recreate plant_growth_photos table

-- Step 1: Drop the existing table if it exists
DROP TABLE IF EXISTS public.plant_growth_photos;

-- Step 2: Create the new table with the desired schema
CREATE TABLE IF NOT EXISTS public.plant_growth_photos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    planting_id UUID NOT NULL REFERENCES public.plantings(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    photo_url TEXT NOT NULL,
    thumbnail_url TEXT,
    caption TEXT,
    taken_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Step 3: Create Indexes
CREATE INDEX IF NOT EXISTS idx_plant_growth_photos_planting_id ON public.plant_growth_photos(planting_id);
CREATE INDEX IF NOT EXISTS idx_plant_growth_photos_user_id ON public.plant_growth_photos(user_id);
CREATE INDEX IF NOT EXISTS idx_plant_growth_photos_taken_at ON public.plant_growth_photos(taken_at DESC);

-- Step 4: Enable RLS and Define Policies
ALTER TABLE public.plant_growth_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow users to view their own plant photos" ON public.plant_growth_photos;
CREATE POLICY "Allow users to view their own plant photos"
ON public.plant_growth_photos
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to insert their own plant photos" ON public.plant_growth_photos;
CREATE POLICY "Allow users to insert their own plant photos"
ON public.plant_growth_photos
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to update their own plant photos" ON public.plant_growth_photos;
CREATE POLICY "Allow users to update their own plant photos"
ON public.plant_growth_photos
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to delete their own plant photos" ON public.plant_growth_photos;
CREATE POLICY "Allow users to delete their own plant photos"
ON public.plant_growth_photos
FOR DELETE
USING (auth.uid() = user_id);

-- Step 5: Create function and trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_plant_growth_photos_updated_at ON public.plant_growth_photos;
CREATE TRIGGER set_plant_growth_photos_updated_at
BEFORE UPDATE ON public.plant_growth_photos
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Reminder: Ensure the Supabase Storage bucket 'plant-growth-photos' is created. 