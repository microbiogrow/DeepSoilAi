-- Migration: Add turn policy evaluation columns to piles + create pile_alerts table
-- Date: 2026-04-22
-- Purpose: Power the autonomous compost turn coach — stores computed urgency state
--          directly on piles for cheap reads, and records a full audit trail of
--          alerts with acknowledgement tracking for compliance clients.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. New enum types
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'turn_severity') THEN
    CREATE TYPE public.turn_severity AS ENUM (
      'ok',
      'due-soon',
      'due',
      'overdue',
      'warning',
      'danger'
    );
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'safety_flag') THEN
    CREATE TYPE public.safety_flag AS ENUM (
      'overheat-warning',
      'overheat-danger'
    );
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pile_alert_kind') THEN
    CREATE TYPE public.pile_alert_kind AS ENUM (
      'turn-due',
      'turn-overdue',
      'stale-data',
      'overheat-warning',
      'overheat-danger'
    );
  END IF;
END
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Add turn-policy columns to piles
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.piles
  ADD COLUMN IF NOT EXISTS next_turn_due_at         TIMESTAMPTZ     NULL,
  ADD COLUMN IF NOT EXISTS turn_severity            public.turn_severity  NOT NULL DEFAULT 'ok',
  ADD COLUMN IF NOT EXISTS safety_flag              public.safety_flag    NULL,
  ADD COLUMN IF NOT EXISTS turn_policy_reason       TEXT            NULL,
  ADD COLUMN IF NOT EXISTS turn_policy_evaluated_at TIMESTAMPTZ     NULL;

COMMENT ON COLUMN public.piles.next_turn_due_at          IS 'Computed timestamp by which the pile must next be turned. Updated on every temperature reading write and by the scheduled sweep.';
COMMENT ON COLUMN public.piles.turn_severity             IS 'Current urgency level computed by the turn policy engine. One of: ok, due-soon, due, overdue, warning, danger.';
COMMENT ON COLUMN public.piles.safety_flag               IS 'Raised when pile temperature reaches overheat-warning (165–169 °F) or overheat-danger (≥170 °F). Null otherwise.';
COMMENT ON COLUMN public.piles.turn_policy_reason        IS 'Human-readable explainer produced by the policy engine. Displayed directly in the UI.';
COMMENT ON COLUMN public.piles.turn_policy_evaluated_at  IS 'Timestamp of the last time the turn policy was evaluated for this pile.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. pile_alerts — audit trail of alerts with acknowledgement tracking
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.pile_alerts (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  pile_id          UUID         NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
  user_id          UUID         NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind             public.pile_alert_kind  NOT NULL,
  severity         public.turn_severity   NOT NULL,
  safety_flag      public.safety_flag     NULL,
  message          TEXT         NOT NULL,
  -- Snapshot of the pile state at time of alert for compliance audit
  snapshot         JSONB        NOT NULL DEFAULT '{}'::jsonb,
  fired_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  -- Acknowledgement — null until a user confirms they have seen / acted on it
  acknowledged_at  TIMESTAMPTZ  NULL,
  acknowledged_by  UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  -- Soft cycle marker: null = current cycle, set to fired_at when a turn resolves it
  resolved_at      TIMESTAMPTZ  NULL
);

-- Indexes for common access patterns
CREATE INDEX IF NOT EXISTS idx_pile_alerts_pile_id_fired
  ON public.pile_alerts (pile_id, fired_at DESC);

CREATE INDEX IF NOT EXISTS idx_pile_alerts_user_unack
  ON public.pile_alerts (user_id, acknowledged_at)
  WHERE acknowledged_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pile_alerts_kind_severity
  ON public.pile_alerts (kind, severity);

COMMENT ON TABLE public.pile_alerts IS
  'Audit trail of turn-due, overdue, and overheat alerts for compost piles. Each alert records the pile state at the time of firing and tracks acknowledgement for compliance reporting.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Row Level Security for pile_alerts
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.pile_alerts ENABLE ROW LEVEL SECURITY;

-- Users see alerts for their own piles
DROP POLICY IF EXISTS "Users can view their own pile alerts" ON public.pile_alerts;
CREATE POLICY "Users can view their own pile alerts"
  ON public.pile_alerts
  FOR SELECT
  USING (user_id = auth.uid());

-- Users can acknowledge their own alerts (UPDATE acknowledged_at only)
DROP POLICY IF EXISTS "Users can acknowledge their own pile alerts" ON public.pile_alerts;
CREATE POLICY "Users can acknowledge their own pile alerts"
  ON public.pile_alerts
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Service role has full access (backend/cron inserts)
DROP POLICY IF EXISTS "Service role full access pile alerts" ON public.pile_alerts;
CREATE POLICY "Service role full access pile alerts"
  ON public.pile_alerts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Helper index: fast lookup of piles needing scheduled evaluation
-- ─────────────────────────────────────────────────────────────────────────────

-- Active composting stages per the canonical pile_stage enum. The values
-- Thermophilic, Mesophilic, and Maturation are added to the enum by the
-- preceding migration 20260422090000_align_pile_stage_enum.sql.
CREATE INDEX IF NOT EXISTS idx_piles_active_stages_eval
  ON public.piles (turn_policy_evaluated_at)
  WHERE current_stage IN ('Prep', 'Active', 'Thermophilic', 'Mesophilic', 'Maturation');
