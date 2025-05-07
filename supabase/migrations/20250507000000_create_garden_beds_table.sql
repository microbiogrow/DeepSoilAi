-- File: supabase/migrations/20250507000000_create_garden_beds_table.sql

-- Create the garden_beds table
CREATE TABLE public.garden_beds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id UUID NULL, -- Can be linked to a facilities table later
    name TEXT NOT NULL,
    description TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add RLS (Row Level Security) to the garden_beds table
ALTER TABLE public.garden_beds ENABLE ROW LEVEL SECURITY;

-- Policy: Users can see their own garden beds
CREATE POLICY "Users can view their own garden beds"
ON public.garden_beds FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Users can insert their own garden beds
-- (user_id will be set by the calling code or a trigger, matching auth.uid())
CREATE POLICY "Users can insert their own garden beds"
ON public.garden_beds FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own garden beds
CREATE POLICY "Users can update their own garden beds"
ON public.garden_beds FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own garden beds
CREATE POLICY "Users can delete their own garden beds"
ON public.garden_beds FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Optional: Add comments
COMMENT ON TABLE public.garden_beds IS 'Stores information about user-created garden beds.';
COMMENT ON COLUMN public.garden_beds.user_id IS 'Owner of the garden bed.';
COMMENT ON COLUMN public.garden_beds.facility_id IS 'Optional link to a facility where the bed is located.'; 