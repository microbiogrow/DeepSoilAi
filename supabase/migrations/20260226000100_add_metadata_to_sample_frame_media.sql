-- Add metadata JSONB column to sample_frame_media so desktop organism/microscope
-- data can travel alongside the media row (eliminates 42703 insert failures).
ALTER TABLE public.sample_frame_media
  ADD COLUMN IF NOT EXISTS metadata JSONB;

COMMENT ON COLUMN public.sample_frame_media.metadata IS
  'Per-media metadata from desktop: organism data, microscope settings, capture context';
