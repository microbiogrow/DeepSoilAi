-- Create the storage bucket for plant species images
-- This migration ensures the 'plant-species-images' bucket exists with the correct settings and RLS policies.

-- Create the bucket if it doesn't exist. Settings are applied here.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('plant-species-images', 'plant-species-images', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE storage.buckets IS 'Supabase Storage Buckets. This entry is for plant species images.';

-- Enable Row Level Security on the storage.objects table if not already enabled.
-- This is usually enabled by default by Supabase, but it's good to ensure.
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to UPLOAD (INSERT) into the 'plant-species-images' bucket.
DROP POLICY IF EXISTS "Authenticated users can upload plant images" ON storage.objects;
CREATE POLICY "Authenticated users can upload plant images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'plant-species-images');

-- Policy: Allow public read access (SELECT) for images in the 'plant-species-images' bucket.
DROP POLICY IF EXISTS "Public can read plant images" ON storage.objects;
CREATE POLICY "Public can read plant images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'plant-species-images');

-- Grant USAGE on schema storage to public and anon roles if they don't have it
GRANT USAGE ON SCHEMA storage TO anon, authenticated;

-- Grant SELECT on table storage.buckets to public and anon roles if they don't have it
GRANT SELECT ON TABLE storage.buckets TO anon, authenticated; 