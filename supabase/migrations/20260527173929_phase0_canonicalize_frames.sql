-- ============================================================================
-- PHASE 0: Canonicalize the `frames` table as the single source of truth
-- for microscope frame records in the slides → frames hierarchy.
--
-- Context
-- -------
-- Two parallel frame tables exist in the schema:
--
--   • `frames`                – created in 20250613182800; simpler schema;
--                               `sample_frame_media.frame_id` already points here.
--   • `sample_analysis_frames` – the working table used by the backend service;
--                               richest schema (depth_level, image_number, etc.).
--
-- Strategy: promote `frames` to hold all columns from `sample_analysis_frames`,
-- backfill existing rows (preserving IDs so media FKs remain valid), update the
-- backend service to query `frames`, and soft-deprecate `sample_analysis_frames`.
--
-- Hierarchy after this migration:
--   samples → slides → frames → sample_frame_media
--                             → sample_frame_data
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTEND `frames` with every column that `sample_analysis_frames` carries
--    beyond the original simple schema.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    -- frame_number: sequential position on the slide (used by legacy API)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'frame_number') THEN
        ALTER TABLE public.frames ADD COLUMN frame_number INTEGER;
        COMMENT ON COLUMN public.frames.frame_number IS 'Sequential frame number within the slide (legacy field; prefer frame_coordinate for new work)';
    END IF;

    -- depth_level: Z-axis stack position (0 = surface)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'depth_level') THEN
        ALTER TABLE public.frames ADD COLUMN depth_level INTEGER;
        COMMENT ON COLUMN public.frames.depth_level IS 'Z-axis depth level for multi-depth imaging (0 = surface, 1 = deeper, …)';
    END IF;

    -- image_number: sequential capture at the same position + depth
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'image_number') THEN
        ALTER TABLE public.frames ADD COLUMN image_number INTEGER;
        COMMENT ON COLUMN public.frames.image_number IS 'Sequential image number at this grid position and depth';
    END IF;

    -- file_path: original local path from desktop (reference only)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'file_path') THEN
        ALTER TABLE public.frames ADD COLUMN file_path TEXT;
        COMMENT ON COLUMN public.frames.file_path IS 'Original desktop file path (reference only; actual media lives in Supabase Storage)';
    END IF;

    -- file_type: image or video
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'file_type') THEN
        ALTER TABLE public.frames ADD COLUMN file_type TEXT
            CHECK (file_type IN ('image', 'video'));
        COMMENT ON COLUMN public.frames.file_type IS 'Type of media file: image or video';
    END IF;

    -- metadata: arbitrary JSON from desktop (equipment settings, MicroscopeSettings, etc.)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'metadata') THEN
        ALTER TABLE public.frames ADD COLUMN metadata JSONB;
        COMMENT ON COLUMN public.frames.metadata IS 'Arbitrary JSON payload from the desktop capture session (MicroscopeSettings, equipment, etc.)';
    END IF;

    -- technician_notes: free-text notes entered by the CLT at capture time
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'technician_notes') THEN
        ALTER TABLE public.frames ADD COLUMN technician_notes TEXT;
        COMMENT ON COLUMN public.frames.technician_notes IS 'Free-text notes entered by the lab technician during capture';
    END IF;

    -- updated_at: standard audit column
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'updated_at') THEN
        ALTER TABLE public.frames ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW();
        COMMENT ON COLUMN public.frames.updated_at IS 'Timestamp of last update';
    END IF;
END $$;

-- Attach the shared updated_at trigger (function already exists from baseline migration)
DROP TRIGGER IF EXISTS update_frames_updated_at ON public.frames;
CREATE TRIGGER update_frames_updated_at
    BEFORE UPDATE ON public.frames
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes that mirror what sample_analysis_frames already has
CREATE INDEX IF NOT EXISTS idx_frames_depth_level    ON public.frames(depth_level);
CREATE INDEX IF NOT EXISTS idx_frames_image_number   ON public.frames(image_number);
CREATE INDEX IF NOT EXISTS idx_frames_slide_depth    ON public.frames(slide_id, depth_level);
CREATE INDEX IF NOT EXISTS idx_frames_slide_id       ON public.frames(slide_id);


-- ----------------------------------------------------------------------------
-- 2. BACKFILL: copy all sample_analysis_frames rows that have a slide_id
--    into `frames`, preserving the original UUID so that any existing
--    sample_frame_data or sample_frame_media rows linked by frame_id remain valid.
-- ----------------------------------------------------------------------------
INSERT INTO public.frames (
    id,
    slide_id,
    frame_coordinate,
    frame_number,
    depth_level,
    image_number,
    file_path,
    file_type,
    metadata,
    technician_notes,
    notes,
    created_at,
    updated_at
)
SELECT
    saf.id,
    saf.slide_id,
    COALESCE(saf.frame_coordinate, saf.frame_number::TEXT),  -- use frame_number as fallback coordinate
    saf.frame_number,
    saf.depth_level,
    saf.image_number,
    saf.file_path,
    saf.file_type,
    saf.metadata,
    saf.technician_notes,
    NULL,                        -- notes (not present on sample_analysis_frames)
    saf.created_at,
    COALESCE(saf.updated_at, saf.created_at, NOW())
