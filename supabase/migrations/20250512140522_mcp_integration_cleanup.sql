-- Pending Schema Changes for MCP Integration and Cleanup

-- 1. Add 'unit' column to 'temperature_readings' table
ALTER TABLE public.temperature_readings
ADD COLUMN unit VARCHAR(10);

COMMENT ON COLUMN public.temperature_readings.unit IS 'Unit of temperature measurement (e.g., C, F). To be populated by the application or user.';

-- 2. Create 'pile_notes' table
CREATE TABLE public.pile_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    note_date TIMESTAMPTZ DEFAULT now() NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

COMMENT ON TABLE public.pile_notes IS 'Stores structured, dated notes specific to a compost pile, linked to a user.';
COMMENT ON COLUMN public.pile_notes.note_date IS 'The date/timestamp the user associates with the note content.';

-- Enable RLS for pile_notes
ALTER TABLE public.pile_notes ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for pile_notes
CREATE POLICY "Users can manage their own pile notes"
ON public.pile_notes
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- SECTION COMMENTED OUT: The 'public.gardens' table does not exist yet.
-- This section for 'garden_notes' is for future use and can be uncommented
-- when 'public.gardens' is created.
-- -- 3. Create 'garden_notes' table (for future use with Xylo and GardenProvider)
-- CREATE TABLE public.garden_notes (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     garden_id UUID NOT NULL REFERENCES public.gardens(id) ON DELETE CASCADE,
--     user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
--     note_date TIMESTAMPTZ DEFAULT now() NOT NULL,
--     content TEXT NOT NULL,
--     created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
--     updated_at TIMESTAMPTZ DEFAULT now()
-- );
-- 
-- COMMENT ON TABLE public.garden_notes IS 'Stores structured, dated notes specific to a garden, linked to a user.';
-- COMMENT ON COLUMN public.garden_notes.note_date IS 'The date/timestamp the user associates with the note content.';
-- 
-- -- Enable RLS for garden_notes
-- ALTER TABLE public.garden_notes ENABLE ROW LEVEL SECURITY;
-- 
-- -- Create RLS policies for garden_notes
-- CREATE POLICY "Users can manage their own garden notes"
-- ON public.garden_notes
-- FOR ALL
-- USING (auth.uid() = user_id)
-- WITH CHECK (auth.uid() = user_id);

-- 4. Drop 'bed_compost_usages' table
DROP TABLE IF EXISTS public.bed_compost_usages;

-- Note: After applying these changes, review your Supabase Studio or run further SQL queries
-- to ensure the schema is as expected. Consider adding indexes on foreign keys
-- or frequently queried columns in 'pile_notes' and 'garden_notes' if performance becomes an issue.
-- For example:
-- CREATE INDEX idx_pile_notes_pile_id ON public.pile_notes(pile_id);
-- CREATE INDEX idx_pile_notes_user_id ON public.pile_notes(user_id);
-- -- CREATE INDEX idx_garden_notes_garden_id ON public.garden_notes(garden_id);
-- -- CREATE INDEX idx_garden_notes_user_id ON public.garden_notes(user_id); 