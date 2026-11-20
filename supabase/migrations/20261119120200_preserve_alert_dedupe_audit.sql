-- Preserve alert audit history while allowing only one current alert per pile/kind.
-- Older unresolved duplicates are marked superseded instead of deleted.

ALTER TABLE public.pile_alerts
  ADD COLUMN IF NOT EXISTS superseded_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS superseded_by_alert_id UUID NULL REFERENCES public.pile_alerts(id) ON DELETE SET NULL;

DROP INDEX IF EXISTS public.uq_pile_alerts_current_pile_kind;

WITH ranked AS (
  SELECT
    id,
    first_value(id) OVER (
      PARTITION BY pile_id, kind
      ORDER BY fired_at DESC, id DESC
    ) AS current_id,
    row_number() OVER (
      PARTITION BY pile_id, kind
      ORDER BY fired_at DESC, id DESC
    ) AS rn
  FROM public.pile_alerts
  WHERE resolved_at IS NULL
    AND superseded_at IS NULL
)
UPDATE public.pile_alerts AS a
SET
  superseded_at = now(),
  superseded_by_alert_id = ranked.current_id
FROM ranked
WHERE a.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_pile_alerts_current_pile_kind
  ON public.pile_alerts (pile_id, kind)
  WHERE resolved_at IS NULL
    AND superseded_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pile_alerts_superseded_at
  ON public.pile_alerts (superseded_at)
  WHERE superseded_at IS NOT NULL;

COMMENT ON COLUMN public.pile_alerts.superseded_at IS
  'Set when a newer current alert for the same pile/kind replaces this one.';
COMMENT ON INDEX public.uq_pile_alerts_current_pile_kind IS
  'One current (unresolved, not superseded) alert per pile/kind; superseded alerts remain in the audit trail.';
