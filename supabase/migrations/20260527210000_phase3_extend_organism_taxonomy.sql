-- ============================================================================
-- PHASE 3: Organism Taxonomy Completion (CFLP Sessions 3–6)
-- ============================================================================
--
-- Extends the organism_type enum with every organism the CFLP manual names,
-- and adds measurement fields to sample_frame_data to capture the morphological
-- properties required for accurate identification and beneficial-score calculation.
--
-- New enum values (existing values kept for backward compatibility):
--   Filaments:  oomycete
--   Nematodes:  nematode_switcher, nematode_omnivore
--   Protozoa:   testate_amoeba, naked_amoeba (splitting legacy 'amoeba')
--   Cysts:      flagellate_cyst, amoeba_cyst, ciliate_cyst
--
-- New columns on sample_frame_data:
--   actinobacteria_length_um  — hyphal strand length for actinobacteria
--   oomycete_diameter_um      — oomycete strand diameter
--   oomycete_length_um        — oomycete strand length
--   filament_color            — colour descriptor (hyaline, tan, brown, dark)
--   septa_observed            — whether cross-walls (septa) are present
--   beneficial_score          — CFLP Section 7.3 beneficial score (-3..+5)
-- ============================================================================

-- ----------------------------------------------------------------
-- 1. New organism_type enum values
-- ----------------------------------------------------------------

ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'oomycete';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'nematode_switcher';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'nematode_omnivore';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'testate_amoeba';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'naked_amoeba';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'flagellate_cyst';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'amoeba_cyst';
ALTER TYPE public.organism_type ADD VALUE IF NOT EXISTS 'ciliate_cyst';

-- ----------------------------------------------------------------
-- 2. New measurement columns on sample_frame_data
-- ----------------------------------------------------------------

DO $$
BEGIN

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'actinobacteria_length_um'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN actinobacteria_length_um DECIMAL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'oomycete_diameter_um'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN oomycete_diameter_um DECIMAL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'oomycete_length_um'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN oomycete_length_um DECIMAL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'filament_color'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN filament_color TEXT;
    COMMENT ON COLUMN public.sample_frame_data.filament_color IS
      'Colour descriptor for filamentous organisms (hyaline, tan, brown, dark). '
      'Applies to actinobacteria, fungi, oomycetes.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'septa_observed'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN septa_observed BOOLEAN;
    COMMENT ON COLUMN public.sample_frame_data.septa_observed IS
      'Whether cross-walls (septa) are visible in the filament strand. '
      'TRUE = fungal hyphae or certain actinobacteria; FALSE/NULL = non-septate (possibly oomycete).';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sample_frame_data'
      AND column_name = 'beneficial_score'
  ) THEN
    ALTER TABLE public.sample_frame_data
      ADD COLUMN beneficial_score SMALLINT
        CONSTRAINT sample_frame_data_beneficial_score_range
        CHECK (beneficial_score BETWEEN -3 AND 5);
    COMMENT ON COLUMN public.sample_frame_data.beneficial_score IS
      'CFLP Section 7.3 beneficial score for this observation (-3 = highly detrimental, '
      '+5 = highly beneficial). NULL means unscored.';
  END IF;

END $$;
