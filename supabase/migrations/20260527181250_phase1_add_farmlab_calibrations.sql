-- ============================================================================
-- PHASE 1: Add FarmLab calibration storage (FoV + Pipette)
-- ============================================================================

-- 1) FoV / microscope calibration records
CREATE TABLE IF NOT EXISTS public.lab_equipment_calibrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    microscope_id TEXT,
    eyepiece_factor NUMERIC,
    objective TEXT NOT NULL,
    field_number NUMERIC,
    fov_diameter_um NUMERIC,
    fov_width_um NUMERIC,
    fov_height_um NUMERIC,
    measurement_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    stage_micrometer_ref TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_equipment_calibrations_user_id
  ON public.lab_equipment_calibrations(user_id);
CREATE INDEX IF NOT EXISTS idx_lab_equipment_calibrations_measurement_date
  ON public.lab_equipment_calibrations(measurement_date DESC);

ALTER TABLE public.lab_equipment_calibrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own lab equipment calibrations" ON public.lab_equipment_calibrations;
CREATE POLICY "Users can read own lab equipment calibrations"
  ON public.lab_equipment_calibrations
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own lab equipment calibrations" ON public.lab_equipment_calibrations;
CREATE POLICY "Users can insert own lab equipment calibrations"
  ON public.lab_equipment_calibrations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own lab equipment calibrations" ON public.lab_equipment_calibrations;
CREATE POLICY "Users can update own lab equipment calibrations"
  ON public.lab_equipment_calibrations
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own lab equipment calibrations" ON public.lab_equipment_calibrations;
CREATE POLICY "Users can delete own lab equipment calibrations"
  ON public.lab_equipment_calibrations
  FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_lab_equipment_calibrations_updated_at ON public.lab_equipment_calibrations;
CREATE TRIGGER update_lab_equipment_calibrations_updated_at
  BEFORE UPDATE ON public.lab_equipment_calibrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) Pipette calibration records
CREATE TABLE IF NOT EXISTS public.pipette_calibrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    pipette_label TEXT NOT NULL,
    drops_per_ml NUMERIC[] DEFAULT '{}',
    sample_count INTEGER NOT NULL,
    mean_drops_per_ml NUMERIC NOT NULL,
    sd NUMERIC,
    calibration_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pipette_calibrations_user_id
  ON public.pipette_calibrations(user_id);
CREATE INDEX IF NOT EXISTS idx_pipette_calibrations_calibration_date
  ON public.pipette_calibrations(calibration_date DESC);

ALTER TABLE public.pipette_calibrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own pipette calibrations" ON public.pipette_calibrations;
CREATE POLICY "Users can read own pipette calibrations"
  ON public.pipette_calibrations
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own pipette calibrations" ON public.pipette_calibrations;
CREATE POLICY "Users can insert own pipette calibrations"
  ON public.pipette_calibrations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own pipette calibrations" ON public.pipette_calibrations;
CREATE POLICY "Users can update own pipette calibrations"
  ON public.pipette_calibrations
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own pipette calibrations" ON public.pipette_calibrations;
CREATE POLICY "Users can delete own pipette calibrations"
  ON public.pipette_calibrations
  FOR DELETE
  USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS update_pipette_calibrations_updated_at ON public.pipette_calibrations;
CREATE TRIGGER update_pipette_calibrations_updated_at
  BEFORE UPDATE ON public.pipette_calibrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Attach active calibrations to samples
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'samples'
      AND column_name = 'fov_calibration_id'
  ) THEN
    ALTER TABLE public.samples
      ADD COLUMN fov_calibration_id UUID REFERENCES public.lab_equipment_calibrations(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'samples'
      AND column_name = 'pipette_calibration_id'
  ) THEN
    ALTER TABLE public.samples
      ADD COLUMN pipette_calibration_id UUID REFERENCES public.pipette_calibrations(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_samples_fov_calibration_id
  ON public.samples(fov_calibration_id);
CREATE INDEX IF NOT EXISTS idx_samples_pipette_calibration_id
  ON public.samples(pipette_calibration_id);

COMMENT ON TABLE public.lab_equipment_calibrations IS
  'Microscope/FoV calibration records for MBG FarmLab assessments.';
COMMENT ON TABLE public.pipette_calibrations IS
  'Pipette drop-per-mL calibration records used to validate dilution prep.';
COMMENT ON COLUMN public.samples.fov_calibration_id IS
  'Active FoV calibration used for this sample assessment.';
COMMENT ON COLUMN public.samples.pipette_calibration_id IS
  'Active pipette calibration used for this sample assessment.';
