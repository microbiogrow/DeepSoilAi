-- Migration: Fix and idempotent-ize soil_samples RLS policies
-- This migration ensures all relevant RLS policies are dropped if they exist before being created, so it is safe to run in any environment.
-- This is necessary because previous migrations may have left the database in an inconsistent state, or policies may already exist.

-- Main soil_samples table policies
DROP POLICY IF EXISTS "Users can select their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can select their own soil samples"
ON public.soil_samples FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can insert their own soil samples"
ON public.soil_samples FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can update their own soil samples"
ON public.soil_samples FOR UPDATE
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own soil samples" ON public.soil_samples;
CREATE POLICY "Users can delete their own soil samples"
ON public.soil_samples FOR DELETE
USING (auth.uid() = user_id);

-- soil_sample_cores policies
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

-- soil_sample_analysis_frames policies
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

-- soil_sample_frame_data policies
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

-- soil_sample_core_media policies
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

-- soil_sample_frame_media policies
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