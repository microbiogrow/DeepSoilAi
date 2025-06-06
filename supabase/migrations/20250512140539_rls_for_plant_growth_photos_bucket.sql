-- RLS Policies for 'plant-growth-photos' bucket objects
-- Replace 'plant-growth-photos' with your actual bucket name if different.

-- Ensure RLS is enabled on storage.objects (usually default, but good to confirm).
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Allow users to view/download their own files (or any public files if bucket is public)
DROP POLICY IF EXISTS "Allow authenticated user read access to their photo files" ON storage.objects;
CREATE POLICY "Allow authenticated user read access to their photo files"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'plant-growth-photos' AND
    auth.uid()::text = (storage.foldername(name))[1] -- Assumes user_id is the first folder in the path
);

-- Allow users to upload files into their own user_id folder
DROP POLICY IF EXISTS "Allow authenticated users to upload photos to their folder" ON storage.objects;
CREATE POLICY "Allow authenticated users to upload photos to their folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'plant-growth-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update/overwrite their own files (e.g., if upsert was true, or for metadata changes)
DROP POLICY IF EXISTS "Allow authenticated users to update their own photos" ON storage.objects;
CREATE POLICY "Allow authenticated users to update their own photos"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'plant-growth-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own files
DROP POLICY IF EXISTS "Allow authenticated users to delete their own photos" ON storage.objects;
CREATE POLICY "Allow authenticated users to delete their own photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'plant-growth-photos' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

-- Make sure to enable RLS on the storage.objects table if it's not already.
-- This is usually enabled by default for new projects.
-- You typically don't run "ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;" yourself,
-- as Supabase manages this. The policies achieve the per-object control. 