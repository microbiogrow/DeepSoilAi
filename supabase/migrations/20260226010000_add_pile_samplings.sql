-- Connect compost piles and biology samples through explicit sampling events.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'samples'
      AND column_name = 'pile_id'
  ) THEN
    ALTER TABLE public.samples
      ADD COLUMN pile_id UUID REFERENCES public.piles(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_samples_pile_id ON public.samples(pile_id);

CREATE TABLE IF NOT EXISTS public.pile_samplings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
  sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pile_stage_at_sampling pile_stage,
  sampling_method TEXT,
  sampling_purpose TEXT,
  gps_logging_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  weather_conditions TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_pile_samplings_pile_sample UNIQUE (pile_id, sample_id)
);

CREATE INDEX IF NOT EXISTS idx_pile_samplings_pile_id ON public.pile_samplings(pile_id);
CREATE INDEX IF NOT EXISTS idx_pile_samplings_sample_id ON public.pile_samplings(sample_id);
CREATE INDEX IF NOT EXISTS idx_pile_samplings_user_pile ON public.pile_samplings(user_id, pile_id);

DROP TRIGGER IF EXISTS tr_pile_samplings_updated_at ON public.pile_samplings;
CREATE TRIGGER tr_pile_samplings_updated_at
  BEFORE UPDATE ON public.pile_samplings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.pile_samplings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pile_samplings_select_own ON public.pile_samplings;
CREATE POLICY pile_samplings_select_own
  ON public.pile_samplings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS pile_samplings_insert_own ON public.pile_samplings;
CREATE POLICY pile_samplings_insert_own
  ON public.pile_samplings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS pile_samplings_update_own ON public.pile_samplings;
CREATE POLICY pile_samplings_update_own
  ON public.pile_samplings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS pile_samplings_delete_own ON public.pile_samplings;
CREATE POLICY pile_samplings_delete_own
  ON public.pile_samplings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
