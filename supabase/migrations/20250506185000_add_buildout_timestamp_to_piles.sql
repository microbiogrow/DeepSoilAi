-- Add buildout_timestamp column to piles table
ALTER TABLE public.piles
ADD COLUMN buildout_timestamp TIMESTAMPTZ NULL;

-- Optional: Add a comment describing the column
COMMENT ON COLUMN public.piles.buildout_timestamp IS 'Timestamp indicating when the pile construction/assembly was completed.';