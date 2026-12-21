-- Migration: Marketing content consent flag on profiles
--
-- Design: ~/.opencode/plan/dsai-zero-budget-advertising-plan.md §9 (consent model, decided 2026-12-20)
-- Date: 2026-12-20
--
-- content_consent controls whether a user's sample frames may appear in
-- marketing content (Clip Factory social posts, public report pages, etc.).
--   NULL    -> tier default: paid plans (beginner/gropro/labpro/pro/enterprise)
--             are on; the free tier requires explicit opt-in (off by default).
--   true    -> explicit allow (e.g. a free user opting in).
--   false   -> explicit stop (kill switch for any tier).
--
-- Deliberately distinct from:
--   training_opt_out     (model-training dataset consent, 20261208130410)
--   media_sharing_opt_in (dataset-export consent, 20261208130000)
-- Marketing exposure is a separate decision from training/dataset use.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS content_consent BOOLEAN;

COMMENT ON COLUMN public.profiles.content_consent IS
  'Marketing/content usage consent. NULL = tier default (paid plans on, free tier off). true/false = explicit user choice. Independent of training_opt_out and media_sharing_opt_in.';