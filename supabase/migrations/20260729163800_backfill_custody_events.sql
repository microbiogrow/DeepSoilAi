-- Migration: Backfill custody events from existing mutable fields
-- Purpose: Phase 0.16 — Derive initial sample_custody_events rows from
--          existing samples.lab_status, processing_lab_id, lab_received_at,
--          and samples.received_at.
--
-- This is a best-effort backfill. Samples with ambiguous or missing data
-- are LEFT alone — the backfill only inserts events when the data clearly
-- indicates a lab handoff occurred.

-- ============================================================================
-- 1. BACKFILL 'received' EVENTS
--    For every sample that has both a processing_lab_id and a lab_received_at
--    or received_at timestamp, insert a 'received' custody event.
-- ============================================================================

INSERT INTO public.sample_custody_events (
  sample_id,
  event_type,
  actor_lab_id,
  actor_user_id,
  timestamp,
  notes
)
SELECT
  s.id AS sample_id,
  'received'::public.custody_event_type,
  s.processing_lab_id AS actor_lab_id,
  s.user_id AS actor_user_id,
  COALESCE(s.lab_received_at, s.received_at, s.updated_at) AS timestamp,
  'Backfilled from samples.lab_received_at / samples.received_at during Phase 0.16 custody migration' AS notes
FROM public.samples s
WHERE s.processing_lab_id IS NOT NULL
  AND (s.lab_received_at IS NOT NULL OR s.received_at IS NOT NULL)
  AND NOT EXISTS (
    -- Don't insert if an event already exists for this sample+type with similar timestamp
    SELECT 1 FROM public.sample_custody_events e
    WHERE e.sample_id = s.id
      AND e.event_type = 'received'
  );

-- ============================================================================
-- 2. BACKFILL 'processing_started' EVENTS
--    For samples with lab_status = 'in_progress' and a processing_lab_id.
-- ============================================================================

INSERT INTO public.sample_custody_events (
  sample_id,
  event_type,
  actor_lab_id,
  actor_user_id,
  timestamp,
  notes
)
SELECT
  s.id AS sample_id,
  'processing_started'::public.custody_event_type,
  s.processing_lab_id AS actor_lab_id,
  s.user_id AS actor_user_id,
  s.updated_at AS timestamp,
  'Backfilled from samples.lab_status = in_progress during Phase 0.16 custody migration' AS notes
FROM public.samples s
WHERE s.processing_lab_id IS NOT NULL
  AND s.lab_status = 'in_progress'
  AND NOT EXISTS (
    SELECT 1 FROM public.sample_custody_events e
    WHERE e.sample_id = s.id
      AND e.event_type = 'processing_started'
  );

-- ============================================================================
-- 3. BACKFILL 'completed' EVENTS
--    For samples with lab_status = 'complete'.
-- ============================================================================

INSERT INTO public.sample_custody_events (
  sample_id,
  event_type,
  actor_lab_id,
  actor_user_id,
  timestamp,
  notes
)
SELECT
  s.id AS sample_id,
  'completed'::public.custody_event_type,
  s.processing_lab_id AS actor_lab_id,
  s.user_id AS actor_user_id,
  s.updated_at AS timestamp,
  'Backfilled from samples.lab_status = complete during Phase 0.16 custody migration' AS notes
FROM public.samples s
WHERE s.lab_status = 'complete'
  AND NOT EXISTS (
    SELECT 1 FROM public.sample_custody_events e
    WHERE e.sample_id = s.id
      AND e.event_type = 'completed'
  );

-- ============================================================================
-- 4. LINK EVENTS BY PRIOR_EVENT_ID
--    For each sample, chain events together in timestamp order.
--    Each event's prior_event_id points to the immediately preceding event
--    for that sample.
-- ============================================================================

WITH ordered AS (
  SELECT
    id,
    sample_id,
    timestamp,
    LAG(id) OVER (PARTITION BY sample_id ORDER BY timestamp, created_at) AS prev_id
  FROM public.sample_custody_events
  WHERE prior_event_id IS NULL  -- Only link unlinked events
)
UPDATE public.sample_custody_events e
SET prior_event_id = o.prev_id
FROM ordered o
WHERE e.id = o.id
  AND o.prev_id IS NOT NULL;

-- no-op trigger comment (Forgejo dispatch check); content change, same version, safe for db push

-- diag marker v2 (Forgejo repair-step visibility check)

-- diag marker v3 (post password-rotation auth check)
