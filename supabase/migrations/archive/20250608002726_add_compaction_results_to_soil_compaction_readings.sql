-- Migration: add_compaction_results_to_soil_compaction_readings
-- Description: Adds the compaction_results column to store detailed compaction measurements.

ALTER TABLE public.soil_compaction_readings
ADD COLUMN compaction_results JSONB NULL;

-- Optional: Add a comment to the column for clarity
COMMENT ON COLUMN public.soil_compaction_readings.compaction_results IS 'Stores an array of compaction measurement objects, e.g., [{depth: 10, pressure: 300}, {depth: 20, pressure: 450}]';