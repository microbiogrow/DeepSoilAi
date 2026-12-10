-- Migration: batch-analysis progress heartbeat
--
-- The slide batch worker processes media sequentially (GPU-bound) and can run
-- for tens of minutes on large slides. Before this column the only liveness
-- signal was `analysis_started_at`, so:
--   * a single hung media download was invisible until the 45-minute reaper
--     reclaimed the run, and
--   * long-but-healthy runs could be reaped mid-flight.
--
-- `analysis_progress` carries a per-media heartbeat written before and after
-- each image: { index, total, media_id, run_key, started_at, updated_at,
-- last_status, finished_at }. The worker reaps only when the heartbeat stops
-- advancing.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.slides
  ADD COLUMN IF NOT EXISTS analysis_progress JSONB;

COMMENT ON COLUMN public.slides.analysis_progress IS
  'Per-media progress heartbeat for background slide batch analysis: index/total/media_id/run_key/started_at/updated_at/last_status/finished_at';

-- The reaper and the worker both scan for running rows.
CREATE INDEX IF NOT EXISTS idx_slides_analysis_running
  ON public.slides (analysis_started_at)
  WHERE analysis_status = 'running';
