-- Migration: review mode provenance + correction sessions (Phase 4.6a)
--
-- Semi-bulk triage needs to distinguish a human decision from a bulk-accepted
-- one, and correction sessions need their own telemetry so throughput and
-- correction rate per class can steer bulk-trust thresholds.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.candidate_labels
  ADD COLUMN IF NOT EXISTS review_mode TEXT NOT NULL DEFAULT 'manual';

ALTER TABLE public.candidate_labels
  DROP CONSTRAINT IF EXISTS candidate_labels_review_mode_check;
ALTER TABLE public.candidate_labels
  ADD CONSTRAINT candidate_labels_review_mode_check
  CHECK (review_mode IN ('manual', 'bulk_high_conf'));

CREATE INDEX IF NOT EXISTS idx_candidate_labels_review_mode
  ON public.candidate_labels (review_mode);

COMMENT ON COLUMN public.candidate_labels.review_mode IS
  'manual = human decision (includes human overrides of bulk); bulk_high_conf = accepted by score threshold, not individually verified';

CREATE TABLE IF NOT EXISTS public.review_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  slide_id UUID NOT NULL REFERENCES public.slides(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'sharpen',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  items INTEGER NOT NULL DEFAULT 0,
  confirmed INTEGER NOT NULL DEFAULT 0,
  corrected INTEGER NOT NULL DEFAULT 0,
  flagged INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.review_sessions
  DROP CONSTRAINT IF EXISTS review_sessions_mode_check;
ALTER TABLE public.review_sessions
  ADD CONSTRAINT review_sessions_mode_check
  CHECK (mode IN ('sharpen', 'review'));

CREATE INDEX IF NOT EXISTS idx_review_sessions_reviewer
  ON public.review_sessions (reviewer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_review_sessions_slide
  ON public.review_sessions (slide_id, created_at DESC);

COMMENT ON TABLE public.review_sessions IS
  'Correction-session telemetry: items reviewed, confirmed, corrected (bulk reversed), flagged';

ALTER TABLE public.review_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reviewers can read their own sessions" ON public.review_sessions;
CREATE POLICY "Reviewers can read their own sessions"
  ON public.review_sessions FOR SELECT
  USING (reviewer_id = auth.uid());

DROP POLICY IF EXISTS "Reviewers can write their own sessions" ON public.review_sessions;
CREATE POLICY "Reviewers can write their own sessions"
  ON public.review_sessions FOR INSERT
  WITH CHECK (reviewer_id = auth.uid());

DROP POLICY IF EXISTS "Admins can read review sessions" ON public.review_sessions;
CREATE POLICY "Admins can read review sessions"
  ON public.review_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.user_role = 'admin'
    )
  );
