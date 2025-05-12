-- Migration script for creating the plantings table

CREATE TABLE IF NOT EXISTS public.plantings (
    id UUID DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    garden_bed_id UUID NOT NULL REFERENCES public.garden_beds(id) ON DELETE CASCADE,
    crop_name TEXT NOT NULL,
    variety TEXT,
    source TEXT, -- e.g., "Johnny's Seeds", "Saved Seed"
    date_planted DATE NOT NULL,
    quantity NUMERIC, -- Using NUMERIC to allow for decimals if needed, e.g., 0.5 row feet
    quantity_unit TEXT, -- e.g., "plants", "seeds", "row feet"
    expected_harvest_date DATE,
    actual_harvest_date DATE,
    status TEXT, -- e.g., "Planned", "Seeded", "Growing", "Harvested", "Failed", "Other"
    notes TEXT, -- Important for SFW observations
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.plantings ENABLE ROW LEVEL SECURITY;

-- Trigger to update 'updated_at' timestamp on modification
CREATE OR REPLACE FUNCTION public.update_planting_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_plantings_updated_at' AND tgrelid = 'public.plantings'::regclass) THEN
CREATE TRIGGER update_plantings_updated_at
BEFORE UPDATE ON public.plantings
FOR EACH ROW
EXECUTE FUNCTION public.update_planting_updated_at_column();
END IF; END$$;

-- RLS Policies for plantings
-- Users can select plantings belonging to garden beds they own.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to select their own plantings' AND polrelid = 'public.plantings'::regclass) THEN
CREATE POLICY "Allow users to select their own plantings" ON public.plantings
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.garden_beds gb
    WHERE gb.id = plantings.garden_bed_id AND gb.user_id = auth.uid()
  )
  AND plantings.user_id = auth.uid() -- Also ensure the planting's user_id matches
);
END IF; END$$;

-- Users can insert plantings into garden beds they own.
-- The user_id on the planting record should match the authenticated user.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to insert plantings into their own garden beds' AND polrelid = 'public.plantings'::regclass) THEN
CREATE POLICY "Allow users to insert plantings into their own garden beds" ON public.plantings
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.garden_beds gb
    WHERE gb.id = plantings.garden_bed_id AND gb.user_id = auth.uid()
  )
  AND plantings.user_id = auth.uid() -- Ensure the new planting is for the authenticated user
);
END IF; END$$;

-- Users can update plantings belonging to garden beds they own.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to update their own plantings' AND polrelid = 'public.plantings'::regclass) THEN
CREATE POLICY "Allow users to update their own plantings" ON public.plantings
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.garden_beds gb
    WHERE gb.id = plantings.garden_bed_id AND gb.user_id = auth.uid()
  )
  AND plantings.user_id = auth.uid()
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.garden_beds gb
    WHERE gb.id = plantings.garden_bed_id AND gb.user_id = auth.uid()
  )
  AND plantings.user_id = auth.uid()
);
END IF; END$$;

-- Users can delete plantings belonging to garden beds they own.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow users to delete their own plantings' AND polrelid = 'public.plantings'::regclass) THEN
CREATE POLICY "Allow users to delete their own plantings" ON public.plantings
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.garden_beds gb
    WHERE gb.id = plantings.garden_bed_id AND gb.user_id = auth.uid()
  )
  AND plantings.user_id = auth.uid()
);
END IF; END$$;

-- Add comments to the table and columns
COMMENT ON TABLE public.plantings IS 'Stores details of specific crops/items planted within a garden_bed.';
COMMENT ON COLUMN public.plantings.id IS 'Primary key for the planting (UUID, auto-generated).';
COMMENT ON COLUMN public.plantings.user_id IS 'Foreign key to users.id, identifying the owner of the planting record itself.';
COMMENT ON COLUMN public.plantings.garden_bed_id IS 'Foreign key to garden_beds.id, linking planting to a specific garden bed. Deletes cascade.';
COMMENT ON COLUMN public.plantings.crop_name IS 'Name of the crop planted (e.g., "Tomato", "Carrot"). Cannot be null.';
COMMENT ON COLUMN public.plantings.variety IS 'Specific variety of the crop (e.g., "San Marzano", "Nantes").';
COMMENT ON COLUMN public.plantings.source IS 'Source of the seeds or plants (e.g., "Johnny''s Seeds", "Local Nursery", "Saved Seed").';
COMMENT ON COLUMN public.plantings.date_planted IS 'Date the item was planted (YYYY-MM-DD). Cannot be null.';
COMMENT ON COLUMN public.plantings.quantity IS 'Number or amount planted.';
COMMENT ON COLUMN public.plantings.quantity_unit IS 'Unit for the quantity (e.g., "plants", "seeds", "row feet").';
COMMENT ON COLUMN public.plantings.expected_harvest_date IS 'Anticipated date for harvest.';
COMMENT ON COLUMN public.plantings.actual_harvest_date IS 'Actual date the item was harvested.';
COMMENT ON COLUMN public.plantings.status IS 'Current status of the planting (e.g., "Planned", "Seeded", "Growing", "Harvested", "Failed").';
COMMENT ON COLUMN public.plantings.notes IS 'General notes about the planting, including SFW observations.';
COMMENT ON COLUMN public.plantings.created_at IS 'Timestamp of when the planting record was created.';
COMMENT ON COLUMN public.plantings.updated_at IS 'Timestamp of when the planting record was last updated.';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_plantings_garden_bed_id ON public.plantings(garden_bed_id);
CREATE INDEX IF NOT EXISTS idx_plantings_user_id ON public.plantings(user_id);
CREATE INDEX IF NOT EXISTS idx_plantings_date_planted ON public.plantings(date_planted); 