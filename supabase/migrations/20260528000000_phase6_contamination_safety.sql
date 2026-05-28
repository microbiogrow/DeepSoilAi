-- ============================================================================
-- PHASE 6: Contamination flags, lab safety, and disposal (CFLP Session 7)
--
-- Goal: Make the platform "safety-aware" per CFLP §11.7–11.8 guidance.
--
-- Science background (CFLP §11.8 + Appendix D.4):
--   Disease-causing / anaerobic indicators:
--     spirilla, spirochetes, vibrio, encapsulated diplococci
--   Anaerobic condition indicators (low oxygen):
--     ciliates (when abundant), lactobacillus morphotype,
--     streptococci, staphylococci, streptobacilli
--   Foreign-bioregion risk:
--     samples from outside the lab's home territory (§11.7)
--   Toxin / heavy metal / radioactive risk:
--     return or dispose per local regulations; CLT may NOT advise remediation
--
-- Changes:
--   1. New `disposal_status` enum.
--   2. Extend `samples` with `contamination_flags jsonb` and `disposal_status`.
--   3. DB function `derive_contamination_flags(p_sample_id UUID)` — reads
--      observed organisms from sample_frame_data, applies CFLP thresholds,
--      returns a structured flags document and recommended client language.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. disposal_status enum
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'disposal_status') THEN
        CREATE TYPE public.disposal_status AS ENUM (
            'pending',          -- no disposal decision yet
            'autoclaved',       -- autoclaved per CFLP §11.8
            'returned',         -- sample returned to client
            'sanitary_disposal' -- landfill / sanitary disposal per local law
        );
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Extend `samples` with contamination + disposal columns
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    -- contamination_flags: structured JSONB document (see derive_contamination_flags)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'contamination_flags') THEN
        ALTER TABLE public.samples
            ADD COLUMN contamination_flags JSONB;
        COMMENT ON COLUMN public.samples.contamination_flags IS
            'CFLP §11.8 contamination risk flags. '
            'Structure: { anaerobic_indicators: bool, suspected_pathogens: bool, '
            'toxin_concern: bool, radioactive_concern: bool, foreign_bioregion: bool, '
            'elevated_ciliates: bool, derived_at: timestamptz, '
            'triggering_organisms: string[], severity: "none"|"caution"|"alert" }';
    END IF;

    -- disposal_status: what happened to the physical sample
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'disposal_status') THEN
        ALTER TABLE public.samples
            ADD COLUMN disposal_status public.disposal_status
                NOT NULL DEFAULT 'pending';
        COMMENT ON COLUMN public.samples.disposal_status IS
            'Physical sample disposal state per CFLP §11.8.';
    END IF;

    -- disposal_notes: free text for local regulation details or client comms
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'disposal_notes') THEN
        ALTER TABLE public.samples
            ADD COLUMN disposal_notes TEXT;
        COMMENT ON COLUMN public.samples.disposal_notes IS
            'Free-text notes on disposal method, local regulation reference, '
            'or client notification details.';
    END IF;

    -- foreign_bioregion: manually flagged during sample intake
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'foreign_bioregion') THEN
        ALTER TABLE public.samples
            ADD COLUMN foreign_bioregion BOOLEAN NOT NULL DEFAULT FALSE;
        COMMENT ON COLUMN public.samples.foreign_bioregion IS
            'TRUE when the sample originates from outside the lab''s home territory '
            '(CFLP §11.7). Triggers the foreign-bioregion contamination flag.';
    END IF;

    -- toxin_concern / radioactive_concern: manually flagged during intake
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'toxin_concern') THEN
        ALTER TABLE public.samples
            ADD COLUMN toxin_concern BOOLEAN NOT NULL DEFAULT FALSE;
        COMMENT ON COLUMN public.samples.toxin_concern IS
            'Manually set TRUE if heavy metals, industrial toxins, or pesticide '
            'contamination is suspected (CFLP §11.8). CLT may NOT advise remediation.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public'
                     AND table_name   = 'samples'
                     AND column_name  = 'radioactive_concern') THEN
        ALTER TABLE public.samples
            ADD COLUMN radioactive_concern BOOLEAN NOT NULL DEFAULT FALSE;
        COMMENT ON COLUMN public.samples.radioactive_concern IS
            'Manually set TRUE if radioactive contamination is suspected (CFLP §11.8). '
            'Return sample or dispose per local regulations.';
    END IF;
