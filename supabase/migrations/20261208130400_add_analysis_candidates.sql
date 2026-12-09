-- Migration: Model candidate proposals + human decisions
--
-- Design: ~/.opencode/plan/dsai-vision-training-rebuild.md §3.2 (Phases 2 & 4)
-- Date: 2026-12-08
--
-- analysis_candidates stores the model's per-crop proposals so they survive a
-- request: bacteria detection windows (bbox) and filament segments (geometry).
-- Today these are discarded by mergeAnalysisResults/persistMediaResult.
--
-- candidate_labels stores the human decision on each proposal. Crop-level
-- training truth comes from here, not from image-level media_labels.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.analysis_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_result_id UUID REFERENCES public.ai_analysis_results(id) ON DELETE CASCADE,
  media_id UUID REFERENCES public.sample_frame_media(id) ON DELETE CASCADE,
  media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  frame_id UUID REFERENCES public.frames(id) ON DELETE CASCADE,
  sample_id UUID REFERENCES public.samples(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  candidate_index INTEGER NOT NULL DEFAULT 0,
  bbox_x INTEGER,
  bbox_y INTEGER,
  bbox_w INTEGER,
  bbox_h INTEGER,
  geometry JSONB NOT NULL DEFAULT '{}'::jsonb,
  classification TEXT,
  model_score NUMERIC(6,5),
  model_version TEXT,
  image_width INTEGER,
  image_height INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.analysis_candidates
  ADD COLUMN IF NOT EXISTS media_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS classification TEXT,
  ADD COLUMN IF NOT EXISTS image_width INTEGER,
  ADD COLUMN IF NOT EXISTS image_height INTEGER;

ALTER TABLE public.analysis_candidates
  DROP CONSTRAINT IF EXISTS analysis_candidates_kind_check;
ALTER TABLE public.analysis_candidates
  ADD CONSTRAINT analysis_candidates_kind_check
  CHECK (kind IN ('bacteria_window','filament_segment'));

ALTER TABLE public.analysis_candidates
  DROP CONSTRAINT IF EXISTS analysis_candidates_bbox_check;
ALTER TABLE public.analysis_candidates
  ADD CONSTRAINT analysis_candidates_bbox_check
  CHECK (
    (bbox_x IS NULL AND bbox_y IS NULL AND bbox_w IS NULL AND bbox_h IS NULL)
    OR (bbox_x >= 0 AND bbox_y >= 0 AND bbox_w > 0 AND bbox_h > 0)
  );

ALTER TABLE public.analysis_candidates
  DROP CONSTRAINT IF EXISTS analysis_candidates_score_check;
ALTER TABLE public.analysis_candidates
  ADD CONSTRAINT analysis_candidates_score_check
  CHECK (model_score IS NULL OR (model_score >= 0 AND model_score <= 1));

-- Idempotency key: a stable ordinal per result + kind. Phase 2 replaces all
-- rows for a result before insert, so re-running an analysis cannot duplicate.
CREATE UNIQUE INDEX IF NOT EXISTS uq_analysis_candidates_result_kind_idx
  ON public.analysis_candidates (analysis_result_id, kind, candidate_index)
  WHERE analysis_result_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_analysis_candidates_media ON public.analysis_candidates (media_id);
CREATE INDEX IF NOT EXISTS idx_analysis_candidates_frame ON public.analysis_candidates (frame_id);
CREATE INDEX IF NOT EXISTS idx_analysis_candidates_sample ON public.analysis_candidates (sample_id);
CREATE INDEX IF NOT EXISTS idx_analysis_candidates_kind ON public.analysis_candidates (kind);

COMMENT ON TABLE public.analysis_candidates IS 'Immutable model proposals (bacteria windows, filament segments) per analysis result';
COMMENT ON COLUMN public.analysis_candidates.kind IS 'bacteria_window | filament_segment';
COMMENT ON COLUMN public.analysis_candidates.candidate_index IS 'Stable 0-based ordinal within (analysis_result_id, kind) for idempotent replace';
COMMENT ON COLUMN public.analysis_candidates.geometry IS 'Filament centerline, septa positions, and any non-bbox geometry';
COMMENT ON COLUMN public.analysis_candidates.classification IS 'Model classification for filament segments (e.g. fungal_hypha, actinomycete)';

CREATE TABLE IF NOT EXISTS public.candidate_labels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id UUID NOT NULL REFERENCES public.analysis_candidates(id) ON DELETE CASCADE,
  media_id UUID REFERENCES public.sample_frame_media(id) ON DELETE CASCADE,
  frame_id UUID REFERENCES public.frames(id) ON DELETE SET NULL,
  sample_id UUID REFERENCES public.samples(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'confirmed',
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.candidate_labels
  ADD COLUMN IF NOT EXISTS frame_id UUID REFERENCES public.frames(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sample_id UUID REFERENCES public.samples(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS attributes JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.candidate_labels
  DROP CONSTRAINT IF EXISTS candidate_labels_review_status_check;
ALTER TABLE public.candidate_labels
  ADD CONSTRAINT candidate_labels_review_status_check
  CHECK (review_status IN ('confirmed','rejected','uncertain'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_candidate_labels_candidate_reviewer
  ON public.candidate_labels (candidate_id, reviewer_id);

CREATE INDEX IF NOT EXISTS idx_candidate_labels_candidate ON public.candidate_labels (candidate_id);
CREATE INDEX IF NOT EXISTS idx_candidate_labels_media ON public.candidate_labels (media_id);
CREATE INDEX IF NOT EXISTS idx_candidate_labels_sample ON public.candidate_labels (sample_id);
CREATE INDEX IF NOT EXISTS idx_candidate_labels_status ON public.candidate_labels (review_status);

DROP TRIGGER IF EXISTS trg_candidate_labels_updated_at ON public.candidate_labels;
CREATE TRIGGER trg_candidate_labels_updated_at
  BEFORE UPDATE ON public.candidate_labels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.candidate_labels IS 'Human accept/reject/classify decisions on model candidates (crop-level training truth)';
COMMENT ON COLUMN public.candidate_labels.label IS 'Decision/class, e.g. accept_bacteria | reject_background | fungal_hypha | actinomycete';
COMMENT ON COLUMN public.candidate_labels.review_status IS 'confirmed | rejected | uncertain';

ALTER TABLE public.analysis_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_labels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view analysis candidates" ON public.analysis_candidates;
CREATE POLICY "Owners can view analysis candidates"
  ON public.analysis_candidates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.samples s
      WHERE s.id = analysis_candidates.sample_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can view analysis candidates" ON public.analysis_candidates;
CREATE POLICY "Admins can view analysis candidates"
  ON public.analysis_candidates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Owners can view candidate labels" ON public.candidate_labels;
CREATE POLICY "Owners can view candidate labels"
  ON public.candidate_labels FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.samples s
      WHERE s.id = candidate_labels.sample_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Reviewers can write their own candidate labels" ON public.candidate_labels;
CREATE POLICY "Reviewers can write their own candidate labels"
  ON public.candidate_labels FOR INSERT
  WITH CHECK (
    reviewer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.samples s
      WHERE s.id = candidate_labels.sample_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Reviewers can update their own candidate labels" ON public.candidate_labels;
CREATE POLICY "Reviewers can update their own candidate labels"
  ON public.candidate_labels FOR UPDATE
  USING (reviewer_id = auth.uid())
  WITH CHECK (reviewer_id = auth.uid());

DROP POLICY IF EXISTS "Admins can view candidate labels" ON public.candidate_labels;
CREATE POLICY "Admins can view candidate labels"
  ON public.candidate_labels FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

-- Analysis results are inserted per media on every attempt. Completed results
-- are the analyzable truth; enforce one completed row per media. Existing
-- duplicates are all failed/failed or failed/completed, so this is safe today.
DROP INDEX IF EXISTS public.uq_ai_analysis_results_completed_media;
CREATE UNIQUE INDEX uq_ai_analysis_results_completed_media
  ON public.ai_analysis_results (media_id)
  WHERE status = 'completed' AND media_id IS NOT NULL;
