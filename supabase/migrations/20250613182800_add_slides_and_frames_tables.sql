-- Migration Script for New Sample Analysis Hierarchy
-- This script introduces 'slides' and 'frames' tables to create a more granular
-- data structure for sample analysis, following the hierarchy:
-- Sample -> Slide -> Frame -> Frame Media.

-- 1. Create the 'slides' table
-- A 'slide' is a physical microscope slide prepared from a sample.
CREATE TABLE public.slides (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    sample_id uuid NOT NULL,
    slide_number integer NOT NULL,
    notes text NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT slides_pkey PRIMARY KEY (id),
    CONSTRAINT slides_sample_id_fkey FOREIGN KEY (sample_id) REFERENCES public.samples(id) ON DELETE CASCADE
);

-- Add a unique constraint to ensure slide numbers are unique per sample
ALTER TABLE public.slides ADD CONSTRAINT slides_sample_id_slide_number_key UNIQUE (sample_id, slide_number);

-- Enable Row Level Security for the 'slides' table
ALTER TABLE public.slides ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to manage slides belonging to their own samples.
-- This policy checks for ownership by looking at the parent 'samples' table.
CREATE POLICY "Allow users to manage their own slides"
ON public.slides
FOR ALL
USING (
  auth.uid() = (SELECT user_id FROM public.samples WHERE id = slides.sample_id)
);


-- 2. Create the 'frames' table
-- A 'frame' is a specific coordinate on a slide, part of a grid.
CREATE TABLE public.frames (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    slide_id uuid NOT NULL,
    frame_coordinate character varying NOT NULL,
    notes text NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT frames_pkey PRIMARY KEY (id),
    CONSTRAINT frames_slide_id_fkey FOREIGN KEY (slide_id) REFERENCES public.slides(id) ON DELETE CASCADE
);

-- Add a unique constraint for frame coordinates within a single slide
ALTER TABLE public.frames ADD CONSTRAINT frames_slide_id_frame_coordinate_key UNIQUE (slide_id, frame_coordinate);

-- Enable Row Level Security for the 'frames' table
ALTER TABLE public.frames ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to manage frames belonging to their own slides.
-- This policy performs a join through 'slides' to 'samples' to verify ownership.
CREATE POLICY "Allow users to manage frames on their own slides"
ON public.frames
FOR ALL
USING (
  auth.uid() = (
    SELECT s.user_id
    FROM public.samples s
    JOIN public.slides sl ON s.id = sl.sample_id
    WHERE sl.id = frames.slide_id
  )
);


-- 3. Update Media Table Association
-- The existing 'sample_frame_media' table will be repurposed to link media to the new 'frames' table.
-- IMPORTANT: This assumes the old foreign key was named 'sample_frame_media_frame_id_fkey'.
-- You may need to verify the constraint name in your Supabase dashboard before running.

-- Drop the old foreign key constraint that links to 'sample_analysis_frames'
ALTER TABLE public.sample_frame_media DROP CONSTRAINT IF EXISTS sample_frame_media_frame_id_fkey;

-- Add the new foreign key constraint linking 'frame_id' to the new 'frames' table
ALTER TABLE public.sample_frame_media ADD CONSTRAINT sample_frame_media_frame_id_fkey FOREIGN KEY (frame_id) REFERENCES public.frames(id) ON DELETE CASCADE;

-- Note: The RLS policy on 'sample_frame_media' may also need to be updated to check
-- ownership through the new 'frames' -> 'slides' -> 'samples' hierarchy.
-- Here is an example policy for 'sample_frame_media':

-- First, drop the old policy if it exists.
DROP POLICY IF EXISTS "Allow users to manage media on their own frames" ON public.sample_frame_media;

-- Create the new policy that checks ownership through the new hierarchy.
CREATE POLICY "Allow users to manage media on their own frames"
ON public.sample_frame_media
FOR ALL
USING (
  auth.uid() = (
    SELECT s.user_id
    FROM public.samples s
    JOIN public.slides sl ON s.id = sl.sample_id
    JOIN public.frames f ON sl.id = f.slide_id
    WHERE f.id = sample_frame_media.frame_id
  )
); 