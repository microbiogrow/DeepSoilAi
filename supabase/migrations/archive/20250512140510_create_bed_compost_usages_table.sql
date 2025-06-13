-- Migration: Create bed_compost_usages table and set up RLS policies
-- This migration creates a new table to track which compost piles have been used on which garden beds.

-- Create the bed_compost_usages table
CREATE TABLE public.bed_compost_usages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bed_id UUID NOT NULL REFERENCES public.garden_beds(id) ON DELETE CASCADE,
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Prevent duplicate associations for the same user-bed-pile combination
    UNIQUE (bed_id, pile_id, user_id)
);

-- Create an index on user_id for faster lookups
CREATE INDEX idx_bed_compost_usages_user_id ON public.bed_compost_usages(user_id);

-- Create indexes for foreign keys to improve join performance
CREATE INDEX idx_bed_compost_usages_bed_id ON public.bed_compost_usages(bed_id);
CREATE INDEX idx_bed_compost_usages_pile_id ON public.bed_compost_usages(pile_id);

-- Add helpful comments to describe the table and its purpose
COMMENT ON TABLE public.bed_compost_usages IS 'Tracks which compost piles have been used on which garden beds';
COMMENT ON COLUMN public.bed_compost_usages.id IS 'Unique identifier for the usage record';
COMMENT ON COLUMN public.bed_compost_usages.bed_id IS 'Reference to the garden bed where compost was used';
COMMENT ON COLUMN public.bed_compost_usages.pile_id IS 'Reference to the compost pile that was used';
COMMENT ON COLUMN public.bed_compost_usages.user_id IS 'Reference to the user who recorded this usage';
COMMENT ON COLUMN public.bed_compost_usages.created_at IS 'Timestamp when this usage was recorded';

-- Enable Row Level Security
ALTER TABLE public.bed_compost_usages ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to view their own compost usage records
-- Users can see records where they are the owner (user_id matches their auth.uid())
CREATE POLICY "Allow users to view own compost usages"
ON public.bed_compost_usages
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow users to insert compost usage records
-- Users can only insert records where:
-- 1. They are set as the owner (user_id = auth.uid())
-- 2. They have access to both the garden bed and the compost pile
CREATE POLICY "Allow users to insert own compost usages"
ON public.bed_compost_usages
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
        -- Check if user owns the garden bed
        SELECT 1 FROM public.garden_beds
        WHERE id = bed_id AND user_id = auth.uid()
    ) AND
    EXISTS (
        -- Check if user owns the compost pile
        SELECT 1 FROM public.piles
        WHERE id = pile_id AND user_id = auth.uid()
    )
);

-- Policy: Allow users to delete their own compost usage records
CREATE POLICY "Allow users to delete own compost usages"
ON public.bed_compost_usages
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Note: We don't create an UPDATE policy because compost usage records
-- should not be modified after creation. If a mistake is made,
-- the record should be deleted and a new one created. 