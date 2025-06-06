-- Create Supabase Storage bucket for Xylo report images
INSERT INTO storage.buckets (id, name, public, avif_autodetection, file_size_limit, allowed_mime_types)
VALUES ('xylo_report_images', 'xylo_report_images', FALSE, FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Comments for the bucket
COMMENT ON TABLE storage.buckets IS 'Supabase Storage Buckets. This one is for Xylo report images.';

-- RLS Policies for xylo_report_images bucket

-- Allow users to upload images to their own folder within the bucket
DROP POLICY IF EXISTS "Allow users to upload to their own xylo_report_images folder" ON storage.objects;
CREATE POLICY "Allow users to upload to their own xylo_report_images folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'xylo_report_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to read images from their own folder
DROP POLICY IF EXISTS "Allow users to read their own xylo_report_images" ON storage.objects;
CREATE POLICY "Allow users to read their own xylo_report_images"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'xylo_report_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update images in their own folder
DROP POLICY IF EXISTS "Allow users to update their own xylo_report_images" ON storage.objects;
CREATE POLICY "Allow users to update their own xylo_report_images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'xylo_report_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'xylo_report_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete images from their own folder
DROP POLICY IF EXISTS "Allow users to delete their own xylo_report_images" ON storage.objects;
CREATE POLICY "Allow users to delete their own xylo_report_images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'xylo_report_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Note on folder structure:
-- It is assumed that images will be stored in a path like: 'user_id/image_file_name.jpg'
-- The RLS policies ensure that a user can only access/manipulate objects within their designated 'user_id' folder. 