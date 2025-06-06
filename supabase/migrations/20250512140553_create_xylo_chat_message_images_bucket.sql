-- Create Supabase Storage bucket for Xylo chat message images
INSERT INTO storage.buckets (id, name, public, avif_autodetection, file_size_limit, allowed_mime_types)
VALUES ('xylo_chat_message_images', 'xylo_chat_message_images', TRUE, FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Comments for the bucket
COMMENT ON TABLE storage.buckets IS 'Supabase Storage Buckets. This one is for Xylo chat message images.';

-- RLS Policies for xylo_chat_message_images bucket

-- Allow authenticated users to upload images to their own folder within the bucket
DROP POLICY IF EXISTS "Allow authenticated users to upload to their own xylo_chat_message_images folder" ON storage.objects;
CREATE POLICY "Allow authenticated users to upload to their own xylo_chat_message_images folder" 
ON storage.objects 
FOR INSERT 
TO authenticated 
WITH CHECK (
  bucket_id = 'xylo_chat_message_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow public read access to images in the bucket as URLs will be stored in chat history
DROP POLICY IF EXISTS "Allow public read access to xylo_chat_message_images" ON storage.objects;
CREATE POLICY "Allow public read access to xylo_chat_message_images" 
ON storage.objects 
FOR SELECT 
TO public 
USING (
  bucket_id = 'xylo_chat_message_images'
);

-- Allow users to update images in their own folder (e.g., if a message is edited and image replaced)
DROP POLICY IF EXISTS "Allow users to update their own xylo_chat_message_images" ON storage.objects;
CREATE POLICY "Allow users to update their own xylo_chat_message_images" 
ON storage.objects 
FOR UPDATE 
TO authenticated 
USING (
  bucket_id = 'xylo_chat_message_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'xylo_chat_message_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete images from their own folder (e.g., if a message with an image is deleted)
DROP POLICY IF EXISTS "Allow users to delete their own xylo_chat_message_images" ON storage.objects;
CREATE POLICY "Allow users to delete their own xylo_chat_message_images" 
ON storage.objects 
FOR DELETE 
TO authenticated 
USING (
  bucket_id = 'xylo_chat_message_images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Note on folder structure:
-- It is assumed that images will be stored in a path like: 'user_id/image_file_name.jpg'
-- The RLS policies ensure that a user can only upload/update/delete objects within their designated 'user_id' folder.
-- Public read access is granted to all objects in this bucket due to the nature of sharing image URLs in chat messages. 