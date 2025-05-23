-- Update 'plantings' table to use TIMESTAMPTZ for date columns
-- This migration changes the data type of date_planted, expected_harvest_date,
-- and actual_harvest_date columns in the 'plantings' table to TIMESTAMPTZ.
-- TIMESTAMPTZ stores the timestamp with time zone information, which is crucial
-- for applications that handle users across different time zones.

-- Alter the data type of 'date_planted' to TIMESTAMPTZ
ALTER TABLE public.plantings
ALTER COLUMN date_planted TYPE TIMESTAMPTZ USING date_planted::TIMESTAMPTZ;

-- Alter the data type of 'expected_harvest_date' to TIMESTAMPTZ
ALTER TABLE public.plantings
ALTER COLUMN expected_harvest_date TYPE TIMESTAMPTZ USING expected_harvest_date::TIMESTAMPTZ;

-- Alter the data type of 'actual_harvest_date' to TIMESTAMPTZ
ALTER TABLE public.plantings
ALTER COLUMN actual_harvest_date TYPE TIMESTAMPTZ USING actual_harvest_date::TIMESTAMPTZ;

-- It's good practice to add comments explaining the changes.
-- This helps in understanding the migration history and the reasons behind schema modifications. 