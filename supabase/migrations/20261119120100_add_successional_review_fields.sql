-- Add target-stage review + immutable review snapshots.
-- A pile can be certified first as finished BioBalanced compost and later as
-- matching a plant/target successional stage. These fields keep those two
-- workflow moments separate while progress_snapshot provides live status.

ALTER TABLE public.piles
  ADD COLUMN IF NOT EXISTS target_successional_stage TEXT NULL,
  ADD COLUMN IF NOT EXISTS successional_review_status TEXT NOT NULL DEFAULT 'not_requested',
  ADD COLUMN IF NOT EXISTS successional_review_requested_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS successional_review_completed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS successional_reviewed_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_snapshot JSONB NULL,
  ADD COLUMN IF NOT EXISTS successional_review_snapshot JSONB NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'piles_successional_review_status_check'
  ) THEN
    ALTER TABLE public.piles
      ADD CONSTRAINT piles_successional_review_status_check
      CHECK (successional_review_status IN ('not_requested', 'requested', 'in_review', 'approved', 'rejected'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'piles_target_successional_stage_check'
  ) THEN
    ALTER TABLE public.piles
      ADD CONSTRAINT piles_target_successional_stage_check
      CHECK (
        target_successional_stage IS NULL OR target_successional_stage IN (
          'Pioneer', 'Early Successional', 'Mid Successional', 'Late Successional', 'Climax'
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_piles_successional_review_status
  ON public.piles (successional_review_status);

COMMENT ON COLUMN public.piles.target_successional_stage IS
  'Target plant/soil successional stage used for the second BioBalanced certification milestone.';
COMMENT ON COLUMN public.piles.review_snapshot IS
  'Immutable snapshot captured when the finished-compost BioBalanced review is approved/rejected.';
COMMENT ON COLUMN public.piles.successional_review_snapshot IS
  'Immutable snapshot captured when the target-stage BioBalanced review is approved/rejected.';
