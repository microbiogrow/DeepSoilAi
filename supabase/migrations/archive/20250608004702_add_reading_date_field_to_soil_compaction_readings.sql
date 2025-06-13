-- Migration: add_reading_date_to_soil_compaction_readings
-- Description: Adds the reading_date column.

ALTER TABLE public.soil_compaction_readings
ADD COLUMN reading_date TIMESTAMPTZ NOT NULL DEFAULT NOW(); -- Added DEFAULT NOW()

-- Optional: Add a comment
COMMENT ON COLUMN public.soil_compaction_readings.reading_date IS 'The date and time when the compaction reading was taken.';