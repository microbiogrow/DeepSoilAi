-- ============================================================================
-- Slide-Level Batch Analysis — Phase 1 migration
-- File: supabase/migrations/20260924120000_slide_batch_analysis.sql
--
-- Canonical copy of DSAI_backend/sql/2026-09-17_slide_batch_analysis.sql,
-- registered here so the db-migrate GitHub Action (supabase link + db push)
-- actually applies it to the remote database. The backend copy is kept in
-- sync but is NOT the applied source of truth.
--
-- Adds:
--   1. slides.analysis_status / analysis_summary / analysis_completed_at
--      (batch run state, distinct from the existing slides.status lifecycle)
--   2. slides.analysis_started_at — set when a run transitions to 'running';
--      the background worker's stale-run reaper uses it to detect runs that
--      crashed mid-flight (backend died while status was left 'running') and
--      recover them to 'failed' + refund.
--   3. Denormalized traceability columns on ai_analysis_results so a result
--      can be traced back to its sample and origin (GPS core or pile) without
--      walking joins: sample_id, pile_id, latitude, longitude
--   4. sample_id backfill from sample_analysis_frames
--   5. pile_samplings.latitude / longitude (persist captured GPS)
--
-- Safe to re-run: every statement is IF NOT EXISTS / conditional.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. slides: batch analysis state
-- ----------------------------------------------------------------------------
ALTER TABLE public.slides
  ADD COLUMN IF NOT EXISTS analysis_status text NOT NULL DEFAULT 'none';

ALTER TABLE public.slides
  ADD COLUMN IF NOT EXISTS analysis_summary jsonb;

ALTER TABLE public.slides
  ADD COLUMN IF NOT EXISTS analysis_completed_at timestamptz;

ALTER TABLE public.slides
  ADD COLUMN IF NOT EXISTS analysis_started_at timestamptz;

-- Constrain the status domain. Added conditionally so re-runs don't error if
-- the constraint already exists.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'slides_analysis_status_check'
      AND conrelid = 'public.slides'::regclass
  ) THEN
    ALTER TABLE public.slides
      ADD CONSTRAINT slides_analysis_status_check
      CHECK (analysis_status IN ('none', 'queued', 'running', 'complete', 'failed'));
  END IF;
END $$;

-- Backfill analysis_started_at for any run already left in 'running' without
-- a start timestamp (e.g. a crash between status write and this migration).
-- Uses updated_at/created_at as the best-known age so the reaper can evaluate
-- it on its next tick instead of skipping the row forever.
UPDATE public.slides
SET analysis_started_at = COALESCE(updated_at, created_at, now())
WHERE analysis_status = 'running'
  AND analysis_started_at IS NULL;

-- ----------------------------------------------------------------------------
-- 2. ai_analysis_results: denormalized traceability
-- ----------------------------------------------------------------------------
ALTER TABLE public.ai_analysis_results
  ADD COLUMN IF NOT EXISTS sample_id uuid;

ALTER TABLE public.ai_analysis_results
  ADD COLUMN IF NOT EXISTS pile_id uuid;

ALTER TABLE public.ai_analysis_results
  ADD COLUMN IF NOT EXISTS latitude double precision;

ALTER TABLE public.ai_analysis_results
  ADD COLUMN IF NOT EXISTS longitude double precision;

-- Indexes for the two read paths: per-slide results and per-sample timelines.
CREATE INDEX IF NOT EXISTS idx_ai_analysis_results_sample_id
  ON public.ai_analysis_results (sample_id);

CREATE INDEX IF NOT EXISTS idx_ai_analysis_results_frame_id_created_at
  ON public.ai_analysis_results (frame_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Best-effort backfill of sample_id for pre-existing rows
--    (frames carry sample_id; pile_id / coords are backfilled lazily by the
--    application on the next batch run because they require per-sample lookups)
-- ----------------------------------------------------------------------------
UPDATE public.ai_analysis_results r
SET sample_id = f.sample_id
FROM public.sample_analysis_frames f
WHERE r.frame_id = f.id
  AND r.sample_id IS NULL;

-- ----------------------------------------------------------------------------
-- 4. pile_samplings: persist captured GPS coordinates
--    Previously gps_logging_enabled was stored but the actual lat/lng captured
--    at sampling time were dropped. These columns let the mobile/desktop flow
--    record the true coordinates so results can be traced to the pile origin.
-- ----------------------------------------------------------------------------
ALTER TABLE public.pile_samplings
  ADD COLUMN IF NOT EXISTS latitude double precision;

ALTER TABLE public.pile_samplings
  ADD COLUMN IF NOT EXISTS longitude double precision;
