-- ============================================================================
-- PHASE 5: Nematode scan as its own workflow (CFLP Session 5)
--
-- Goal: Distinguish a whole-coverslip 10× nematode scan from the main 5×5
-- assessment.  The scan traverses the coverslip in a serpentine pattern
-- (upper-right → down → over → up) and records per-nematode rows with
-- functional group and the magnification used for ID confirmation.
--
-- Changes:
--   1. Extend `sample_assessments` with nematode-scan fields.
--   2. Extend `sample_frame_data` with `scan_position_index` and
--      `magnification_used` so per-nematode records carry their context.
--   3. DB function: `get_nematode_scan_totals` — aggregates per-functional-
--      group counts from a nematode_scan assessment, separate from the 5×5
--      main assessment stats used by Phase 4.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend `sample_assessments` with nematode-scan specific columns
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    -- is_full_coverslip: TRUE when the scan covers the entire coverslip
    -- (per CFLP §5 guidance for the nematode workflow).
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'sample_assessments'
                     AND column_name  = 'is_full_coverslip') THEN
        ALTER TABLE public.sample_assessments
            ADD COLUMN is_full_coverslip BOOLEAN NOT NULL DEFAULT FALSE;
        COMMENT ON COLUMN public.sample_assessments.is_full_coverslip IS
            'TRUE when the nematode scan covers the entire coverslip (CFLP §5 standard).';
    END IF;

    -- scan_magnification: objective magnification used for the whole-slide scan
    -- (10× for standard CFLP nematode scan; 40× may be used for ID confirmation).
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'sample_assessments'
                     AND column_name  = 'scan_magnification') THEN
        ALTER TABLE public.sample_assessments
            ADD COLUMN scan_magnification SMALLINT
                CHECK (scan_magnification IN (4, 10, 20, 40, 60, 100));
        COMMENT ON COLUMN public.sample_assessments.scan_magnification IS
            'Objective magnification used for the coverslip scan (CFLP §5: standard = 10×).';
    END IF;

    -- scan_lanes: number of serpentine lanes traversed across the coverslip.
    -- NULL = not a nematode scan assessment.
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'sample_assessments'
                     AND column_name  = 'scan_lanes') THEN
        ALTER TABLE public.sample_assessments
            ADD COLUMN scan_lanes SMALLINT;
        COMMENT ON COLUMN public.sample_assessments.scan_lanes IS
            'Number of serpentine lanes counted across the coverslip during a nematode scan.';
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Extend `sample_frame_data` with nematode-scan position and ID fields
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    -- scan_position_index: serpentine position number within the nematode scan
    -- (increments for each lane step: 1 = start at upper-right, counts up).
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'sample_frame_data'
                     AND column_name  = 'scan_position_index') THEN
        ALTER TABLE public.sample_frame_data
            ADD COLUMN scan_position_index INTEGER;
        COMMENT ON COLUMN public.sample_frame_data.scan_position_index IS
            'Sequential serpentine position within a nematode scan '
            '(1 = upper-right start; increments per lane step). '
            'NULL for frames from non-nematode-scan assessments.';
    END IF;

    -- magnification_used: the objective used to make the ID at this observation.
    -- Nematode scans begin at 10× but switch to 40× to confirm functional group.
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'sample_frame_data'
                     AND column_name  = 'magnification_used') THEN
        ALTER TABLE public.sample_frame_data
            ADD COLUMN magnification_used SMALLINT
                CHECK (magnification_used IN (4, 10, 20, 40, 60, 100));
        COMMENT ON COLUMN public.sample_frame_data.magnification_used IS
            'Objective magnification used to identify this organism '
            '(e.g. 40× for nematode functional-group confirmation).';
    END IF;
END $$;

-- Index to support "all nematode records in a scan" queries efficiently
CREATE INDEX IF NOT EXISTS idx_frame_data_scan_position
    ON public.sample_frame_data(scan_position_index)
    WHERE scan_position_index IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. DB function: aggregate per-functional-group nematode totals for a scan
--    Returns one row per nematode functional group observed.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_nematode_scan_totals(p_assessment_id UUID)
RETURNS TABLE (
    functional_group   TEXT,
    total_count        BIGINT,
    frames_observed    INTEGER,
    pct_of_total       NUMERIC   -- proportion of all nematodes in the scan
)
LANGUAGE sql
STABLE
AS $$
    WITH raw AS (
        SELECT
            fd.organism_type::TEXT   AS functional_group,
            SUM(fd.count)            AS grp_count,
            COUNT(DISTINCT fd.frame_id) AS frames_observed
        FROM public.frames f
        JOIN public.sample_frame_data fd ON fd.frame_id = f.id
        WHERE f.assessment_id = p_assessment_id
          AND fd.organism_type::TEXT LIKE 'nematode_%'
        GROUP BY fd.organism_type
    ),
    totals AS (
        SELECT SUM(grp_count) AS grand_total FROM raw
    )
    SELECT
        r.functional_group,
        r.grp_count                                             AS total_count,
        r.frames_observed::INTEGER,
        ROUND(
            CASE WHEN t.grand_total > 0
                 THEN (r.grp_count::NUMERIC / t.grand_total) * 100
                 ELSE 0
            END,
        2)                                                      AS pct_of_total
    FROM raw r, totals t
    ORDER BY r.grp_count DESC;
$$;

COMMENT ON FUNCTION public.get_nematode_scan_totals(UUID) IS
    'Aggregates nematode counts by functional group for a nematode_scan assessment. '
    'Returns totals, frames observed, and percentage of all nematodes counted in the scan.';
