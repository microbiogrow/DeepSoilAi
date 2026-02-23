-- Store storage object location for per-request signed URL generation
alter table public.sample_frame_media
  add column if not exists bucket text,
  add column if not exists path text;

create index if not exists idx_sample_frame_media_bucket_path
  on public.sample_frame_media(bucket, path);
