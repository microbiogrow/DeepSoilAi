-- Migration to create the 'plant-photos' private storage bucket and its RLS policies.
-- This ensures the bucket exists consistently across environments.

-- Create the 'plant-photos' bucket if it doesn't exist.
-- It's private, with no specific file size limit or MIME type restrictions initially.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('plant-photos', 'plant-photos', false, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE storage.buckets IS 'Supabase Storage Buckets. This entry is for the private plant-photos bucket.';

-- Ensure RLS is enabled on storage.objects (usually default, but good to confirm).
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Allow authenticated users to UPLOAD to their own folder in 'plant-photos'.
-- Assumes files are stored like 'user_id/filename.jpg'.
DROP POLICY IF EXISTS "Authenticated users can upload to their plant-photos folder" ON storage.objects;
CREATE POLICY "Authenticated users can upload to their plant-photos folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'plant-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- RLS Policy: Allow authenticated users to READ/SELECT from their own folder in 'plant-photos'.
DROP POLICY IF EXISTS "Authenticated users can select from their plant-photos folder" ON storage.objects;
CREATE POLICY "Authenticated users can select from their plant-photos folder"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'plant-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- RLS Policy: Allow authenticated users to UPDATE files in their own folder in 'plant-photos'.
DROP POLICY IF EXISTS "Authenticated users can update files in their plant-photos folder" ON storage.objects;
CREATE POLICY "Authenticated users can update files in their plant-photos folder"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'plant-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
    bucket_id = 'plant-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- RLS Policy: Allow authenticated users to DELETE files from their own folder in 'plant-photos'.
DROP POLICY IF EXISTS "Authenticated users can delete files from their plant-photos folder" ON storage.objects;
CREATE POLICY "Authenticated users can delete files from their plant-photos folder"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'plant-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- Grant USAGE on schema storage to authenticated role (if not already granted)
GRANT USAGE ON SCHEMA storage TO authenticated; 