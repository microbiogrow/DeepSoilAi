-- Migration: Training dataset exports + model run provenance
--
-- Design: ~/.opencode/plan/dsai-vision-training-rebuild.md §3.2 (Phases 5–7)
-- Date: 2026-12-08
--
-- An export row records exactly which labels/media produced a training dataset
-- and the manifest hash, so a checkpoint can be traced back to production
-- labels. training_model_runs records the trained artifact + metrics.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.training_dataset_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_kind TEXT NOT NULL DEFAULT 'bacteria',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  counts JSONB NOT NULL DEFAULT '{}'::jsonb,
  manifest_path TEXT,
  manifest_sha256 TEXT,
  split_policy TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.training_dataset_exports
  ADD COLUMN IF NOT EXISTS dataset_kind TEXT NOT NULL DEFAULT 'bacteria',
  ADD COLUMN IF NOT EXISTS split_policy TEXT;

ALTER TABLE public.training_dataset_exports
  DROP CONSTRAINT IF EXISTS training_dataset_exports_kind_check;
ALTER TABLE public.training_dataset_exports
  ADD CONSTRAINT training_dataset_exports_kind_check
  CHECK (dataset_kind IN ('bacteria','fungi'));

ALTER TABLE public.training_dataset_exports
  DROP CONSTRAINT IF EXISTS training_dataset_exports_status_check;
ALTER TABLE public.training_dataset_exports
  ADD CONSTRAINT training_dataset_exports_status_check
  CHECK (status IN ('pending','running','completed','failed'));

CREATE INDEX IF NOT EXISTS idx_training_dataset_exports_kind
  ON public.training_dataset_exports (dataset_kind);
CREATE INDEX IF NOT EXISTS idx_training_dataset_exports_status
  ON public.training_dataset_exports (status);
CREATE INDEX IF NOT EXISTS idx_training_dataset_exports_created_at
  ON public.training_dataset_exports (created_at DESC);

COMMENT ON TABLE public.training_dataset_exports IS 'One row per production dataset export (manifest + sha256 + counts)';
COMMENT ON COLUMN public.training_dataset_exports.dataset_kind IS 'bacteria | fungi';
COMMENT ON COLUMN public.training_dataset_exports.split_policy IS 'Grouped split policy, e.g. group_by_slide_stratified_seed=42';

CREATE TABLE IF NOT EXISTS public.training_model_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_export_id UUID REFERENCES public.training_dataset_exports(id) ON DELETE SET NULL,
  run_name TEXT NOT NULL,
  checkpoint_path TEXT,
  checkpoint_sha256_16 TEXT,
  crop_size INTEGER,
  git_sha TEXT,
  torch_version TEXT,
  hyperparams JSONB NOT NULL DEFAULT '{}'::jsonb,
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  split JSONB NOT NULL DEFAULT '{}'::jsonb,
  trained_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  promoted_at TIMESTAMPTZ,
  promoted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

ALTER TABLE public.training_model_runs
  ADD COLUMN IF NOT EXISTS crop_size INTEGER,
  ADD COLUMN IF NOT EXISTS git_sha TEXT,
  ADD COLUMN IF NOT EXISTS torch_version TEXT;

CREATE INDEX IF NOT EXISTS idx_training_model_runs_export
  ON public.training_model_runs (dataset_export_id);
CREATE INDEX IF NOT EXISTS idx_training_model_runs_trained_at
  ON public.training_model_runs (trained_at DESC);

COMMENT ON TABLE public.training_model_runs IS 'Trained checkpoint provenance: dataset export, hyperparams, metrics, split, promotion';

-- Consent: exports exclude users who opt out of training use.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS training_opt_out BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.training_opt_out IS 'When true, this user''s media/labels are excluded from training dataset exports';

ALTER TABLE public.training_dataset_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_model_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read training dataset exports" ON public.training_dataset_exports;
CREATE POLICY "Admins can read training dataset exports"
  ON public.training_dataset_exports FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can write training dataset exports" ON public.training_dataset_exports;
CREATE POLICY "Admins can write training dataset exports"
  ON public.training_dataset_exports FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can read training model runs" ON public.training_model_runs;
CREATE POLICY "Admins can read training model runs"
  ON public.training_model_runs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can write training model runs" ON public.training_model_runs;
CREATE POLICY "Admins can write training model runs"
  ON public.training_model_runs FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );
