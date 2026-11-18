-- ============================================================================
-- Finish Phase 0 canonicalization: make `frames` the single source of truth.
--
-- Adds the columns the backend/frontend/sync contracts expect, repoints the
-- AI result/queue FKs to `frames`, re-asserts media/data FKs, and versioning.
-- Safe to re-run: all statements are idempotent/conditional.
-- ============================================================================

-- 1. Extend `frames` with columns currently carried by sample_analysis_frames
--    or required by sync/versioning.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'sample_id') THEN
        ALTER TABLE public.frames
            ADD COLUMN sample_id UUID REFERENCES public.samples(id) ON DELETE CASCADE;
        COMMENT ON COLUMN public.frames.sample_id IS
            'Parent sample for the slide/frame hierarchy; mirrors sample_analysis_frames.sample_id.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'source') THEN
        ALTER TABLE public.frames
            ADD COLUMN source TEXT DEFAULT 'cloud';
        COMMENT ON COLUMN public.frames.source IS
            'Origin of the frame record: cloud or desktop; mirrors sample_analysis_frames.source.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'version') THEN
        ALTER TABLE public.frames
            ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'is_deleted') THEN
        ALTER TABLE public.frames
            ADD COLUMN is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'deleted_at') THEN
        ALTER TABLE public.frames
            ADD COLUMN deleted_at TIMESTAMPTZ NULL;
    END IF;
END $$;

-- 2. Backfill sample_id from the parent slide for existing frames.
UPDATE public.frames f
SET sample_id = s.sample_id
FROM public.slides s
WHERE f.slide_id = s.id
  AND f.sample_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_frames_sample_id ON public.frames(sample_id);
CREATE INDEX IF NOT EXISTS idx_frames_is_deleted ON public.frames(is_deleted);
CREATE INDEX IF NOT EXISTS idx_frames_version ON public.frames(version);

-- 2b. Copy any sample_analysis_frames rows added after Phase 0 into frames,
--     preserving IDs so existing media/data rows stay valid.
INSERT INTO public.frames (
    id,
    slide_id,
    sample_id,
    frame_coordinate,
    frame_number,
    depth_level,
    image_number,
    file_path,
    file_type,
    metadata,
    technician_notes,
    notes,
    source,
    created_at,
    updated_at
)
SELECT
    saf.id,
    saf.slide_id,
    saf.sample_id,
    COALESCE(saf.frame_coordinate, saf.frame_number::TEXT),
    saf.frame_number,
    saf.depth_level,
    saf.image_number,
    saf.file_path,
    saf.file_type,
    saf.metadata,
    saf.technician_notes,
    NULL,
    COALESCE(saf.source, 'desktop'),
    saf.created_at,
    COALESCE(saf.updated_at, saf.created_at, NOW())
FROM public.sample_analysis_frames saf
WHERE saf.slide_id IS NOT NULL
ON CONFLICT (id) DO NOTHING;

-- 3. Versioning/updated_at trigger for frames (same function used by other tables).
DROP TRIGGER IF EXISTS trg_ds_versioning_frames ON public.frames;
CREATE TRIGGER trg_ds_versioning_frames
    BEFORE UPDATE ON public.frames
    FOR EACH ROW EXECUTE FUNCTION public.ds_versioning_sample_analysis_frames_trigger();

-- 4. Repoint AI results / queue FKs to frames.
DO $$
BEGIN
    -- ai_analysis_results
    ALTER TABLE public.ai_analysis_results
        DROP CONSTRAINT IF EXISTS ai_analysis_results_frame_id_fkey;
    ALTER TABLE public.ai_analysis_results
        ADD CONSTRAINT ai_analysis_results_frame_id_fkey
        FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;

    -- ai_analysis_queue
    ALTER TABLE public.ai_analysis_queue
        DROP CONSTRAINT IF EXISTS ai_analysis_queue_frame_id_fkey;
    ALTER TABLE public.ai_analysis_queue
        ADD CONSTRAINT ai_analysis_queue_frame_id_fkey
        FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;
END $$;

-- 5. Re-assert media/data FKs to frames (already done by Phase 0).
ALTER TABLE public.sample_frame_media
    DROP CONSTRAINT IF EXISTS sample_frame_media_frame_id_fkey;
ALTER TABLE public.sample_frame_media
    ADD CONSTRAINT sample_frame_media_frame_id_fkey
    FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;

ALTER TABLE public.sample_frame_data
    DROP CONSTRAINT IF EXISTS sample_frame_data_frame_id_fkey;
ALTER TABLE public.sample_frame_data
    ADD CONSTRAINT sample_frame_data_frame_id_fkey
    FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;
