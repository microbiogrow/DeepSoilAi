-- Migration to create the 'plant-photos' storage bucket if it doesn't already exist.

DO $$
BEGIN
  -- Check if the bucket named 'plant-photos' already exists in the storage.buckets table.
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'plant-photos') THEN
    -- If the bucket does not exist, insert it into the storage.buckets table.
    -- It is created as a private bucket (public = false).
    -- file_size_limit is set to NULL for no limit.
    -- allowed_mime_types is set to NULL for no restrictions.
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('plant-photos', 'plant-photos', false, null, null);

    RAISE NOTICE 'Bucket "plant-photos" created successfully.';
  ELSE
    -- If the bucket already exists, do nothing and raise a notice.
    RAISE NOTICE 'Bucket "plant-photos" already exists, skipping creation.';
  END IF;
END $$;
