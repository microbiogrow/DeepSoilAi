-- Create an ENUM type for moisture reading methods if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'moisture_reading_method_enum') THEN
        CREATE TYPE public.moisture_reading_method_enum AS ENUM (
            'hand_squeeze',
            'probe',
            'visual_estimate',
            'other'
        );
        COMMENT ON TYPE public.moisture_reading_method_enum IS 'Enumeration of methods for taking a moisture reading.';
    END IF;
END$$;

-- Alter the moisture_readings table
ALTER TABLE public.moisture_readings

-- Rename old columns if they exist to avoid data loss and conflicts
RENAME COLUMN IF EXISTS value TO old_text_value,
RENAME COLUMN IF EXISTS moisture_1 TO old_moisture_1,
RENAME COLUMN IF EXISTS moisture_2 TO old_moisture_2,
RENAME COLUMN IF EXISTS moisture_3 TO old_moisture_3,
RENAME COLUMN IF EXISTS moisture_avg TO old_moisture_avg,
RENAME COLUMN IF EXISTS status TO old_status_enum,

-- Add new columns if they don't exist
ADD COLUMN IF NOT EXISTS method public.moisture_reading_method_enum,
ADD COLUMN IF NOT EXISTS squeeze_test_drops INTEGER,
ADD COLUMN IF NOT EXISTS percentage_value REAL, -- Using REAL for simplicity, allows decimal values like 45.5
ADD COLUMN IF NOT EXISTS observed_condition TEXT,

-- Ensure reading_date is TIMESTAMPTZ and NOT NULL (adjust if it should be nullable)
ALTER COLUMN reading_date TYPE TIMESTAMPTZ USING reading_date::TIMESTAMPTZ,
ALTER COLUMN reading_date SET NOT NULL;

-- Add comments to new columns (if they were added or already exist)
COMMENT ON COLUMN public.moisture_readings.method IS 'Method used for the moisture reading (e.g., hand_squeeze, probe).';
COMMENT ON COLUMN public.moisture_readings.squeeze_test_drops IS 'Number of water drops from a hand squeeze test. Relevant if method is ''hand_squeeze''.';
COMMENT ON COLUMN public.moisture_readings.percentage_value IS 'Numeric moisture percentage (e.g., from a probe). Relevant if method is ''probe'' or a direct numeric reading.';
COMMENT ON COLUMN public.moisture_readings.observed_condition IS 'Textual description of observed moisture conditions (e.g., ''crumbly'', ''muddy''). Relevant for ''visual_estimate'' or as additional context.';
COMMENT ON COLUMN public.moisture_readings.notes IS 'General notes about the moisture reading.';
COMMENT ON COLUMN public.moisture_readings.reading_date IS 'Timestamp when the moisture reading was taken.';

-- Note: This script does not re-apply RLS policies.
-- Ensure your RLS policies for INSERT, SELECT, UPDATE, DELETE on moisture_readings are appropriate
-- for user_id based access and protect the new columns.
-- Example: CREATE POLICY "Enable insert for authenticated users only" ON public.moisture_readings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
-- Example: CREATE POLICY "Enable read access for own records" ON public.moisture_readings FOR SELECT TO authenticated USING (auth.uid() = user_id); 