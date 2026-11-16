ALTER TABLE public.piles
  ADD COLUMN IF NOT EXISTS stage_override BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.piles.stage_override IS
  'When true, a manual PATCH current_stage wins over telemetry-derived stage transitions.';