FROM public.sample_analysis_frames AS saf
WHERE saf.slide_id IS NOT NULL
ON CONFLICT (id) DO NOTHING;   -- safe to re-run; skip if already backfilled


-- ----------------------------------------------------------------------------
-- 3. BACKFILL: rows in sample_analysis_frames that have NO slide_id.
--    For each such row, find (or create) a slide for the parent sample,
--    then insert a matching frames row.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    rec RECORD;
    v_slide_id UUID;
    v_max_slide_number INTEGER;
BEGIN
    FOR rec IN
        SELECT saf.*
        FROM public.sample_analysis_frames saf
        WHERE saf.slide_id IS NULL
        ORDER BY saf.sample_id, saf.created_at
    LOOP
        -- Try to find an existing slide for this sample
        SELECT id INTO v_slide_id
        FROM public.slides
        WHERE sample_id = rec.sample_id
        ORDER BY slide_number ASC
        LIMIT 1;

        IF v_slide_id IS NULL THEN
            -- No slide exists; create slide #1 for the sample
            INSERT INTO public.slides (sample_id, slide_number, notes, created_at)
            VALUES (rec.sample_id, 1, 'Auto-created during Phase 0 frame consolidation', NOW())
            RETURNING id INTO v_slide_id;
        END IF;

        -- Insert the frame, preserving its original ID
        INSERT INTO public.frames (
            id,
            slide_id,
            frame_coordinate,
            frame_number,
            depth_level,
            image_number,
            file_path,
            file_type,
            metadata,
            technician_notes,
            created_at,
            updated_at
        )
        VALUES (
            rec.id,
            v_slide_id,
            COALESCE(rec.frame_coordinate, rec.frame_number::TEXT),
            rec.frame_number,
            rec.depth_level,
            rec.image_number,
            rec.file_path,
            rec.file_type,
            rec.metadata,
            rec.technician_notes,
            rec.created_at,
            COALESCE(rec.updated_at, rec.created_at, NOW())
        )
        ON CONFLICT (id) DO NOTHING;

        -- Stamp the slide_id back onto the legacy row for traceability
        UPDATE public.sample_analysis_frames
        SET slide_id = v_slide_id
        WHERE id = rec.id;
    END LOOP;
END $$;


-- ----------------------------------------------------------------------------
-- 4. RE-POINT sample_frame_data → frames (if it currently points to
--    sample_analysis_frames). The IDs are preserved so no data changes.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    -- Check if sample_frame_data.frame_id currently references sample_analysis_frames
    IF EXISTS (
        SELECT 1
        FROM information_schema.referential_constraints rc
        JOIN information_schema.key_column_usage kcu
            ON rc.constraint_name = kcu.constraint_name
        WHERE kcu.table_name = 'sample_frame_data'
          AND kcu.column_name = 'frame_id'
          AND rc.unique_constraint_name IN (
              SELECT constraint_name FROM information_schema.table_constraints
              WHERE table_name = 'sample_analysis_frames' AND constraint_type = 'PRIMARY KEY'
          )
    ) THEN
        ALTER TABLE public.sample_frame_data
            DROP CONSTRAINT IF EXISTS sample_frame_data_frame_id_fkey;

        ALTER TABLE public.sample_frame_data
            ADD CONSTRAINT sample_frame_data_frame_id_fkey
            FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;
    END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 5. SOFT-DEPRECATE sample_analysis_frames — add a comment and a flag column.
--    Do NOT drop the table yet; it remains readable as an audit trail.
-- ----------------------------------------------------------------------------
COMMENT ON TABLE public.sample_analysis_frames IS
    '[DEPRECATED — Phase 0] Data migrated to the `frames` table. '
    'This table is retained as a read-only audit trail and will be dropped '
    'in a future cleanup migration once all services confirm they query `frames`.';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'sample_analysis_frames'
                   AND column_name = 'migrated_to_frames') THEN
        ALTER TABLE public.sample_analysis_frames
            ADD COLUMN migrated_to_frames BOOLEAN DEFAULT TRUE;
        COMMENT ON COLUMN public.sample_analysis_frames.migrated_to_frames IS
            'Set to TRUE once the row was copied to the canonical `frames` table (Phase 0 migration).';
    END IF;
END $$;

UPDATE public.sample_analysis_frames SET migrated_to_frames = TRUE;


-- ----------------------------------------------------------------------------
-- 6. Ensure sample_frame_media.frame_id FK is pointing at `frames`.
--    The 20250613182800 migration already did this, but we re-assert here
--    to make the canonical state explicit and safe to re-run.
-- ----------------------------------------------------------------------------
ALTER TABLE public.sample_frame_media
    DROP CONSTRAINT IF EXISTS sample_frame_media_frame_id_fkey;

ALTER TABLE public.sample_frame_media
    ADD CONSTRAINT sample_frame_media_frame_id_fkey
    FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;
