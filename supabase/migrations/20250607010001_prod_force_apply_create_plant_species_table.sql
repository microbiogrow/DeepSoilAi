-- PROD version: Migration SQL for plant_species table

CREATE TABLE IF NOT EXISTS public.plant_species (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    species_name TEXT,
    description TEXT,
    image_url TEXT,
    source_url TEXT,
    taxonomy JSONB,
    varieties JSONB,
    common_pests JSONB,
    common_diseases JSONB,
    regenerative_guidelines JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT plant_species_name_user_id_unique UNIQUE (name, user_id) -- Optional: Prevent duplicate names per user
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_plant_species_user_id ON public.plant_species(user_id);
CREATE INDEX IF NOT EXISTS idx_plant_species_name ON public.plant_species(name); -- For searching/sorting by name
-- Consider GIN indexes for JSONB fields if you plan to query their contents frequently
-- Example: CREATE INDEX IF NOT EXISTS idx_plant_species_taxonomy_gin ON public.plant_species USING GIN (taxonomy);

-- Enable RLS for the plant_species table
ALTER TABLE public.plant_species ENABLE ROW LEVEL SECURITY;

-- RLS Policies for plant_species
DROP POLICY IF EXISTS "Allow users to view their own plant species" ON public.plant_species;
CREATE POLICY "Allow users to view their own plant species"
ON public.plant_species
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to insert their own plant species" ON public.plant_species;
CREATE POLICY "Allow users to insert their own plant species"
ON public.plant_species
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to update their own plant species" ON public.plant_species;
CREATE POLICY "Allow users to update their own plant species"
ON public.plant_species
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Allow users to delete their own plant species" ON public.plant_species;
CREATE POLICY "Allow users to delete their own plant species"
ON public.plant_species
FOR DELETE
USING (auth.uid() = user_id);

-- Grant usage for the table to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plant_species TO authenticated;
-- The following line might cause issues if plant_species.id is not serial.
-- If id is UUID, this line is not needed and might be an artifact from an older version.
-- Consider removing if plant_species.id is UUID and not an auto-incrementing integer.
-- GRANT USAGE, SELECT ON SEQUENCE plant_species_id_seq TO authenticated;

-- Function to update updated_at column (might already exist from previous migrations)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at on row update
DROP TRIGGER IF EXISTS set_plant_species_updated_at ON public.plant_species;
CREATE TRIGGER set_plant_species_updated_at
BEFORE UPDATE ON public.plant_species
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column(); 