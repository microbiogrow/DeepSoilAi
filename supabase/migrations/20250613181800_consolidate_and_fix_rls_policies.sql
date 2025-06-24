-- =================================================================
-- MIGRATION: Consolidate and Fix RLS Policies
-- Description: This migration cleans up conflicting RLS policies
-- on the `samples` table and adds the necessary policies to
-- `sample_cores` and `sample_core_media` to allow nested queries
-- to function correctly. 
-- =================================================================

-- Step 1: Drop all existing (conflicting) policies on the `samples` table.
-- We will recreate a clean, consolidated set in the next step.
DROP POLICY IF EXISTS "Consultants can update assigned samples" ON public.samples;
DROP POLICY IF EXISTS "Users can create samples" ON public.samples;
DROP POLICY IF EXISTS "Users can delete their own soil samples" ON public.samples;
DROP POLICY IF EXISTS "Users can insert their own soil samples" ON public.samples;
DROP POLICY IF EXISTS "Users can select their own soil samples" ON public.samples;
DROP POLICY IF EXISTS "Users can update their own soil samples" ON public.samples;
DROP POLICY IF EXISTS "Users can view their own samples and assigned samples" ON public.samples;


-- Step 2: Ensure RLS is enabled on all relevant tables.
ALTER TABLE public.samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sample_cores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sample_core_media ENABLE ROW LEVEL SECURITY;


-- Step 3: Create a clean, consolidated set of policies for the `samples` table.

-- Users can view samples they own or are assigned to as a consultant.
CREATE POLICY "Allow SELECT for own or assigned samples"
ON public.samples
FOR SELECT
USING ((auth.uid() = user_id) OR (auth.uid() = assigned_consultant));

-- Users can only create samples for themselves.
CREATE POLICY "Allow INSERT for own samples"
ON public.samples
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update samples they own. Consultants can update samples they are assigned to.
CREATE POLICY "Allow UPDATE for own or assigned samples"
ON public.samples
FOR UPDATE
USING ((auth.uid() = user_id) OR (auth.uid() = assigned_consultant))
WITH CHECK ((auth.uid() = user_id) OR (auth.uid() = assigned_consultant));

-- Users can only delete their own samples.
CREATE POLICY "Allow DELETE for own samples"
ON public.samples
FOR DELETE
USING (auth.uid() = user_id);


-- Step 4: Create policies for the `sample_cores` table.
-- This is critical for allowing nested queries to work.

-- Users can view cores that belong to samples they can access.
CREATE POLICY "Allow SELECT for cores of accessible samples"
ON public.sample_cores
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.samples
    WHERE samples.id = sample_cores.sample_id
      AND ((samples.user_id = auth.uid()) OR (samples.assigned_consultant = auth.uid()))
  )
);

-- Users can only create cores for samples they own.
CREATE POLICY "Allow INSERT for cores of accessible samples"
ON public.sample_cores
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.samples
    WHERE samples.id = sample_cores.sample_id
      AND samples.user_id = auth.uid()
  )
);


-- Step 5: Create policies for the `sample_core_media` table.
-- This is also critical for allowing nested queries to work.

-- Users can view media attached to cores they can access.
CREATE POLICY "Allow SELECT for media of accessible cores"
ON public.sample_core_media
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.sample_cores
    JOIN public.samples ON samples.id = sample_cores.sample_id
    WHERE sample_cores.id = sample_core_media.core_id
      AND ((samples.user_id = auth.uid()) OR (samples.assigned_consultant = auth.uid()))
  )
);

-- Users can only upload media to cores that belong to samples they own.
CREATE POLICY "Allow INSERT for media of accessible cores"
ON public.sample_core_media
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.sample_cores
    JOIN public.samples ON samples.id = sample_cores.sample_id
    WHERE sample_cores.id = sample_core_media.core_id
      AND samples.user_id = auth.uid()
  )
); 