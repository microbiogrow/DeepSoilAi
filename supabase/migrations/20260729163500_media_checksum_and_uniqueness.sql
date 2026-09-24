-- Migration: Add checksum columns to media tables and enforce uniqueness
-- Purpose:
--   Phase 0.11 — Checksum verification for upload integrity
--   Phase 0.12 — DB-level idempotency for media links
--
-- Adds SHA-256 checksum to media_assets and sample_frame_media so the backend
-- can verify upload integrity and reject duplicates at the database level.
-- Also adds a unique index on (entity_type, entity_id, bucket, path) so
-- retried uploads that would create duplicate rows are rejected or silently
-- accepted (idempotent).

-- ============================================================================
-- 1. ADD CHECKSUM COLUMNS
-- ============================================================================

ALTER TABLE public.media_assets
ADD COLUMN IF NOT EXISTS checksum TEXT NULL;

COMMENT ON COLUMN public.media_assets.checksum IS 'SHA-256 hex digest of the uploaded file — computed by the client before upload';

ALTER TABLE public.sample_frame_media
ADD COLUMN IF NOT EXISTS checksum TEXT NULL;

COMMENT ON COLUMN public.sample_frame_media.checksum IS 'SHA-256 hex digest of the media file — mirrors media_assets.checksum for the linked record';

-- ============================================================================
-- 2. ADD MEDIA ASSETS UNIQUE INDEX (idempotency gate)
--    Prevents duplicate media_assets rows for the same logical file.
--    NULLS NOT DISTINCT: two NULL checksums are considered equal, so a
--    single null-checksum row is allowed per (entity_type, entity_id,
--    bucket, path) tuple.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_media_assets_entity_file
  ON public.media_assets (entity_type, entity_id, bucket, path)
  NULLS NOT DISTINCT;

COMMENT ON INDEX public.uq_media_assets_entity_file
  IS 'Ensures at most one media_assets row per (entity_type, entity_id, bucket, path) — provides DB-level idempotency for media link retries';

-- ============================================================================
-- 3. ADD SAMPLE_FRAME_MEDIA UNIQUE INDEX
--    Prevents duplicate frame-media links for the same frame+bucket+path.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 3.0 DEDUPE FIRST
--     bucket/path are nullable here, and NULLS NOT DISTINCT treats every
--     (frame_id, NULL, NULL) placeholder row as equal. Production contains
--     duplicates, which made CREATE UNIQUE INDEX fail with SQLSTATE 23505.
--     Keep exactly one row per (frame_id, bucket, path) before indexing.
-- ----------------------------------------------------------------------------
DELETE FROM public.sample_frame_media
WHERE ctid IN (
  SELECT ctid
  FROM (
    SELECT ctid,
           row_number() OVER (
             PARTITION BY frame_id, bucket, path
             ORDER BY ctid
           ) AS rn
    FROM public.sample_frame_media
  ) dupes
  WHERE rn > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sample_frame_media_link
  ON public.sample_frame_media (frame_id, bucket, path)
  NULLS NOT DISTINCT;

COMMENT ON INDEX public.uq_sample_frame_media_link
  IS 'Ensures at most one sample_frame_media row per (frame_id, bucket, path) — idempotent link upserts';
