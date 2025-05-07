-- Add buildout_timestamp column to piles table
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'buildout_timestamp') THEN
        ALTER TABLE public.piles
        ADD COLUMN buildout_timestamp TIMESTAMPTZ NULL;
    END IF;
END$$;

-- Optional: Add a comment describing the column
COMMENT ON COLUMN public.piles.buildout_timestamp IS 'Timestamp indicating when the pile construction/assembly was completed.';