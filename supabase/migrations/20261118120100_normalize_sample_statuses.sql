-- ============================================================================
-- Normalize legacy sample status values to the canonical vocabulary.
--
-- Legacy aliases:
--   pending -> draft
--   in_progress -> analysis_in_progress
--   complete -> analysis_complete
--   Awaiting-Analysis / awaiting-analysis -> awaiting_analysis
--
-- Safe to re-run.
-- ============================================================================

UPDATE public.samples
SET status = 'draft'
WHERE status = 'pending' OR status IS NULL;

UPDATE public.samples
SET status = 'analysis_in_progress'
WHERE status = 'in_progress';

UPDATE public.samples
SET status = 'analysis_complete'
WHERE status = 'complete';

UPDATE public.samples
SET status = 'awaiting_analysis'
WHERE status IN ('Awaiting-Analysis', 'awaiting-analysis', 'awaiting_analysis');
