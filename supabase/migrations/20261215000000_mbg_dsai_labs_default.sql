-- Migration: MBG-DSAI Labs default system lab and Jimmy enterprise plan
--
-- The platform lab is a system/default marketplace lab, not a personal FarmLab.
-- Users still keep their own FarmLab as owner_lab_id; MBG-DSAI Labs is the
-- optional destination they request and the lab accepts.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.labs
  DROP CONSTRAINT IF EXISTS labs_lab_kind_check;
ALTER TABLE public.labs
  ADD CONSTRAINT labs_lab_kind_check
  CHECK (lab_kind IN ('personal', 'marketplace', 'system'));

UPDATE public.labs
SET name = 'MBG-DSAI-Labs',
    description = 'Platform-operated lab for sample microscopy media and soil analysis.',
    tagline = 'Send samples directly to MBG-DSAI Labs',
    location = 'United States',
    lab_kind = 'system',
    public_listing = true,
    service_region = 'US',
    turnaround_days = 2,
    capacity_samples_per_week = 100,
    updated_at = now()
WHERE id = '4c6f4f5b-eea2-4f47-be9b-cad65e9d0cb8';

UPDATE public.lab_services
SET name = 'MBG-DSAI Labs microscopy media',
    description = 'Microscopy media capture and analysis for samples sent to MBG-DSAI Labs.',
    turnaround_days = 2,
    updated_at = now()
WHERE lab_id = '4c6f4f5b-eea2-4f47-be9b-cad65e9d0cb8';

UPDATE public.profiles
SET plan_id = 'enterprise',
    updated_at = now()
WHERE email = 'jimmy@mbgai.io';

UPDATE public.subscriptions
SET plan_id = 'enterprise',
    price_id = '',
    updated_at = now()
WHERE user_id = (
  SELECT id FROM public.profiles WHERE email = 'jimmy@mbgai.io'
)
  AND status IN ('active', 'trialing');

COMMENT ON COLUMN public.labs.lab_kind IS
  'personal, marketplace, or system/default platform lab';
