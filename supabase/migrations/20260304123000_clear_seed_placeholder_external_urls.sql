-- Remove non-functional example.com seed URLs that can cause 404/CORS errors
-- when seeded placements are accidentally activated before real media is assigned.
UPDATE public.content_media
SET
  storage_path = COALESCE(storage_path, 'seed/placeholders/' || id::text),
  external_url = NULL,
  updated_at = NOW()
WHERE
  external_url LIKE 'https://example.com/deepsoilai/%'
  AND COALESCE((metadata ->> 'seeded')::boolean, FALSE) = TRUE;
