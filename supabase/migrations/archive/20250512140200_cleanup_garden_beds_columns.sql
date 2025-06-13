-- Migration: Clean up garden_beds table columns
-- Why: Remove redundant 'units' and legacy 'notes_sfw' columns, standardizing on 'unit' and 'notes'
-- How: Drops the 'units' and 'notes_sfw' columns
-- Timestamp: 20250512140200 (sequential, 2025)

-- Drop the redundant 'units' column (keeping 'unit')
ALTER TABLE public.garden_beds
DROP COLUMN IF EXISTS units;

-- Drop the 'notes_sfw' column (standardizing on 'notes')
ALTER TABLE public.garden_beds
DROP COLUMN IF EXISTS notes_sfw;

-- Optional: Add comments to clarify remaining columns
-- COMMENT ON COLUMN public.garden_beds.unit IS 'Unit for length, width, depth (e.g., feet, meters).';
-- COMMENT ON COLUMN public.garden_beds.notes IS 'General notes for the garden bed.'; 