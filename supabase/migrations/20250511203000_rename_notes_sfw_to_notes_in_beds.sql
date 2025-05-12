-- Migration to rename the 'notes_sfw' column to 'notes' in the 'public.beds' table.
-- This aligns the database schema with potential application code expectations for a general notes field.

ALTER TABLE public.beds
RENAME COLUMN notes_sfw TO notes;

-- Optional: Add a comment to the renamed column for clarity in database documentation.
-- Adjust or remove this comment based on your team's documentation practices.
COMMENT ON COLUMN public.beds.notes IS 'General notes for the bed, previously named notes_sfw.'; 