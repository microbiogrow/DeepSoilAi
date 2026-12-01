-- Repoint sample_frame_media and sample_frame_data to the canonical frames table.
-- The legacy constraints retained their old soil_* names when the tables were
-- renamed, so the earlier canonicalization migration did not drop them.

BEGIN;

ALTER TABLE public.sample_frame_media
    DROP CONSTRAINT IF EXISTS soil_sample_frame_media_frame_id_fkey;

ALTER TABLE public.sample_frame_media
    DROP CONSTRAINT IF EXISTS sample_frame_media_frame_id_fkey;

ALTER TABLE public.sample_frame_media
    ADD CONSTRAINT sample_frame_media_frame_id_fkey
    FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;

ALTER TABLE public.sample_frame_data
    DROP CONSTRAINT IF EXISTS soil_sample_frame_data_frame_id_fkey;

ALTER TABLE public.sample_frame_data
    DROP CONSTRAINT IF EXISTS sample_frame_data_frame_id_fkey;

ALTER TABLE public.sample_frame_data
    ADD CONSTRAINT sample_frame_data_frame_id_fkey
    FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;

COMMIT;
