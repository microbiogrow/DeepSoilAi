-- ============================================================================
-- PHASE 4: Main Assessment Structure — 5 readings × 5 FoVs, SD, reliability
--
-- CFLP reference: Sessions 2, 4, 8
--
-- Changes:
--   1. New `assessment_pattern` Postgres enum.
--   2. New `assessment_type` Postgres enum.
--   3. New `sample_assessments` table — one assessment session per sample per type.
--   4. Extend `frames` with `reading_number`, `fov_index`, `assessment_id`.
--   5. Extend `slides` with `assessment_id` FK.
--   6. Indexes + RLS policies for all new objects.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE public.assessment_pattern AS ENUM (
        'five_face_die',      -- bacterial / protozoa count layout (CFLP §4.3)
        'swimming_lanes',     -- fungi / actinobacteria traversal (CFLP §4.4)
        'nematode_scan',      -- whole-coverslip 10× scan (CFLP §5.x)
        'custom'              -- free-form / research use
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.assessment_type AS ENUM (
        'main',             -- standard 5×5 assessment
        'bacterial_count',  -- dedicated bacterial count on five-face-of-die pattern
        'nematode_scan',    -- whole-coverslip nematode scan
        'custom'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- 2. `sample_assessments` table
--    One row per assessment session (sample × type).  The service pre-allocates
--    the expected frame count so the grid UI can show empty slots.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sample_assessments (
    id                   UUID         NOT NULL DEFAULT gen_random_uuid(),
    sample_id            UUID         NOT NULL,
    assessment_type      public.assessment_type NOT NULL DEFAULT 'main',
    pattern              public.assessment_pattern NOT NULL DEFAULT 'five_face_die',
    -- How many readings (rows) × FoVs (columns) were expected at creation time.
    -- CFLP standard = 5 × 5 = 25 frames per assessment.
    expected_readings    SMALLINT     NOT NULL DEFAULT 5 CHECK (expected_readings BETWEEN 1 AND 10),
    expected_fovs        SMALLINT     NOT NULL DEFAULT 5 CHECK (expected_fovs BETWEEN 1 AND 10),
    -- Lifecycle
    status               TEXT         NOT NULL DEFAULT 'open'
                             CHECK (status IN ('open', 'complete', 'archived')),
    completed_at         TIMESTAMPTZ  NULL,
    -- Calibration snapshot FKs (populated when the assessment is opened)
    fov_calibration_id   UUID         NULL,
    pipette_calibration_id UUID       NULL,
    -- Audit
    created_by           UUID         NOT NULL,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),

    CONSTRAINT sample_assessments_pkey PRIMARY KEY (id),
    CONSTRAINT sample_assessments_sample_id_fkey
        FOREIGN KEY (sample_id) REFERENCES public.samples(id) ON DELETE CASCADE
);

COMMENT ON TABLE public.sample_assessments IS
    'One assessment session per sample (e.g. main 5×5, bacterial count, nematode scan). '
    'Pre-allocates the expected frame grid; drives completion tracking and SD computation.';

DROP TRIGGER IF EXISTS update_sample_assessments_updated_at ON public.sample_assessments;
CREATE TRIGGER update_sample_assessments_updated_at
    BEFORE UPDATE ON public.sample_assessments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_assessments_sample_id
    ON public.sample_assessments(sample_id);
CREATE INDEX IF NOT EXISTS idx_assessments_status
    ON public.sample_assessments(status);

-- RLS
ALTER TABLE public.sample_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own sample assessments"
    ON public.sample_assessments FOR ALL
    USING (
        created_by = auth.uid()
        OR sample_id IN (SELECT id FROM public.samples WHERE user_id = auth.uid())
    );


-- ----------------------------------------------------------------------------
-- 3. Extend `frames` with CFLP reading/FoV position fields
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    -- reading_number: which of the 5 rows (readings) this frame belongs to (1..5)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'reading_number') THEN
        ALTER TABLE public.frames
            ADD COLUMN reading_number SMALLINT
                CHECK (reading_number BETWEEN 1 AND 10);
        COMMENT ON COLUMN public.frames.reading_number IS
            'CFLP reading row index (1..5 for standard assessments). NULL for unstructured captures.';
    END IF;

    -- fov_index: which FoV within that reading (1..5)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'fov_index') THEN
        ALTER TABLE public.frames
            ADD COLUMN fov_index SMALLINT
                CHECK (fov_index BETWEEN 1 AND 10);
        COMMENT ON COLUMN public.frames.fov_index IS
            'CFLP FoV column index within a reading (1..5 for standard assessments).';
    END IF;

    -- pattern: layout rule for this frame
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'pattern') THEN
        ALTER TABLE public.frames
            ADD COLUMN pattern public.assessment_pattern;
        COMMENT ON COLUMN public.frames.pattern IS
            'Layout rule used when this frame was captured (five_face_die, swimming_lanes, …).';
    END IF;

    -- assessment_id: FK back to the assessment session this frame belongs to
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'frames'
                   AND column_name = 'assessment_id') THEN
        ALTER TABLE public.frames
            ADD COLUMN assessment_id UUID
                REFERENCES public.sample_assessments(id) ON DELETE SET NULL;
        COMMENT ON COLUMN public.frames.assessment_id IS
            'Assessment session this frame was captured under. NULL for pre-Phase-4 frames.';
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_frames_assessment_id
    ON public.frames(assessment_id);
