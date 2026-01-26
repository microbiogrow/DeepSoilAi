-- Migration: Create Xylo Indexing Queue
-- Path: supabase/migrations/20260125123000_create_xylo_indexing_queue.sql
-- Description: Adds a simple queue table for deferred Xylo indexing jobs

CREATE TABLE IF NOT EXISTS public.xylo_indexing_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'deleted')),
    payload JSONB,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_xylo_indexing_queue_status_created_at
    ON public.xylo_indexing_queue (status, created_at);

COMMENT ON TABLE public.xylo_indexing_queue IS 'Lightweight queue for Xylo indexing jobs emitted from triggers/functions/services.';
COMMENT ON COLUMN public.xylo_indexing_queue.entity_type IS 'Xylo entity type to index (e.g., compost_pile, garden_bed, plant, application_event).';
COMMENT ON COLUMN public.xylo_indexing_queue.entity_id IS 'Primary entity identifier as text (UUIDs are stringified).';
COMMENT ON COLUMN public.xylo_indexing_queue.action IS 'Indexing action: created, updated, or deleted.';
COMMENT ON COLUMN public.xylo_indexing_queue.payload IS 'Optional JSON snapshot or minimal info needed to build the Xylo document.';
COMMENT ON COLUMN public.xylo_indexing_queue.status IS 'Queue status: pending, processing, or failed.';
COMMENT ON COLUMN public.xylo_indexing_queue.attempts IS 'Number of processing attempts for this job.';
COMMENT ON COLUMN public.xylo_indexing_queue.last_error IS 'Last error message from a failed processing attempt.';

-- Simple trigger to keep updated_at current
CREATE OR REPLACE FUNCTION public.update_xylo_indexing_queue_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trigger_xylo_indexing_queue_updated_at'
    ) THEN
        CREATE TRIGGER trigger_xylo_indexing_queue_updated_at
            BEFORE UPDATE ON public.xylo_indexing_queue
            FOR EACH ROW
            EXECUTE FUNCTION public.update_xylo_indexing_queue_updated_at();
    END IF;
END;
$$;
