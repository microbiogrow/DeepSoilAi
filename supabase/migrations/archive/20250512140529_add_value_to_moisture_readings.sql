-- Step 1: Rename old table (if it exists and you want to preserve it temporarily)
-- If you are certain you don't need the old table, you can DROP IT instead.
-- Example: DROP TABLE IF EXISTS public.moisture_readings;
ALTER TABLE IF EXISTS public.moisture_readings RENAME TO moisture_readings_old;

-- Step 2: Create the new moisture_readings table with a structured schema
CREATE TABLE public.moisture_readings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reading_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    method TEXT CHECK (method IN ('hand_squeeze', 'probe', 'visual_estimate', 'other')), -- Example methods
    squeeze_test_drops INTEGER CHECK (squeeze_test_drops >= 0), -- Number of drops
    percentage_value NUMERIC(5, 2) CHECK (percentage_value >= 0 AND percentage_value <= 100), -- For direct % input
    observed_condition TEXT, -- For qualitative observations
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- Add comments to the new table and columns
COMMENT ON TABLE public.moisture_readings IS 'Stores structured moisture readings for compost piles.';
COMMENT ON COLUMN public.moisture_readings.pile_id IS 'Foreign key to the compost pile this reading belongs to.';
COMMENT ON COLUMN public.moisture_readings.user_id IS 'Foreign key to the user who recorded this reading.';
COMMENT ON COLUMN public.moisture_readings.reading_date IS 'Date and time the moisture reading was taken.';
COMMENT ON COLUMN public.moisture_readings.method IS 'Method used for the moisture reading (e.g., hand_squeeze, probe).';
COMMENT ON COLUMN public.moisture_readings.squeeze_test_drops IS 'Number of drops observed during a hand squeeze test (if method is hand_squeeze).';
COMMENT ON COLUMN public.moisture_readings.percentage_value IS 'Direct moisture percentage input (if method is probe or similar).';
COMMENT ON COLUMN public.moisture_readings.observed_condition IS 'Qualitative observations about moisture (e.g., Dusty, Muddy, Clumpy).';
COMMENT ON COLUMN public.moisture_readings.notes IS 'General notes about the moisture reading.';

-- Create indexes for frequently queried columns
CREATE INDEX IF NOT EXISTS idx_moisture_readings_pile_id ON public.moisture_readings(pile_id);
CREATE INDEX IF NOT EXISTS idx_moisture_readings_user_id ON public.moisture_readings(user_id);
CREATE INDEX IF NOT EXISTS idx_moisture_readings_reading_date ON public.moisture_readings(reading_date);

-- Step 3: Enable Row Level Security (RLS) and define policies
ALTER TABLE public.moisture_readings ENABLE ROW LEVEL SECURITY;

-- Policy: Users can manage (SELECT, INSERT, UPDATE, DELETE) their own moisture readings.
-- This assumes the user_id on the moisture_readings table itself dictates ownership of the reading.
DROP POLICY IF EXISTS "Users can manage their own moisture readings" ON public.moisture_readings;
CREATE POLICY "Users can manage their own moisture readings"
ON public.moisture_readings
FOR ALL
TO authenticated -- Or specific roles
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Optional Policy: Users can view all moisture readings for piles they own,
-- even if another user (e.g., a consultant) recorded it.
-- This might be useful if user_id on moisture_readings is strictly the recorder,
-- but pile owner should see all data for their pile.
/*
DROP POLICY IF EXISTS "Pile owners can view all moisture readings for their piles" ON public.moisture_readings;
CREATE POLICY "Pile owners can view all moisture readings for their piles"
ON public.moisture_readings
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.piles p
    WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
  )
);
*/

-- Trigger to update "updated_at" timestamp
CREATE OR REPLACE TRIGGER handle_updated_at_moisture_readings
BEFORE UPDATE ON public.moisture_readings
FOR EACH ROW
EXECUTE FUNCTION moddatetime (updated_at);