CREATE INDEX IF NOT EXISTS idx_frames_reading_fov
    ON public.frames(assessment_id, reading_number, fov_index);


-- ----------------------------------------------------------------------------
-- 4. Extend `slides` with assessment_id FK
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'slides'
                   AND column_name = 'assessment_id') THEN
        ALTER TABLE public.slides
            ADD COLUMN assessment_id UUID
                REFERENCES public.sample_assessments(id) ON DELETE SET NULL;
        COMMENT ON COLUMN public.slides.assessment_id IS
            'Assessment session this slide was prepared for. NULL for pre-Phase-4 slides.';
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_slides_assessment_id
    ON public.slides(assessment_id);


-- ----------------------------------------------------------------------------
-- 5. DB function: compute per-organism SD and reliability for an assessment
--    Returns one row per organism_type observed in the assessment.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_assessment_statistics(p_assessment_id UUID)
RETURNS TABLE (
    organism_type   TEXT,
    reading_count   INTEGER,
    total_count     BIGINT,
    mean_per_fov    NUMERIC,
    std_dev         NUMERIC,
    cv_pct          NUMERIC,    -- coefficient of variation %  (SD / mean × 100)
    reliability     TEXT        -- 'optimal' | 'acceptable' | 'unreliable'
)
LANGUAGE sql
STABLE
AS $$
    WITH frame_counts AS (
        -- Sum counts per frame for each organism type
        SELECT
            f.id                AS frame_id,
            f.reading_number,
            f.fov_index,
            fd.organism_type,
            SUM(fd.count)       AS fov_count
        FROM public.frames f
        JOIN public.sample_frame_data fd ON fd.frame_id = f.id
        WHERE f.assessment_id = p_assessment_id
          AND fd.organism_type IS NOT NULL
        GROUP BY f.id, f.reading_number, f.fov_index, fd.organism_type
    ),
    stats AS (
        SELECT
            organism_type,
            COUNT(*)            AS reading_count,
            SUM(fov_count)      AS total_count,
            AVG(fov_count)      AS mean_per_fov,
            STDDEV(fov_count)   AS std_dev
        FROM frame_counts
        GROUP BY organism_type
    )
    SELECT
        s.organism_type::TEXT,
        s.reading_count::INTEGER,
        s.total_count,
        ROUND(s.mean_per_fov, 4)                                         AS mean_per_fov,
        ROUND(COALESCE(s.std_dev, 0), 4)                                 AS std_dev,
        ROUND(
            CASE WHEN s.mean_per_fov > 0
                 THEN (COALESCE(s.std_dev, 0) / s.mean_per_fov) * 100
                 ELSE 0
            END, 2
        )                                                                AS cv_pct,
        CASE
            WHEN s.mean_per_fov = 0 THEN 'optimal'
            WHEN (COALESCE(s.std_dev, 0) / s.mean_per_fov) * 100 < 20  THEN 'optimal'
            WHEN (COALESCE(s.std_dev, 0) / s.mean_per_fov) * 100 < 50  THEN 'acceptable'
            ELSE 'unreliable'
        END                                                             AS reliability
    FROM stats s
    ORDER BY s.total_count DESC;
$$;

COMMENT ON FUNCTION public.get_assessment_statistics(UUID) IS
    'Returns per-organism mean, SD, CV% and CFLP reliability band for a given assessment. '
    'Reliability: optimal < 20% CV, acceptable < 50%, unreliable >= 50%.';
