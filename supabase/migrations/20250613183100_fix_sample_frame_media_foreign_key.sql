-- Step 1: Drop the incorrect foreign key constraint from the media table.
ALTER TABLE public.sample_frame_media
DROP CONSTRAINT sample_frame_media_frame_id_fkey;

-- Step 2: Add the correct foreign key constraint that points to the right table.
ALTER TABLE public.sample_frame_media
ADD CONSTRAINT sample_frame_media_frame_id_fkey
FOREIGN KEY (frame_id)
REFERENCES public.sample_analysis_frames(id)
ON DELETE CASCADE; 