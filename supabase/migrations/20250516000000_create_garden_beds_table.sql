-- Migration script for creating the garden_beds table

CREATE TABLE IF NOT EXISTS public.garden_beds (
    id UUID DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Future columns (can be added later via ALTER TABLE)
-- area_id UUID; -- foreign key to a future areas table
-- type TEXT; -- e.g., 'raised_bed', 'in_ground', 'container', 'row_crop'
-- length NUMERIC;
-- width NUMERIC;
-- depth NUMERIC;
-- units TEXT; -- e.g., 'feet', 'meters', 'inches'
-- soil_type TEXT;
-- last_amendment_date DATE;
-- notes_sfw TEXT; -- for Soil Food Web specific observations

-- Enable Row Level Security (RLS)
ALTER TABLE public.garden_beds ENABLE ROW LEVEL SECURITY;

-- Policies for garden_beds
-- Users can select their own garden beds
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to select their own garden beds' AND polrelid = 'public.garden_beds'::regclass) THEN
CREATE POLICY "Allow users to select their own garden beds"
ON public.garden_beds
FOR SELECT
USING (auth.uid() = user_id);
END IF; END$$;

-- Users can insert new garden beds for themselves
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to insert their own garden beds' AND polrelid = 'public.garden_beds'::regclass) THEN
CREATE POLICY "Allow users to insert their own garden beds"
ON public.garden_beds
FOR INSERT
WITH CHECK (auth.uid() = user_id);
END IF; END$$;

-- Users can update their own garden beds
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to update their own garden beds' AND polrelid = 'public.garden_beds'::regclass) THEN
CREATE POLICY "Allow users to update their own garden beds"
ON public.garden_beds
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
END IF; END$$;

-- Users can delete their own garden beds
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to delete their own garden beds' AND polrelid = 'public.garden_beds'::regclass) THEN
CREATE POLICY "Allow users to delete their own garden beds"
ON public.garden_beds
FOR DELETE
USING (auth.uid() = user_id);
END IF; END$$;

-- Optional: Add a trigger to update 'updated_at' timestamp
CREATE OR REPLACE FUNCTION public.update_garden_bed_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_garden_beds_updated_at' AND tgrelid = 'public.garden_beds'::regclass) THEN
CREATE TRIGGER update_garden_beds_updated_at
BEFORE UPDATE ON public.garden_beds
FOR EACH ROW
EXECUTE FUNCTION public.update_garden_bed_updated_at_column();
END IF; END$$;

-- Add comments to the table and columns
COMMENT ON TABLE public.garden_beds IS 'Stores information about garden beds created by users.';
COMMENT ON COLUMN public.garden_beds.id IS 'Primary key for the garden bed (UUID, auto-generated).';
COMMENT ON COLUMN public.garden_beds.user_id IS 'Foreign key to users.id, identifying the owner of the garden bed.';
COMMENT ON COLUMN public.garden_beds.name IS 'Name of the garden bed (e.g., "Front Yard Veggie Patch"). Cannot be null.';
COMMENT ON COLUMN public.garden_beds.description IS 'Optional description for the garden bed.';
COMMENT ON COLUMN public.garden_beds.created_at IS 'Timestamp of when the garden bed was created.';
COMMENT ON COLUMN public.garden_beds.updated_at IS 'Timestamp of when the garden bed was last updated.';
-- COMMENT ON COLUMN public.garden_beds.area_id IS 'Future: Foreign key to a planned ''areas'' table.';
-- COMMENT ON COLUMN public.garden_beds.type IS 'Future: Type of garden bed (e.g., ''raised_bed'', ''in_ground'').';
-- COMMENT ON COLUMN public.garden_beds.length IS 'Future: Length of the garden bed.';
-- COMMENT ON COLUMN public.garden_beds.width IS 'Future: Width of the garden bed.';
-- COMMENT ON COLUMN public.garden_beds.depth IS 'Future: Depth of the garden bed.';
-- COMMENT ON COLUMN public.garden_beds.units IS 'Future: Units for dimensions (e.g., ''feet'', ''meters'').';
-- COMMENT ON COLUMN public.garden_beds.soil_type IS 'Future: Description of the soil type in the bed.';
-- COMMENT ON COLUMN public.garden_beds.last_amendment_date IS 'Future: Date of the last soil amendment.';
-- COMMENT ON COLUMN public.garden_beds.notes_sfw IS 'Future: Notes specific to Soil Food Web observations for this bed.';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_garden_beds_user_id ON public.garden_beds(user_id); 