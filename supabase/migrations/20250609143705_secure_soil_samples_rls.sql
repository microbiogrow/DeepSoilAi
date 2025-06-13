-- SQL to Secure the Soil Samples Feature
-- NOTE: Run these commands in the Supabase SQL Editor.

-- =================================================================
-- 1. Enable Row Level Security on all related tables
-- =================================================================

-- This command "turns on" RLS for each table. Without policies,
-- no data will be accessible (which is a secure default).
ALTER TABLE public.soil_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_sample_cores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_sample_analysis_frames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_sample_frame_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_sample_core_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_sample_frame_media ENABLE ROW LEVEL SECURITY;


-- =================================================================
-- 2. Create policies for the main `soil_samples` table
-- This table has a direct `user_id` column we can check against.
-- =================================================================

-- Allow users to see their own samples.
DROP POLICY IF EXISTS "Users can select their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can select their own soil samples"
ON public.soil_samples FOR SELECT
USING (auth.uid() = user_id);

-- Allow users to create samples for themselves.
DROP POLICY IF EXISTS "Users can insert their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can insert their own soil samples"
ON public.soil_samples FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own samples.
DROP POLICY IF EXISTS "Users can update their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can update their own soil samples"
ON public.soil_samples FOR UPDATE
USING (auth.uid() = user_id);

-- Allow users to delete their own samples.
DROP POLICY IF EXISTS "Users can delete their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can delete their own soil samples"
ON public.soil_samples FOR DELETE
USING (auth.uid() = user_id);


-- =================================================================
-- 3. Create policies for child tables (`soil_sample_cores`, etc.)
-- These policies work by checking ownership of the parent `soil_samples` record.
-- =================================================================

-- Policies for `soil_sample_cores`
DROP POLICY IF EXISTS "Users can manage cores for their own samples" ON public.soil_sample_cores;
CREATE POLICY "Users can manage cores for their own samples"
ON public.soil_sample_cores FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.soil_samples
    WHERE soil_samples.id = soil_sample_cores.soil_sample_id
    AND soil_samples.user_id = auth.uid()
  )
);

-- Policies for `soil_sample_analysis_frames`
DROP POLICY IF EXISTS "Users can manage frames for their own samples" ON public.soil_sample_analysis_frames;
CREATE POLICY "Users can manage frames for their own samples"
ON public.soil_sample_analysis_frames FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.soil_samples
    WHERE soil_samples.id = soil_sample_analysis_frames.soil_sample_id
    AND soil_samples.user_id = auth.uid()
  )
);

-- Policies for `soil_sample_frame_data`
DROP POLICY IF EXISTS "Users can manage frame data for their own samples" ON public.soil_sample_frame_data;
CREATE POLICY "Users can manage frame data for their own samples"
ON public.soil_sample_frame_data FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.soil_samples
    JOIN public.soil_sample_analysis_frames ON soil_samples.id = soil_sample_analysis_frames.soil_sample_id
    WHERE soil_sample_analysis_frames.id = soil_sample_frame_data.frame_id
    AND soil_samples.user_id = auth.uid()
  )
);

-- Policies for `soil_sample_core_media`
DROP POLICY IF EXISTS "Users can manage core media for their own samples" ON public.soil_sample_core_media;
CREATE POLICY "Users can manage core media for their own samples"
ON public.soil_sample_core_media FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.soil_samples
    JOIN public.soil_sample_cores ON soil_samples.id = soil_sample_cores.soil_sample_id
    WHERE soil_sample_cores.id = soil_sample_core_media.core_id
    AND soil_samples.user_id = auth.uid()
  )
);

-- Policies for `soil_sample_frame_media`
DROP POLICY IF EXISTS "Users can manage frame media for their own samples" ON public.soil_sample_frame_media;
CREATE POLICY "Users can manage frame media for their own samples"
ON public.soil_sample_frame_media FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.soil_samples
    JOIN public.soil_sample_analysis_frames ON soil_samples.id = soil_sample_analysis_frames.soil_sample_id
    WHERE soil_sample_analysis_frames.id = soil_sample_frame_media.frame_id
    AND soil_samples.user_id = auth.uid()
  )
); 