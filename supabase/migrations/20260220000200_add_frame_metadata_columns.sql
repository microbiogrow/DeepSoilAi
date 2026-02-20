-- ============================================================================
-- ADD DESKTOP-SPECIFIC COLUMNS TO SAMPLE_ANALYSIS_FRAMES
-- ============================================================================
-- Desktop app sends depth_level and image_number as top-level fields
-- These were previously stored in metadata JSONB, making queries inefficient
-- This migration promotes them to indexed columns for better performance

DO $$
BEGIN
    -- Add depth_level column (Z-axis depth: 0, 1, 2...)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'sample_analysis_frames' 
                   AND column_name = 'depth_level') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN depth_level INTEGER;
        
        COMMENT ON COLUMN public.sample_analysis_frames.depth_level IS 'Z-axis depth level for multi-depth imaging (0=surface, 1=deeper, etc.)';
    END IF;
    
    -- Add image_number column (sequential image at same position/depth)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'sample_analysis_frames' 
                   AND column_name = 'image_number') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN image_number INTEGER;
        
        COMMENT ON COLUMN public.sample_analysis_frames.image_number IS 'Sequential image number at this grid position and depth';
    END IF;
    
    -- Add file_path column (desktop local path, for reference)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'sample_analysis_frames' 
                   AND column_name = 'file_path') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN file_path TEXT;
        
        COMMENT ON COLUMN public.sample_analysis_frames.file_path IS 'Original desktop file path (for reference, actual media in Supabase Storage)';
    END IF;
    
    -- Add file_type column (image or video)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_schema = 'public' 
                   AND table_name = 'sample_analysis_frames' 
                   AND column_name = 'file_type') THEN
        ALTER TABLE public.sample_analysis_frames ADD COLUMN file_type TEXT 
            CHECK (file_type IN ('image', 'video'));
        
        COMMENT ON COLUMN public.sample_analysis_frames.file_type IS 'Type of media file: image or video';
    END IF;
END $$;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_frames_depth_level 
    ON public.sample_analysis_frames(depth_level);
    
CREATE INDEX IF NOT EXISTS idx_frames_image_number 
    ON public.sample_analysis_frames(image_number);
    
CREATE INDEX IF NOT EXISTS idx_frames_slide_depth 
    ON public.sample_analysis_frames(slide_id, depth_level);

COMMENT ON INDEX idx_frames_depth_level IS 'Query frames by depth level';
COMMENT ON INDEX idx_frames_image_number IS 'Query frames by image sequence';
COMMENT ON INDEX idx_frames_slide_depth IS 'Query all frames at a specific depth on a slide';

-- ============================================================================
-- MIGRATE EXISTING DATA FROM METADATA JSONB TO NEW COLUMNS
-- ============================================================================
-- Move data from metadata.depth_level and metadata.image_number to top-level columns

UPDATE public.sample_analysis_frames
SET 
    depth_level = CAST(metadata->>'depth_level' AS INTEGER),
    image_number = CAST(metadata->>'image_number' AS INTEGER),
    file_path = metadata->>'file_path',
    file_type = metadata->>'file_type'
WHERE metadata IS NOT NULL 
  AND (
    metadata ? 'depth_level' 
    OR metadata ? 'image_number'
    OR metadata ? 'file_path'
    OR metadata ? 'file_type'
  );

-- Note: We intentionally leave the data in metadata for backward compatibility
-- It will be cleaned up in a future migration once all code is updated
