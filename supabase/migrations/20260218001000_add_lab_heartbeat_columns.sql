-- Migration: Add heartbeat and sync tracking columns to labs table
-- Enables connection health diagnostics for cloud ↔ desktop alignment

ALTER TABLE public.labs
  ADD COLUMN IF NOT EXISTS last_sync_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_desktop_heartbeat_at TIMESTAMPTZ;

COMMENT ON COLUMN public.labs.last_sync_at IS 'Updated on each successful /sync/delta or /sync/changes call for this lab';
COMMENT ON COLUMN public.labs.last_desktop_heartbeat_at IS 'Updated by Desktop heartbeat endpoint every ~60s while Desktop is running';
