-- Define enum type for pile stages
CREATE TYPE public.pile_stage AS ENUM (
    'New',
    'Prep',
    'Active',
    'Thermophilic',
    'Mesophilic',
    'Maturation',
    'Finished'
);

-- Add new columns to the existing 'piles' table
ALTER TABLE public.piles
ADD COLUMN current_stage public.pile_stage NOT NULL DEFAULT 'New',
ADD COLUMN activation_timestamp TIMESTAMPTZ,
ADD COLUMN last_turn_timestamp TIMESTAMPTZ,
ADD COLUMN thermophilic_entry_timestamp TIMESTAMPTZ,
ADD COLUMN time_continuously_above_131_start_timestamp TIMESTAMPTZ,
ADD COLUMN thermophilic_turn_count INTEGER NOT NULL DEFAULT 0,
ADD COLUMN maturation_entry_timestamp TIMESTAMPTZ,
ADD COLUMN ambient_temperature_threshold REAL, -- Using REAL for temperature
-- V1: ambient_temperature_source is implicitly 'user'
ADD COLUMN notes TEXT; -- Adding a general notes field as discussed implicitly

-- Create the new 'pile_turns' table
CREATE TABLE public.pile_turns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pile_id UUID NOT NULL REFERENCES public.piles(id) ON DELETE CASCADE,
    turn_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- Link to logged-in user
    temperature_at_turn REAL, -- Average temp just before the turn
    stage_at_turn public.pile_stage, -- Stage when turn was logged
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_pile_turns_pile_id ON public.pile_turns(pile_id);
CREATE INDEX idx_pile_turns_user_id ON public.pile_turns(user_id);

-- Enable Row Level Security (RLS) on the new table
ALTER TABLE public.pile_turns ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pile_turns (Example: Users can manage turns for piles they own)
-- IMPORTANT: Adjust the ownership logic based on how you determine pile ownership
-- This assumes your 'piles' table has a 'user_id' column linking it to auth.users

-- Policy: Allow users to INSERT turns for piles they own
CREATE POLICY "Allow insert for pile owners"
ON public.pile_turns
FOR INSERT
WITH CHECK (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);

-- Policy: Allow users to SELECT turns for piles they own
CREATE POLICY "Allow select for pile owners"
ON public.pile_turns
FOR SELECT
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);

-- Policy: Allow users to UPDATE turns for piles they own (e.g., add temp later)
CREATE POLICY "Allow update for pile owners"
ON public.pile_turns
FOR UPDATE
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
)
WITH CHECK (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);

-- Policy: Allow users to DELETE turns for piles they own
CREATE POLICY "Allow delete for pile owners"
ON public.pile_turns
FOR DELETE
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);

-- Trigger function to update 'updated_at' timestamp on pile_turns table
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply the trigger to pile_turns table
CREATE TRIGGER on_pile_turns_updated
  BEFORE UPDATE ON public.pile_turns
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Optional: Consider adding RLS policies to the 'piles' table itself
-- if they don't already exist, ensuring users can only access/modify their own piles.
-- Example (assuming RLS isn't enabled on piles yet):
-- ALTER TABLE public.piles ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Allow full access for pile owners"
-- ON public.piles
-- FOR ALL
-- USING (user_id = auth.uid())
-- WITH CHECK (user_id = auth.uid());
