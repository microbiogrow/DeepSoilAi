-- Migration: Lab marketplace listing entitlements
--
-- Personal FarmLabs are private by default. Publishing one is an opt-in paid
-- capability (GroPro limited, ProLab 50 clients, Enterprise unlimited), so the
-- blanket "personal labs can never be public" constraint must be removed and
-- replaced by application-level plan gating.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.labs
  DROP CONSTRAINT IF EXISTS labs_personal_not_public_check;

COMMENT ON COLUMN public.labs.public_listing IS
  'Owner opted in to marketplace discovery. Requires GroPro/ProLab/Enterprise and QC certified/warning; enforced by the API.';
