-- Migration: Add progress_snapshot column to piles
-- Date: 2026-06-18
-- Purpose: Store the computed PileProgressSummary JSON on the piles row
--          so the API can return it cheaply without re-evaluating on every GET.
--          Updated fire-and-forget from temperature and turn write paths.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Add progress_snapshot column (JSONB, nullable, additive)
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.piles
  ADD COLUMN IF NOT EXISTS progress_snapshot JSONB NULL;

COMMENT ON COLUMN public.piles.progress_snapshot IS
  'Computed PileProgressSummary JSON produced by the progress evaluator. Updated on temperature and turn writes.';