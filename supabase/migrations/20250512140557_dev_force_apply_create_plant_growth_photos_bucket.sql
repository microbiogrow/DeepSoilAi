-- Migration to create the 'plant-growth-photos' private storage bucket.
-- This ensures the bucket exists consistently across environments.

-- Create the 'plant-growth-photos' bucket if it doesn't exist.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'plant-growth-photos', 
    'plant-growth-photos', 
    false,  -- Private bucket
    10485760, -- 10MB limit
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/*']
)
ON CONFLICT (id) DO NOTHING;

COMMENT ON TABLE storage.buckets IS 'Supabase Storage Buckets. This entry is for the private plant-growth-photos bucket.';

-- Grant USAGE on schema storage to authenticated role (if not already granted)
-- This is often needed for RLS policies on storage.objects to function correctly for authenticated users.
GRANT USAGE ON SCHEMA storage TO authenticated; 