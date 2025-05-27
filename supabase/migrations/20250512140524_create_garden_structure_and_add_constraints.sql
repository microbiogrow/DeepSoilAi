-- Migration File: Add Constraint and Create Core Garden Structure

-- ---------------------------------------------------------------------------
-- Section 0: Add CHECK constraint to compost_pile_turns.temperature_unit
-- Ensures that the temperature_unit only accepts 'C' or 'F'
-- ---------------------------------------------------------------------------
ALTER TABLE public.compost_pile_turns
ADD CONSTRAINT temperature_unit_check CHECK (temperature_unit IN ('C', 'F'));

COMMENT ON CONSTRAINT temperature_unit_check ON public.compost_pile_turns IS 'Ensures temperature_unit is either ''C'' for Celsius or ''F'' for Fahrenheit.';

-- ---------------------------------------------------------------------------
-- Section 1: Create public.gardens table
-- Stores information about user-created gardens (e.g., client sites/farms).
-- ---------------------------------------------------------------------------
CREATE TABLE public.gardens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- Assumes auth.users for user IDs
    name TEXT NOT NULL,
    description TEXT,
    location TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE public.gardens IS 'Stores high-level garden/farm/client site information, owned by a user (e.g., a consultant).';
COMMENT ON COLUMN public.gardens.id IS 'Unique identifier for the garden/site.';
COMMENT ON COLUMN public.gardens.user_id IS 'Foreign key referencing the user who owns/manages this garden/site (from auth.users).';
COMMENT ON COLUMN public.gardens.name IS 'Name of the garden/site.';
COMMENT ON COLUMN public.gardens.description IS 'Optional description of the garden/site.';
COMMENT ON COLUMN public.gardens.location IS 'Optional location information for the garden/site.';
COMMENT ON COLUMN public.gardens.created_at IS 'Timestamp of when the garden/site record was created.';
COMMENT ON COLUMN public.gardens.updated_at IS 'Timestamp of when the garden/site record was last updated.';

CREATE INDEX idx_gardens_user_id ON public.gardens(user_id);

-- Reminder: Enable RLS and add policies after table creation if not handled by your migration tool.
-- Example:
-- ALTER TABLE public.gardens ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Users can manage their own gardens"
-- ON public.gardens
-- FOR ALL
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Section 2: Create public.garden_journal_entries table
-- Stores journal entries related to specific gardens from the public.gardens table.
-- ---------------------------------------------------------------------------
CREATE TABLE public.garden_journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    garden_id UUID NOT NULL REFERENCES public.gardens(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- Assumes auth.users for user IDs
    entry_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE public.garden_journal_entries IS 'Stores journal entries related to specific high-level gardens/sites.';
COMMENT ON COLUMN public.garden_journal_entries.id IS 'Unique identifier for the journal entry.';
COMMENT ON COLUMN public.garden_journal_entries.garden_id IS 'Foreign key referencing the garden/site this entry belongs to.';
COMMENT ON COLUMN public.garden_journal_entries.user_id IS 'Foreign key referencing the user who owns this journal entry (from auth.users).';
COMMENT ON COLUMN public.garden_journal_entries.entry_date IS 'The date and time the journal entry pertains to or was made.';
COMMENT ON COLUMN public.garden_journal_entries.content IS 'The main text content of the journal entry.';
COMMENT ON COLUMN public.garden_journal_entries.created_at IS 'Timestamp of when the journal entry was created.';
COMMENT ON COLUMN public.garden_journal_entries.updated_at IS 'Timestamp of when the journal entry was last updated.';

CREATE INDEX idx_garden_journal_entries_garden_id ON public.garden_journal_entries(garden_id);
CREATE INDEX idx_garden_journal_entries_user_id ON public.garden_journal_entries(user_id);
CREATE INDEX idx_garden_journal_entries_entry_date ON public.garden_journal_entries(entry_date);

-- Reminder: Enable RLS and add policies after table creation.
-- Example:
-- ALTER TABLE public.garden_journal_entries ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Users can manage their own garden journal entries"
-- ON public.garden_journal_entries
-- FOR ALL
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Section 3: Create public.plant_growth_photos table
-- Stores photos related to plant dimension log entries.
-- Assumes existence of public.plant_dimension_logs table with id UUID.
-- ---------------------------------------------------------------------------
CREATE TABLE public.plant_growth_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plant_dimension_log_id UUID NOT NULL REFERENCES public.plant_dimension_logs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- Assumes auth.users for user IDs
    photo_url TEXT NOT NULL,
    storage_path TEXT,
    caption TEXT,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE public.plant_growth_photos IS 'Stores photos related to plant dimension log entries, linked to Supabase Storage.';
COMMENT ON COLUMN public.plant_growth_photos.id IS 'Unique identifier for the photo record.';
COMMENT ON COLUMN public.plant_growth_photos.plant_dimension_log_id IS 'Foreign key referencing the plant dimension log this photo is associated with.';
COMMENT ON COLUMN public.plant_growth_photos.user_id IS 'Foreign key referencing the user who uploaded this photo (from auth.users).';
COMMENT ON COLUMN public.plant_growth_photos.photo_url IS 'Publicly accessible URL of the photo (e.g., from Supabase Storage).';
COMMENT ON COLUMN public.plant_growth_photos.storage_path IS 'Internal path of the photo file in the storage system (e.g., Supabase Storage path), useful for file management.';
COMMENT ON COLUMN public.plant_growth_photos.caption IS 'Optional user-provided caption for the photo.';
COMMENT ON COLUMN public.plant_growth_photos.uploaded_at IS 'Timestamp of when the photo was uploaded.';
COMMENT ON COLUMN public.plant_growth_photos.updated_at IS 'Timestamp of when the photo record was last updated.';

CREATE INDEX idx_plant_growth_photos_dimension_log_id ON public.plant_growth_photos(plant_dimension_log_id);
CREATE INDEX idx_plant_growth_photos_user_id ON public.plant_growth_photos(user_id);

-- Reminder: Enable RLS and add policies after table creation.
-- Example:
-- ALTER TABLE public.plant_growth_photos ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Users can manage their own plant growth photos"
-- ON public.plant_growth_photos
-- FOR ALL
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Section 4: Add garden_id FOREIGN KEY to your EXISTING Facilities table
-- This links individual facilities to a high-level garden/site from the public.gardens table.
-- ---------------------------------------------------------------------------
ALTER TABLE public.facilities
ADD COLUMN garden_id UUID REFERENCES public.gardens(id) ON DELETE SET NULL; -- Or ON DELETE CASCADE if a facility cannot exist without a garden

COMMENT ON COLUMN public.facilities.garden_id IS 'Foreign key referencing the high-level garden/site this facility belongs to. Nullable if a facility can exist independently.';

CREATE INDEX idx_facilities_garden_id ON public.facilities(garden_id);


-- End of migration script 