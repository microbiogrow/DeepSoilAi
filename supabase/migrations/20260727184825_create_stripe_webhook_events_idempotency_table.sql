-- Migration: Create stripe_webhook_events table for event-level idempotency
-- Purpose: Prevent duplicate processing of retried Stripe webhook events.
-- The webhook handler checks this table using its service_role key before
-- executing event-specific business logic.

-- ============================================================================
-- STRIPE_WEBHOOK_EVENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stripe_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-update updated_at (reuses the global trigger function)
CREATE TRIGGER tr_stripe_webhook_events_updated_at
    BEFORE UPDATE ON public.stripe_webhook_events
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_event_type
    ON public.stripe_webhook_events(event_type);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_processed_at
    ON public.stripe_webhook_events(processed_at DESC);

-- Table and column documentation
COMMENT ON TABLE public.stripe_webhook_events IS
    'Tracks Stripe webhook events that have already been processed so retries are no-ops.';
COMMENT ON COLUMN public.stripe_webhook_events.stripe_event_id IS
    'Stripe event ID (evt_*) — unique per event.';
COMMENT ON COLUMN public.stripe_webhook_events.event_type IS
    'Stripe event type, e.g. invoice.paid, checkout.session.completed.';
COMMENT ON COLUMN public.stripe_webhook_events.processed_at IS
    'Timestamp when the event was first successfully processed.';

-- RLS: deny direct access; service_role key bypasses RLS for webhook handler
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
