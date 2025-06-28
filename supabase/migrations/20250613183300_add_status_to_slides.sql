-- Step 1: Add the 'status' column to the 'slides' table if it doesn't exist.
-- The IF NOT EXISTS clause makes the script safe to re-run.
ALTER TABLE public.slides
ADD COLUMN IF NOT EXISTS status TEXT;

-- Step 2: Set the default value for the new 'status' column.
-- This ensures all future slides get the 'draft' status automatically.
ALTER TABLE public.slides
ALTER COLUMN status SET DEFAULT 'draft';

-- Step 3: Backfill the 'status' for all existing slides that currently have a NULL status.
-- This corrects any slides that were created before this fix.
UPDATE public.slides
SET status = 'draft'
WHERE status IS NULL;

-- Step 4: Make the 'status' column non-nullable to enforce the constraint.
-- This prevents any future inserts from creating a slide without a status.
ALTER TABLE public.slides
ALTER COLUMN status SET NOT NULL; 