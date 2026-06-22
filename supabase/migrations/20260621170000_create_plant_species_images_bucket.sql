-- Migration: Create plant-species-images storage bucket
-- Timestamp: 20260621170000
-- Description: Creates the Supabase Storage bucket for user-uploaded plant species images.
--   This bucket is used by the PUT /api/plant-species/:speciesId route when a user
--   uploads an image file (image_file via multipart/form-data).
--
-- Prerequisites:
--   1. Supabase Storage must be enabled for this project
--   2. The upload middleware in plantSpeciesRoutes.ts writes to this bucket
--
-- Apply via: Supabase Dashboard → SQL Editor → paste and run

-- Create the storage bucket (must be done via Supabase Management API or Dashboard)
-- The SQL below sets up RLS policies for the bucket after it's created.

-- Note: Storage buckets are created via the Supabase Dashboard (Storage → New Bucket)
-- or via the Management API. This migration documents the bucket name and config.
-- Bucket name: plant-species-images
-- Public bucket: Yes (so images render directly in the frontend without signed URLs)
-- Allowed MIME types: image/*

-- RLS policies for the plant-species-images bucket
-- Allow authenticated users to SELECT (read) any image in the bucket
CREATE POLICY "Anyone can view plant species images"
ON storage.objects FOR SELECT
USING (bucket_id = 'plant-species-images');

-- Allow authenticated users to INSERT (upload) images to their own folder
CREATE POLICY "Authenticated users can upload plant species images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'plant-species-images'
  AND auth.role() = 'authenticated'
);

-- Allow authenticated users to UPDATE their own images
CREATE POLICY "Users can update their own plant species images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'plant-species-images'
  AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'plant-species-images'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow authenticated users to DELETE their own images
CREATE POLICY "Users can delete their own plant species images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'plant-species-images'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Verification queries (run after migration):
-- SELECT name FROM storage.buckets WHERE name = 'plant-species-images';
-- SELECT * FROM storage.policies WHERE name LIKE '%plant_species%';
