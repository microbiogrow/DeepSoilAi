-- Migration: Remove redundant notes_sfw column from plantings
-- Why: Standardizing on the 'notes' column for all planting notes
-- How: Drops the notes_sfw column IF IT EXISTS
-- Timestamp: 20250512140100 (sequential, 2025)

ALTER TABLE public.plantings
DROP COLUMN IF EXISTS notes_sfw;

-- Add a comment to clarify the purpose of the remaining 'notes' column.
COMMENT ON COLUMN public.plantings.notes IS 'General notes for the planting, including SFW observations.'; 