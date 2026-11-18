-- Prevent duplicate current alerts for the same pile/kind.
-- A current alert is one with resolved_at IS NULL. Historical/resolved alerts
-- are preserved for audit.

WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY pile_id, kind
      ORDER BY fired_at DESC
    ) AS rn
  FROM public.pile_alerts
  WHERE resolved_at IS NULL
)
DELETE FROM public.pile_alerts
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pile_alerts_current_pile_kind
  ON public.pile_alerts (pile_id, kind)
  WHERE resolved_at IS NULL;

COMMENT ON INDEX public.uq_pile_alerts_current_pile_kind IS
  'One unresolved alert per pile/kind; resolved alerts remain in the audit trail.';
