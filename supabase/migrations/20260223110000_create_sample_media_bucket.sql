-- Create dedicated private bucket for sample/frame media
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sample-media',
  'sample-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
