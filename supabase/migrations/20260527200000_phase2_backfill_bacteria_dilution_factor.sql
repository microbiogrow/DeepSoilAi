-- ============================================================================
-- PHASE 2 BACKFILL: Migrate legacy bacteria_dilution_factor → sample_dilutions
-- ============================================================================
--
-- Before Phase 2, dilution information was stored as a raw integer on
-- sample_frame_data.bacteria_dilution_factor (e.g. 10 meaning 1:10).
-- Phase 2 introduced the sample_dilutions table with proper numerator/denominator
-- and auditability.
--
-- This migration:
--   1. Creates a sample_dilutions row (1:N) for every distinct
--      (sample_id, bacteria_dilution_factor) pair found in existing data.
--      The label follows the pattern "LEGACY_1:<factor>" so it is clearly
--      identifiable and won't collide with user-created dilutions.
--   2. Updates slides.dilution_id to point to the newly created row when the
--      slide's frames all share the same bacteria_dilution_factor value.
--      Slides whose frames have mixed or null factors are left with dilution_id = NULL
--      (safe — the old value is still readable from sample_frame_data).
--   3. Is fully idempotent: runs cleanly on a DB that has already been migrated
--      or on a DB that has no legacy data.
--
-- NOTE: bacteria_dilution_factor is NOT dropped here for backward compatibility.
-- It remains on sample_frame_data as a read-only legacy column.
-- ============================================================================

DO $$
DECLARE
  rec RECORD;
  new_dilution_id UUID;
  slide_rec RECORD;
  factor_val INTEGER;
  mixed_factors BOOLEAN;
BEGIN

  -- ----------------------------------------------------------------
  -- Step 1: For each (sample_id, bacteria_dilution_factor) pair that
  --         exists in sample_frame_data (via frames → slides), create
  --         a sample_dilutions row if one doesn't already exist.
  -- ----------------------------------------------------------------
  FOR rec IN
    SELECT DISTINCT
      s.sample_id,
      sfd.bacteria_dilution_factor AS factor
    FROM sample_frame_data sfd
    JOIN frames f ON f.id = sfd.frame_id
    JOIN slides s ON s.id = f.slide_id
    WHERE sfd.bacteria_dilution_factor IS NOT NULL
      AND sfd.bacteria_dilution_factor > 1
  LOOP
    INSERT INTO public.sample_dilutions (
      user_id,
      sample_id,
      label,
      dilution_factor_numerator,
      dilution_factor_denominator,
      prep_notes,
      prep_date,
      created_at,
      updated_at
    )
    SELECT
      samp.user_id,
      rec.sample_id,
      'LEGACY_1:' || rec.factor::TEXT,
      1,
      rec.factor,
      'Auto-created from legacy bacteria_dilution_factor = ' || rec.factor::TEXT,
      NOW(),
      NOW(),
      NOW()
    FROM public.samples samp
    WHERE samp.id = rec.sample_id
    ON CONFLICT (sample_id, label) DO NOTHING;
  END LOOP;

  -- ----------------------------------------------------------------
  -- Step 2: For each slide that has NO dilution_id yet, determine
  --         whether ALL of its frames share the same non-null
  --         bacteria_dilution_factor. If they do, link the slide
  --         to the corresponding sample_dilutions row.
  -- ----------------------------------------------------------------
  FOR slide_rec IN
    SELECT
      sl.id   AS slide_id,
      sl.sample_id
    FROM slides sl
    WHERE sl.dilution_id IS NULL
  LOOP
    -- Find whether there is exactly one distinct non-null factor across
    -- all frames for this slide.
    SELECT
      CASE
        WHEN COUNT(DISTINCT sfd.bacteria_dilution_factor) = 1
          AND MIN(sfd.bacteria_dilution_factor) IS NOT NULL
          AND MIN(sfd.bacteria_dilution_factor) > 1
        THEN FALSE
        ELSE TRUE
      END,
      MIN(sfd.bacteria_dilution_factor)
    INTO mixed_factors, factor_val
    FROM frames f
    JOIN sample_frame_data sfd ON sfd.frame_id = f.id
    WHERE f.slide_id = slide_rec.slide_id;

    -- If all frames agree on the factor, link the slide.
    IF NOT mixed_factors AND factor_val IS NOT NULL THEN
      SELECT id INTO new_dilution_id
      FROM public.sample_dilutions
      WHERE sample_id = slide_rec.sample_id
        AND label = 'LEGACY_1:' || factor_val::TEXT
      LIMIT 1;

      IF new_dilution_id IS NOT NULL THEN
        UPDATE public.slides
        SET dilution_id = new_dilution_id
        WHERE id = slide_rec.slide_id
          AND dilution_id IS NULL;  -- don't overwrite user-set values
      END IF;
    END IF;
  END LOOP;

END $$;
