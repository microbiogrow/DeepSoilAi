-- ============================================================================
-- PHASE 2: Add auditable sample dilution history and slide linkage
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_dilutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE CASCADE,
    parent_dilution_id UUID REFERENCES public.sample_dilutions(id) ON DELETE SET NULL,
    label TEXT NOT NULL,
    dilution_factor_numerator INTEGER NOT NULL DEFAULT 1,
    dilution_factor_denominator INTEGER NOT NULL DEFAULT 1,
    prep_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prep_notes TEXT,
    water_source TEXT,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT sample_dilutions_factor_positive CHECK (dilution_factor_numerator > 0 AND dilution_factor_denominator > 0),
    CONSTRAINT sample_dilutions_factor_valid CHECK (dilution_factor_denominator >= dilution_factor_numerator)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sample_dilutions_sample_label
  ON public.sample_dilutions(sample_id, label);
CREATE INDEX IF NOT EXISTS idx_sample_dilutions_user_id
  ON public.sample_dilutions(user_id);
CREATE INDEX IF NOT EXISTS idx_sample_dilutions_sample_id
  ON public.sample_dilutions(sample_id);
CREATE INDEX IF NOT EXISTS idx_sample_dilutions_parent_id
  ON public.sample_dilutions(parent_dilution_id);

ALTER TABLE public.sample_dilutions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own sample dilutions" ON public.sample_dilutions;
CREATE POLICY "Users can read own sample dilutions"
  ON public.sample_dilutions
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own sample dilutions" ON public.sample_dilutions;
CREATE POLICY "Users can insert own sample dilutions"
  ON public.sample_dilutions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own sample dilutions" ON public.sample_dilutions;
CREATE POLICY "Users can update own sample dilutions"
  ON public.sample_dilutions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own sample dilutions" ON public.sample_dilutions;
CREATE POLICY "Users can delete own sample dilutions"
  ON public.sample_dilutions
  FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_sample_dilutions_updated_at ON public.sample_dilutions;
CREATE TRIGGER update_sample_dilutions_updated_at
  BEFORE UPDATE ON public.sample_dilutions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'slides'
      AND column_name = 'dilution_id'
  ) THEN
    ALTER TABLE public.slides
      ADD COLUMN dilution_id UUID REFERENCES public.sample_dilutions(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_slides_dilution_id
  ON public.slides(dilution_id);

COMMENT ON TABLE public.sample_dilutions IS
  'Auditable dilution history for sample assessments.';
COMMENT ON COLUMN public.sample_dilutions.label IS
  'Human-readable dilution label such as MAIN_1_5 or SERIAL_1_10.';
COMMENT ON COLUMN public.sample_dilutions.dilution_factor_numerator IS
  'Dilution numerator component. Use 1 for 1:N prep steps.';
COMMENT ON COLUMN public.sample_dilutions.dilution_factor_denominator IS
  'Dilution denominator component. Use the final ratio denominator.';
COMMENT ON COLUMN public.slides.dilution_id IS
  'Optional linked dilution record used when creating this slide.';