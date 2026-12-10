-- Migration: Personal FarmLab defaults
--
-- Personal labs are private (never marketplace-listed) and use the simple
-- default name "FarmLab". Older auto-provisioned rows used
-- "<email>'s FarmLab" or "My Home Lab"; rename only those known defaults so a
-- user-chosen name is never overwritten.
--
-- Idempotent: safe to re-run.

UPDATE public.labs
SET name = 'FarmLab',
    updated_at = now()
WHERE lab_kind = 'personal'
  AND (
    name = 'My Home Lab'
    OR name ILIKE '%''s FarmLab'
  );

ALTER TABLE public.labs
  DROP CONSTRAINT IF EXISTS labs_personal_not_public_check;
ALTER TABLE public.labs
  ADD CONSTRAINT labs_personal_not_public_check
  CHECK (lab_kind <> 'personal' OR public_listing IS NOT TRUE);

COMMENT ON CONSTRAINT labs_personal_not_public_check ON public.labs
  IS 'Personal FarmLabs are private and cannot be marketplace-listed';