END $$;

-- Index for quickly finding samples that have active contamination flags
CREATE INDEX IF NOT EXISTS idx_samples_contamination_flags
    ON public.samples USING GIN (contamination_flags)
    WHERE contamination_flags IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_samples_disposal_status
    ON public.samples(disposal_status)
    WHERE disposal_status != 'pending';

-- ----------------------------------------------------------------------------
-- 3. DB function: derive contamination flags from observed organisms
--
--    CFLP §11.8 + Appendix D.4 organism → risk mapping:
--
--    Disease-causing / anaerobic indicators (trigger suspected_pathogens = true):
--      bacteria morphotype approximations stored as organism qualitative notes —
--      we detect them by organism_type 'bacteria' + qualitative_notes ILIKE pattern.
--
--    Anaerobic indicators (trigger anaerobic_indicators = true):
--      - Elevated ciliates: ciliate count in any single frame > CILIATE_THRESHOLD (5)
--      - Any organism_type containing 'ciliate' where sum > CILIATE_SUM_THRESHOLD
--
--    NOTE: CFLP names specific bacterial morphotypes (spirilla, spirochetes,
--    vibrio, encapsulated diplococci) that are visually identified at the
--    microscope.  These are NOT separate enum values in organism_type because
--    the Phase 3 taxonomy grouped all bacteria as 'bacteria'.  This function
--    therefore inspects `qualitative_notes` for the morphotype keyword.
--    A future phase may add explicit enum values for these shapes.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.derive_contamination_flags(p_sample_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_sample           RECORD;
    v_frames           RECORD;

    -- Organism totals from all frames for this sample
    v_ciliate_max      INTEGER := 0;
    v_ciliate_total    BIGINT  := 0;
    v_pathogen_notes   TEXT[]  := ARRAY[]::TEXT[];

    -- Detection thresholds (CFLP-informed; adjustable)
    CILIATE_FRAME_THRESHOLD CONSTANT INTEGER := 5;  -- ciliates per single frame
    CILIATE_TOTAL_THRESHOLD CONSTANT INTEGER := 10; -- ciliates across assessment

    -- Flag booleans
    v_anaerobic_indicators  BOOLEAN := FALSE;
    v_suspected_pathogens   BOOLEAN := FALSE;
    v_elevated_ciliates     BOOLEAN := FALSE;
    v_foreign_bioregion     BOOLEAN;
    v_toxin_concern         BOOLEAN;
    v_radioactive_concern   BOOLEAN;
    v_triggering            TEXT[]  := ARRAY[]::TEXT[];
    v_severity              TEXT;
BEGIN
    -- Fetch static intake flags from the samples row
    SELECT foreign_bioregion, toxin_concern, radioactive_concern
    INTO v_sample
    FROM public.samples
    WHERE id = p_sample_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'Sample not found');
    END IF;

    v_foreign_bioregion   := COALESCE(v_sample.foreign_bioregion, FALSE);
    v_toxin_concern       := COALESCE(v_sample.toxin_concern, FALSE);
    v_radioactive_concern := COALESCE(v_sample.radioactive_concern, FALSE);

    -- -----------------------------------------------------------------------
    -- Scan all frame_data rows linked to this sample via frames → slides
    -- -----------------------------------------------------------------------
    FOR v_frames IN
        SELECT
            fd.organism_type::TEXT,
            fd.count,
            fd.qualitative_notes
        FROM public.sample_frame_data fd
        JOIN public.frames f          ON f.id = fd.frame_id
        JOIN public.slides s          ON s.id = f.slide_id
        WHERE s.sample_id = p_sample_id
    LOOP
        -- ---- Ciliate accumulation (anaerobic indicator per CFLP §11.8) ----
        IF v_frames.organism_type ILIKE '%ciliate%' THEN
            v_ciliate_total := v_ciliate_total + COALESCE(v_frames.count, 1);
            IF COALESCE(v_frames.count, 1) > v_ciliate_max THEN
                v_ciliate_max := COALESCE(v_frames.count, 1);
            END IF;
        END IF;

        -- ---- Pathogen morphotype detection in qualitative_notes -----------
        -- CFLP §D.4: spirilla, spirochetes, vibrio, encapsulated diplococci
        IF v_frames.qualitative_notes IS NOT NULL
           AND v_frames.organism_type ILIKE '%bacteri%' THEN
            IF v_frames.qualitative_notes ILIKE '%spirill%'
               OR v_frames.qualitative_notes ILIKE '%spirochet%'
               OR v_frames.qualitative_notes ILIKE '%vibrio%'
               OR v_frames.qualitative_notes ILIKE '%encapsulated%' THEN
                v_suspected_pathogens := TRUE;
                v_pathogen_notes := array_append(v_pathogen_notes,
                    COALESCE(v_frames.qualitative_notes, ''));
            END IF;
        END IF;
    END LOOP;

    -- Evaluate ciliate thresholds
    IF v_ciliate_max >= CILIATE_FRAME_THRESHOLD
       OR v_ciliate_total >= CILIATE_TOTAL_THRESHOLD THEN
        v_elevated_ciliates    := TRUE;
        v_anaerobic_indicators := TRUE;
    END IF;

    -- Spirilla/spirochetes/vibrio also count as anaerobic indicators (CFLP §11.8)
    IF v_suspected_pathogens THEN
        v_anaerobic_indicators := TRUE;
    END IF;

    -- Build triggering organism list for display
    IF v_elevated_ciliates THEN
        v_triggering := array_append(v_triggering,
            FORMAT('ciliates (total: %s, max per frame: %s)',
                   v_ciliate_total, v_ciliate_max));
    END IF;
    IF array_length(v_pathogen_notes, 1) > 0 THEN
        v_triggering := array_append(v_triggering,
            FORMAT('pathogen morphotypes noted in observations (%s observation(s))',
                   array_length(v_pathogen_notes, 1)));
    END IF;
    IF v_foreign_bioregion THEN
        v_triggering := array_append(v_triggering, 'foreign bioregion origin');
    END IF;
    IF v_toxin_concern THEN
        v_triggering := array_append(v_triggering, 'manual toxin/heavy-metal flag');
    END IF;
    IF v_radioactive_concern THEN
        v_triggering := array_append(v_triggering, 'manual radioactivity flag');
    END IF;

    -- Severity: alert > caution > none
    IF v_suspected_pathogens OR v_toxin_concern OR v_radioactive_concern OR v_foreign_bioregion THEN
        v_severity := 'alert';
    ELSIF v_elevated_ciliates OR v_anaerobic_indicators THEN
        v_severity := 'caution';
    ELSE
        v_severity := 'none';
    END IF;

    RETURN jsonb_build_object(
        'anaerobic_indicators',  v_anaerobic_indicators,
        'suspected_pathogens',   v_suspected_pathogens,
        'elevated_ciliates',     v_elevated_ciliates,
        'foreign_bioregion',     v_foreign_bioregion,
        'toxin_concern',         v_toxin_concern,
        'radioactive_concern',   v_radioactive_concern,
        'triggering_organisms',  to_jsonb(v_triggering),
        'severity',              v_severity,
        'derived_at',            now()
    );
END;
$$;

COMMENT ON FUNCTION public.derive_contamination_flags(UUID) IS
    'CFLP §11.8: Reads all frame_data for a sample, detects anaerobic indicators '
    '(elevated ciliates, spirilla/spirochete/vibrio notes), and merges with intake '
    'flags (foreign_bioregion, toxin_concern, radioactive_concern). '
    'Returns a JSONB document with severity: none|caution|alert.';
