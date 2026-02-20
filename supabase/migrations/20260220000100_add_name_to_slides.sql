-- ============================================================================
-- ADD NAME COLUMN TO SLIDES TABLE
-- ============================================================================
-- Desktop app sends a 'name' field for slides that needs to be persisted
-- as a top-level column (not just in metadata JSONB)

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'slides' 
                   AND column_name = 'name') THEN
        ALTER TABLE public.slides ADD COLUMN name TEXT;
        
        -- Add index for faster name-based searches
        CREATE INDEX idx_slides_name ON public.slides(name);
        
        COMMENT ON COLUMN public.slides.name IS 'Human-readable name for the slide, typically from desktop microscope system';
    END IF;
END $$;

-- Migrate existing name values from metadata JSONB to the new column
UPDATE public.slides
SET name = (metadata->>'name')
WHERE metadata ? 'name' 
  AND (name IS NULL OR name = '');
