-- Create the storage bucket for plant species images
-- The 'public' option here is set to false, meaning access is controlled by RLS policies.
-- We are adding a file size limit (e.g., 5MB) and restricting to common image types.

-- ######################################################################################
-- ## TEMPORARY WORKAROUND - 2025-05-16                                                ##
-- ## The following storage.create_bucket call is commented out due to a persistent    ##
-- ## issue in the production Supabase instance where the 'storage.create_bucket'      ##
-- ## function or the 'storage' extension itself is not correctly provisioned,         ##
-- ## leading to "function does not exist" or "extension not available" errors.        ##
-- ##                                                                                  ##
-- ## ACTION REQUIRED:                                                                 ##
-- ## 1. Manually create the 'plant-species-images' bucket in Supabase UI for both     ##
-- ##    DEV and PROD environments with the intended settings:                         ##
-- ##    - Name: plant-species-images                                                  ##
-- ##    - Public: false                                                               ##
-- ##    - File Size Limit: 5MB (or equivalent in bytes)                               ##
-- ##    - Allowed MIME Types: image/jpeg, image/png, image/gif, image/webp          ##
-- ## 2. Once Supabase support resolves the underlying platform issue, this section    ##
-- ##    should be uncommented, and this migration potentially re-evaluated or        ##
-- ##    a new corrective migration created.                                           ##
-- ######################################################################################
-- SELECT storage.create_bucket(
--     'plant-species-images'::text,
--     jsonb_build_object(
--         'public', false,
--         'fileSizeLimit', '5MB',
--         'allowedMimeTypes', array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
--     )
-- );

-- Enable Row Level Security on the storage.objects table if not already enabled.
-- This is usually enabled by default by Supabase, but it's good to ensure.
-- If it's already enabled, this command will not cause an error.
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to UPLOAD (INSERT) into the 'plant-species-images' bucket.
-- This policy ensures that only logged-in users can add files and that those files go into the correct bucket.
-- Supabase storage automatically sets the 'owner' of the object to the uploader's auth.uid().
CREATE POLICY "Authenticated users can upload plant images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'plant-species-images');

-- Policy: Allow public read access (SELECT) for images in the 'plant-species-images' bucket.
-- This allows anyone (anonymous users and authenticated users) to view the images.
CREATE POLICY "Public can read plant images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'plant-species-images');

-- Grant USAGE on schema storage to public and anon roles if they don't have it
-- This is sometimes needed for the storage functions/views to be accessible.
GRANT USAGE ON SCHEMA storage TO anon, authenticated;

-- Grant SELECT on table storage.buckets to public and anon roles if they don't have it
-- This allows clients to list buckets if needed by your application, though not strictly
-- required for just uploading/downloading from a known bucket.
GRANT SELECT ON TABLE storage.buckets TO anon, authenticated;


SELECT 'Bucket creation for plant-species-images SKIPPED (manual creation required due to platform issue). RLS policies and grants applied.'; 