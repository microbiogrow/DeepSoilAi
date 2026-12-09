-- Migration: Production image-level labels (media_labels)
--
-- Design: ~/.opencode/plan/dsai-vision-training-rebuild.md §3.2 (Phase 1)
-- Date: 2026-12-08
--
-- Image-level labels are human statements about an image as a whole, not about
-- a specific crop: "this field of view contains bacteria (bacillus, cocci)".
-- Sources:
--   desktop_capture    — tags chosen while capturing in the desktop app
--   desktop_annotation — post-capture edits saved by the desktop annotation panel
--   web_review         — labels created/corrected in the web review UI
--   import             — one-time imports (e.g. the local desktop SQLite backfill)
--   metadata_backfill  — derived from sample_frame_media.metadata->organisms
--
-- Crop-level truth lives in analysis_candidates + candidate_labels. Desktop
-- image-level tags are priors/filters/evaluation labels, not crop labels.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.media_labels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_id UUID REFERENCES public.sample_frame_media(id) ON DELETE CASCADE,
  media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  frame_id UUID REFERENCES public.frames(id) ON DELETE SET NULL,
  sample_id UUID REFERENCES public.samples(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  taxon TEXT NOT NULL,
  presence BOOLEAN NOT NULL DEFAULT true,
  instance_index INTEGER NOT NULL DEFAULT 0,
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'unreviewed',
  confidence NUMERIC(5,4),
  labeler_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  external_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Columns added after the first apply stay idempotent.
ALTER TABLE public.media_labels
  ADD COLUMN IF NOT EXISTS media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS external_ref TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

ALTER TABLE public.media_labels
  DROP CONSTRAINT IF EXISTS media_labels_source_check;
ALTER TABLE public.media_labels
  ADD CONSTRAINT media_labels_source_check
  CHECK (source IN ('desktop_capture','desktop_annotation','web_review','import','metadata_backfill'));

ALTER TABLE public.media_labels
  DROP CONSTRAINT IF EXISTS media_labels_review_status_check;
ALTER TABLE public.media_labels
  ADD CONSTRAINT media_labels_review_status_check
  CHECK (review_status IN ('unreviewed','confirmed','rejected','uncertain'));

ALTER TABLE public.media_labels
  DROP CONSTRAINT IF EXISTS media_labels_confidence_check;
ALTER TABLE public.media_labels
  ADD CONSTRAINT media_labels_confidence_check
  CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1));

-- Dedupe by cloud asset when it is known (import + web review + metadata).
CREATE UNIQUE INDEX IF NOT EXISTS uq_media_labels_asset_source
  ON public.media_labels (media_asset_id, taxon, instance_index, source)
  WHERE media_asset_id IS NOT NULL;

-- Fallback dedupe for rows that only resolve to sample_frame_media.
CREATE UNIQUE INDEX IF NOT EXISTS uq_media_labels_sfm_source
  ON public.media_labels (media_id, taxon, instance_index, source)
  WHERE media_id IS NOT NULL AND media_asset_id IS NULL;

-- One-time desktop backfill is keyed by the local annotation id, so re-running
-- the importer cannot create duplicates even if asset resolution changes.
CREATE UNIQUE INDEX IF NOT EXISTS uq_media_labels_external_ref
  ON public.media_labels (external_ref)
  WHERE external_ref IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_media_labels_media_id ON public.media_labels (media_id);
CREATE INDEX IF NOT EXISTS idx_media_labels_asset_id ON public.media_labels (media_asset_id);
CREATE INDEX IF NOT EXISTS idx_media_labels_sample_id ON public.media_labels (sample_id);
CREATE INDEX IF NOT EXISTS idx_media_labels_taxon ON public.media_labels (taxon);
CREATE INDEX IF NOT EXISTS idx_media_labels_review ON public.media_labels (review_status);

DROP TRIGGER IF EXISTS trg_media_labels_updated_at ON public.media_labels;
CREATE TRIGGER trg_media_labels_updated_at
  BEFORE UPDATE ON public.media_labels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.media_labels IS 'Image-level organism labels from desktop capture/annotation, web review, imports, and metadata backfill';
COMMENT ON COLUMN public.media_labels.media_id IS 'sample_frame_media id when the media is analyzable; null for labels that only resolve to media_assets';
COMMENT ON COLUMN public.media_labels.media_asset_id IS 'Cloud media_assets id (storage object identity)';
COMMENT ON COLUMN public.media_labels.taxon IS 'Normalized lowercase taxon: bacteria|fungi|amoebae|ciliates|flagellates|actinobacteria|...';
COMMENT ON COLUMN public.media_labels.instance_index IS '0-based index of this taxon on the image (desktop can tag multiple instances)';
COMMENT ON COLUMN public.media_labels.attributes IS 'Morphology/details: bacteria types, fungi diameter/length/septate, etc.';
COMMENT ON COLUMN public.media_labels.external_ref IS 'Stable source id (e.g. desktop annotation id) for idempotent imports';
COMMENT ON COLUMN public.media_labels.source IS 'desktop_capture|desktop_annotation|web_review|import|metadata_backfill';

ALTER TABLE public.media_labels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view media labels" ON public.media_labels;
CREATE POLICY "Owners can view media labels"
  ON public.media_labels FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.samples s
      WHERE s.id = media_labels.sample_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can view media labels" ON public.media_labels;
CREATE POLICY "Admins can view media labels"
  ON public.media_labels FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

-- Clients never insert/update/delete directly: all label writes go through the
-- backend (service role) so provenance and normalization are enforced.

-- ============================================================================
-- BACKFILL: capture-time organisms stored on sample_frame_media.metadata
-- ============================================================================

WITH source_rows AS (
  SELECT
    sfm.id AS media_id,
    sfm.frame_id,
    f.slide_id,
    sl.sample_id,
    s.user_id,
    ma.id AS media_asset_id,
    lower(trim(org.taxon)) AS taxon,
    org.ordinality,
    COALESCE(sfm.metadata->'organismDetails'->org.taxon, '{}'::jsonb) AS attributes
  FROM public.sample_frame_media sfm
  JOIN public.frames f ON f.id = sfm.frame_id
  JOIN public.slides sl ON sl.id = f.slide_id
  JOIN public.samples s ON s.id = sl.sample_id
  LEFT JOIN public.media_assets ma
    ON ma.path = sfm.path AND ma.bucket = sfm.bucket AND ma.is_deleted IS NOT true
  CROSS JOIN LATERAL jsonb_array_elements_text(sfm.metadata->'organisms')
    WITH ORDINALITY AS org(taxon, ordinality)
  WHERE sfm.metadata->'organisms' IS NOT NULL
    AND jsonb_typeof(sfm.metadata->'organisms') = 'array'
    AND length(trim(org.taxon)) > 0
),
numbered AS (
  SELECT
    *,
    row_number() OVER (
      PARTITION BY media_id, taxon ORDER BY ordinality
    ) - 1 AS instance_index
  FROM source_rows
)
INSERT INTO public.media_labels (
  media_id, media_asset_id, frame_id, sample_id, user_id,
  taxon, presence, instance_index, attributes,
  source, review_status
)
SELECT
  media_id, media_asset_id, frame_id, sample_id, user_id,
  taxon, true, instance_index, attributes,
  'metadata_backfill', 'unreviewed'
FROM numbered
ON CONFLICT DO NOTHING;
