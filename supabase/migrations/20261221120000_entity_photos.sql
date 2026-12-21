-- Migration: entity_photos — polymorphic photo support for garden beds and facilities.
--
-- Mirrors the verified plant_growth_photos pattern (Phase 0 prod verification,
-- 2026-12-21): public-read bucket with 10 MB image limit, owner-folder storage
-- layout {user_id}/{entity_id}/{filename}, owner-only table RLS. The backend
-- uses the service role key, so RLS here is defense-in-depth.
--
-- Polymorphic by design: entity_type IN ('garden_bed', 'facility') + entity_id.
-- No FK on entity_id (a polymorphic reference cannot carry a single FK);
-- ownership is enforced in the API service layer, and the cleanup triggers
-- below remove photos automatically when their entity is deleted.
--
-- Idempotent: safe to re-run.

-- 1. Table ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.entity_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  user_id UUID NOT NULL,
  photo_url TEXT NOT NULL,
  thumbnail_url TEXT,
  caption TEXT,
  taken_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.entity_photos
  DROP CONSTRAINT IF EXISTS entity_photos_entity_type_check;
ALTER TABLE public.entity_photos
  ADD CONSTRAINT entity_photos_entity_type_check
  CHECK (entity_type IN ('garden_bed', 'facility'));

CREATE INDEX IF NOT EXISTS idx_entity_photos_entity
  ON public.entity_photos (entity_type, entity_id, taken_at DESC);
CREATE INDEX IF NOT EXISTS idx_entity_photos_user
  ON public.entity_photos (user_id);

COMMENT ON TABLE public.entity_photos IS
  'Photos attached to garden beds or facilities (polymorphic entity_type + entity_id)';
COMMENT ON COLUMN public.entity_photos.entity_type IS
  'garden_bed -> entity_id references public.garden_beds; facility -> public.facilities';
COMMENT ON COLUMN public.entity_photos.thumbnail_url IS
  'Reserved for thumbnail generation; currently null (same as plant_growth_photos)';

-- updated_at trigger (matches plant_growth_photos and recent migration convention)
DROP TRIGGER IF EXISTS set_entity_photos_updated_at ON public.entity_photos;
CREATE TRIGGER set_entity_photos_updated_at
  BEFORE UPDATE ON public.entity_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Orphan cleanup when the referenced entity is deleted --------------------

CREATE OR REPLACE FUNCTION public.cleanup_entity_photos()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.entity_photos
   WHERE entity_type = TG_ARGV[0]::text
     AND entity_id = OLD.id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_entity_photos_cleanup_garden_beds ON public.garden_beds;
CREATE TRIGGER trg_entity_photos_cleanup_garden_beds
  AFTER DELETE ON public.garden_beds
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_entity_photos('garden_bed');

DROP TRIGGER IF EXISTS trg_entity_photos_cleanup_facilities ON public.facilities;
CREATE TRIGGER trg_entity_photos_cleanup_facilities
  AFTER DELETE ON public.facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_entity_photos('facility');

-- 3. Storage bucket (public-read, mirrors plant-growth-photos prod config) ---

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'garden-entity-photos',
  'garden-entity-photos',
  true,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/*']
)
ON CONFLICT (id) DO UPDATE SET
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies (owner-folder layout: {user_id}/{entity_id}/{filename}).
-- Names must differ from the plant-growth-photos policies on storage.objects.
-- The bucket is public-read, so these authenticated policies are
-- defense-in-depth for direct storage API access.

DROP POLICY IF EXISTS "Users can read their own entity photo files" ON storage.objects;
CREATE POLICY "Users can read their own entity photo files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'garden-entity-photos'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can upload entity photos to their folder" ON storage.objects;
CREATE POLICY "Users can upload entity photos to their folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'garden-entity-photos'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can update their own entity photos" ON storage.objects;
CREATE POLICY "Users can update their own entity photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'garden-entity-photos'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users can delete their own entity photos" ON storage.objects;
CREATE POLICY "Users can delete their own entity photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'garden-entity-photos'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

-- 4. Table RLS (owner-only, mirrors plant_growth_photos policies) -------------

ALTER TABLE public.entity_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own entity photos" ON public.entity_photos;
CREATE POLICY "Users can view their own entity photos"
  ON public.entity_photos FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert their own entity photos" ON public.entity_photos;
CREATE POLICY "Users can insert their own entity photos"
  ON public.entity_photos FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update their own entity photos" ON public.entity_photos;
CREATE POLICY "Users can update their own entity photos"
  ON public.entity_photos FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete their own entity photos" ON public.entity_photos;
CREATE POLICY "Users can delete their own entity photos"
  ON public.entity_photos FOR DELETE
  USING (user_id = auth.uid());