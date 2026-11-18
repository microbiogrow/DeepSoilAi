-- Add BioBalanced review workflow fields and ambient-temperature unit to piles.
-- Idempotent and additive.

ALTER TABLE public.piles
  ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'not_requested',
  ADD COLUMN IF NOT EXISTS review_requested_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS review_completed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ambient_temperature_unit TEXT NOT NULL DEFAULT 'F';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'piles_review_status_check'
  ) THEN
    ALTER TABLE public.piles
      ADD CONSTRAINT piles_review_status_check
      CHECK (review_status IN ('not_requested', 'requested', 'in_review', 'approved', 'rejected'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'piles_ambient_temperature_unit_check'
  ) THEN
    ALTER TABLE public.piles
      ADD CONSTRAINT piles_ambient_temperature_unit_check
      CHECK (ambient_temperature_unit IN ('F', 'C'));
  END IF;
END $$;

COMMENT ON COLUMN public.piles.review_status IS
  'BioBalanced review workflow state: not_requested, requested, in_review, approved, rejected.';
COMMENT ON COLUMN public.piles.review_requested_at IS
  'When the BioBalanced review was requested.';
COMMENT ON COLUMN public.piles.review_completed_at IS
  'When the BioBalanced review was approved or rejected.';
COMMENT ON COLUMN public.piles.reviewed_by IS
  'User or operator who completed the BioBalanced review.';
COMMENT ON COLUMN public.piles.ambient_temperature_unit IS
  'Unit for ambient_temperature_threshold: F or C. Defaults to F.';

CREATE INDEX IF NOT EXISTS idx_piles_review_status
  ON public.piles (review_status);
