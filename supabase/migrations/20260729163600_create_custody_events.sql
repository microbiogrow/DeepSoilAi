-- Migration: Create sample_custody_events table — append-only chain of custody
-- Purpose: Phase 0.16 — Replace mutable custody fields with an immutable event ledger.
--
-- Every physical handoff, lab receipt, processing step, and status change is
-- recorded as an append-only row. Updates and deletes are denied via RLS.
-- A trigger keeps samples.lab_status / processing_lab_id as a denormalized
-- read projection for backward compatibility.

-- ============================================================================
-- 1. CREATE EVENT TYPE ENUM
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE public.custody_event_type AS ENUM (
    'submitted',           -- User sent sample to lab
    'shipment_handoff',    -- Carrier picked up / user dropped off
    'received',            -- Lab confirms physical receipt
    'rejected',            -- Lab rejects (wrong container, damaged, etc.)
    'processing_started',  -- Lab begins processing (dilutions, slides)
    'slide_created',       -- A new slide was prepared
    'media_delivered',     -- Microscope image/video linked to cloud
    'analysis_requested',  -- User or lab initiates paid analysis
    'analysis_completed',  -- AI analysis run completed
    'completed',           -- All lab work done
    'returned',            -- Physical sample returned to user
    'disposed',            -- Sample disposed of by lab
    'note'                 -- Free-text operator note (no state change)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 2. CREATE CUSTODY EVENTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_custody_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE CASCADE,
    event_type public.custody_event_type NOT NULL,
    actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_lab_id UUID REFERENCES public.labs(id) ON DELETE SET NULL,
    device_id TEXT,               -- Desktop session / device identifier
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    location_notes TEXT,          -- Where the event happened
    shipment_method public.shipping_method,  -- Reuses existing enum from Phase 7
    tracking_number TEXT,         -- Carrier tracking number
    prior_event_id UUID REFERENCES public.sample_custody_events(id) ON DELETE SET NULL,  -- Chain linkage
    notes TEXT,                   -- Free-text operator notes
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    -- NOTE: There is NO updated_at column. These rows are immutable.
);

COMMENT ON TABLE public.sample_custody_events IS 'Append-only chain-of-custody ledger. Rows are INSERT-only — never updated or deleted.';
COMMENT ON COLUMN public.sample_custody_events.actor_user_id IS 'User or lab operator who performed this action';
COMMENT ON COLUMN public.sample_custody_events.actor_lab_id IS 'Lab performing or receiving this action';
COMMENT ON COLUMN public.sample_custody_events.device_id IS 'Desktop session or device identifier for lab operations';
COMMENT ON COLUMN public.sample_custody_events.prior_event_id IS 'Links to the previous custody event, forming an unbroken chain';
COMMENT ON COLUMN public.sample_custody_events.shipment_method IS 'Reuses public.shipping_method enum from Phase 7 sampling design migration';

-- ============================================================================
-- 3. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_custody_events_sample
  ON public.sample_custody_events (sample_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_custody_events_lab
  ON public.sample_custody_events (actor_lab_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_custody_events_type
  ON public.sample_custody_events (event_type, timestamp DESC);

-- ============================================================================
-- 4. ROW-LEVEL SECURITY
-- ============================================================================

ALTER TABLE public.sample_custody_events ENABLE ROW LEVEL SECURITY;

-- Anyone who can see the parent sample can see its custody events.
CREATE POLICY "Users can view custody events for their own samples"
  ON public.sample_custody_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.samples
      WHERE samples.id = sample_custody_events.sample_id
        AND samples.user_id = auth.uid()
    )
  );

-- Lab operators can view events for samples assigned to their lab.
CREATE POLICY "Lab operators can view custody events for assigned samples"
  ON public.sample_custody_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.samples
      WHERE samples.id = sample_custody_events.sample_id
        AND samples.processing_lab_id = actor_lab_id
        AND EXISTS (
          SELECT 1 FROM public.lab_operators
          WHERE lab_operators.lab_id = samples.processing_lab_id
            AND lab_operators.user_id = auth.uid()
        )
    )
  );

-- Authenticated users can INSERT events — business logic gates
-- (lab operator + submission assignment) enforced at the application level.
CREATE POLICY "Authenticated users can insert custody events"
  ON public.sample_custody_events
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Explicit DENY for UPDATE and DELETE — events are immutable.
CREATE POLICY "Custody events are append-only — no updates"
  ON public.sample_custody_events
  FOR UPDATE
  USING (false);

CREATE POLICY "Custody events are append-only — no deletes"
  ON public.sample_custody_events
  FOR DELETE
  USING (false);

-- ============================================================================
-- 5. DENORMALIZED PROJECTION TRIGGER
--    Keeps samples.lab_status and samples.processing_lab_id in sync with the
--    latest custody event so existing code continues to work.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_sample_custody_projection()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the sample's denormalized fields from the new event
  UPDATE public.samples
  SET
    lab_status = CASE
      WHEN NEW.event_type = 'submitted' THEN 'pending'
      WHEN NEW.event_type = 'received' THEN 'received'
      WHEN NEW.event_type = 'rejected' THEN 'rejected'
      WHEN NEW.event_type = 'processing_started' THEN 'in_progress'
      WHEN NEW.event_type = 'completed' THEN 'complete'
      WHEN NEW.event_type = 'returned' THEN 'returned'
      WHEN NEW.event_type = 'disposed' THEN 'disposed'
      ELSE lab_status  -- Keep existing for informational events
    END,
    processing_lab_id = CASE
      WHEN NEW.actor_lab_id IS NOT NULL AND NEW.event_type IN ('received', 'processing_started', 'slide_created', 'media_delivered', 'completed') THEN NEW.actor_lab_id
      WHEN NEW.event_type = 'rejected' THEN NULL
      ELSE processing_lab_id
    END,
    lab_received_at = CASE
      WHEN NEW.event_type = 'received' AND NEW.timestamp IS NOT NULL THEN NEW.timestamp
      ELSE lab_received_at
    END,
    updated_at = NOW()
  WHERE samples.id = NEW.sample_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.update_sample_custody_projection()
  IS 'Keeps samples.lab_status, processing_lab_id, and lab_received_at in sync with the latest custody event';

-- Attach the trigger
DROP TRIGGER IF EXISTS tr_custody_event_projection ON public.sample_custody_events;
CREATE TRIGGER tr_custody_event_projection
  AFTER INSERT ON public.sample_custody_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_sample_custody_projection();
