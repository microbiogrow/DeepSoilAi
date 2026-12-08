-- Migration: Add custody event types used by the GPS/custody rebuild.
-- Date: 2026-12-08
--
-- Enum values are added in their own migration so later migrations can safely
-- insert rows using them (PostgreSQL cannot use a new enum value in the same
-- transaction that adds it).

ALTER TYPE public.custody_event_type ADD VALUE IF NOT EXISTS 'collected';
ALTER TYPE public.custody_event_type ADD VALUE IF NOT EXISTS 'core_added';
ALTER TYPE public.custody_event_type ADD VALUE IF NOT EXISTS 'sampling_design_updated';
ALTER TYPE public.custody_event_type ADD VALUE IF NOT EXISTS 'report_generated';
ALTER TYPE public.custody_event_type ADD VALUE IF NOT EXISTS 'corrected';
