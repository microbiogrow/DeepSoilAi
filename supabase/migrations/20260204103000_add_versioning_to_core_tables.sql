-- Supabase Migration: Add versioning and tombstone retention
-- Applies to: slides, samples (formerly soil_samples), sample_analysis_frames

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Add versioning columns
ALTER TABLE IF EXISTS public.slides
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS public.samples
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

ALTER TABLE IF EXISTS public.sample_analysis_frames
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

-- Indices for sync performance
CREATE INDEX IF NOT EXISTS idx_slides_updated_at ON public.slides(updated_at);
CREATE INDEX IF NOT EXISTS idx_slides_is_deleted ON public.slides(is_deleted);
CREATE INDEX IF NOT EXISTS idx_samples_updated_at ON public.samples(updated_at);
CREATE INDEX IF NOT EXISTS idx_samples_is_deleted ON public.samples(is_deleted);
CREATE INDEX IF NOT EXISTS idx_sample_analysis_frames_updated_at ON public.sample_analysis_frames(updated_at);
CREATE INDEX IF NOT EXISTS idx_sample_analysis_frames_is_deleted ON public.sample_analysis_frames(is_deleted);

-- Triggers to bump version & updated_at; set deleted_at when soft-deleting
CREATE OR REPLACE FUNCTION public.ds_versioning_slides_trigger() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_deleted = TRUE AND (OLD.is_deleted IS DISTINCT FROM NEW.is_deleted) AND NEW.deleted_at IS NULL THEN
    NEW.deleted_at := NOW();
  END IF;
  NEW.updated_at := NOW();
  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ds_versioning_slides ON public.slides;
CREATE TRIGGER trg_ds_versioning_slides
BEFORE UPDATE ON public.slides
FOR EACH ROW EXECUTE FUNCTION public.ds_versioning_slides_trigger();

CREATE OR REPLACE FUNCTION public.ds_versioning_samples_trigger() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_deleted = TRUE AND (OLD.is_deleted IS DISTINCT FROM NEW.is_deleted) AND NEW.deleted_at IS NULL THEN
    NEW.deleted_at := NOW();
  END IF;
  NEW.updated_at := NOW();
  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ds_versioning_soil_samples ON public.samples;
DROP TRIGGER IF EXISTS trg_ds_versioning_samples ON public.samples;
CREATE TRIGGER trg_ds_versioning_samples
BEFORE UPDATE ON public.samples
FOR EACH ROW EXECUTE FUNCTION public.ds_versioning_samples_trigger();

CREATE OR REPLACE FUNCTION public.ds_versioning_sample_analysis_frames_trigger() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_deleted = TRUE AND (OLD.is_deleted IS DISTINCT FROM NEW.is_deleted) AND NEW.deleted_at IS NULL THEN
    NEW.deleted_at := NOW();
  END IF;
  NEW.updated_at := NOW();
  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ds_versioning_sample_analysis_frames ON public.sample_analysis_frames;
CREATE TRIGGER trg_ds_versioning_sample_analysis_frames
BEFORE UPDATE ON public.sample_analysis_frames
FOR EACH ROW EXECUTE FUNCTION public.ds_versioning_sample_analysis_frames_trigger();

-- Tombstone cleanup utility
CREATE OR REPLACE FUNCTION public.ds_cleanup_tombstones(retention_days INTEGER DEFAULT 30) RETURNS VOID AS $$
BEGIN
  DELETE FROM public.slides WHERE is_deleted = TRUE AND deleted_at < NOW() - MAKE_INTERVAL(days => retention_days);
  DELETE FROM public.samples WHERE is_deleted = TRUE AND deleted_at < NOW() - MAKE_INTERVAL(days => retention_days);
  DELETE FROM public.sample_analysis_frames WHERE is_deleted = TRUE AND deleted_at < NOW() - MAKE_INTERVAL(days => retention_days);
END;
$$ LANGUAGE plpgsql;

-- Optional scheduling with pg_cron (if enabled)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('daily_tombstone_cleanup', '0 3 * * *', $$SELECT public.ds_cleanup_tombstones(30);$$);
