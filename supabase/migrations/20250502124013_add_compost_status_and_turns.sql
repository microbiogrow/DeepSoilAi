-- Define enum type for pile stages
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pile_stage' AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
        CREATE TYPE public.pile_stage AS ENUM (
            'New',
            'Prep',
            'Active',
            'Thermophilic',
            'Mesophilic',
            'Maturation',
            'Finished'
        );
    END IF;
END$$;

-- Add new columns to the existing 'piles' table
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'current_stage') THEN ALTER TABLE public.piles ADD COLUMN current_stage public.pile_stage NOT NULL DEFAULT 'New'; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'activation_timestamp') THEN ALTER TABLE public.piles ADD COLUMN activation_timestamp TIMESTAMPTZ; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'last_turn_timestamp') THEN ALTER TABLE public.piles ADD COLUMN last_turn_timestamp TIMESTAMPTZ; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'thermophilic_entry_timestamp') THEN ALTER TABLE public.piles ADD COLUMN thermophilic_entry_timestamp TIMESTAMPTZ; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'time_continuously_above_131_start_timestamp') THEN ALTER TABLE public.piles ADD COLUMN time_continuously_above_131_start_timestamp TIMESTAMPTZ; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'thermophilic_turn_count') THEN ALTER TABLE public.piles ADD COLUMN thermophilic_turn_count INTEGER NOT NULL DEFAULT 0; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'maturation_entry_timestamp') THEN ALTER TABLE public.piles ADD COLUMN maturation_entry_timestamp TIMESTAMPTZ; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'ambient_temperature_threshold') THEN ALTER TABLE public.piles ADD COLUMN ambient_temperature_threshold REAL; END IF; END$$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'piles' AND column_name = 'notes') THEN ALTER TABLE public.piles ADD COLUMN notes TEXT; END IF; END$$;

-- Create the new 'pile_turns' table
CREATE TABLE IF NOT EXISTS public.pile_turns (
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
CREATE INDEX IF NOT EXISTS idx_pile_turns_pile_id ON public.pile_turns(pile_id);
CREATE INDEX IF NOT EXISTS idx_pile_turns_user_id ON public.pile_turns(user_id);

-- Enable Row Level Security (RLS) on the new table
ALTER TABLE public.pile_turns ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pile_turns (Example: Users can manage turns for piles they own)
-- IMPORTANT: Adjust the ownership logic based on how you determine pile ownership
-- This assumes your 'piles' table has a 'user_id' column linking it to auth.users

-- Policy: Allow users to INSERT turns for piles they own
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow insert for pile owners' AND polrelid = 'public.pile_turns'::regclass) THEN
CREATE POLICY "Allow insert for pile owners"
ON public.pile_turns
FOR INSERT
WITH CHECK (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);
END IF; END$$;

-- Policy: Allow users to SELECT turns for piles they own
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow select for pile owners' AND polrelid = 'public.pile_turns'::regclass) THEN
CREATE POLICY "Allow select for pile owners"
ON public.pile_turns
FOR SELECT
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);
END IF; END$$;

-- Policy: Allow users to UPDATE turns for piles they own (e.g., add temp later)
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow update for pile owners' AND polrelid = 'public.pile_turns'::regclass) THEN
CREATE POLICY "Allow update for pile owners"
ON public.pile_turns
FOR UPDATE
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
)
WITH CHECK (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);
END IF; END$$;

-- Policy: Allow users to DELETE turns for piles they own
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'Allow delete for pile owners' AND polrelid = 'public.pile_turns'::regclass) THEN
CREATE POLICY "Allow delete for pile owners"
ON public.pile_turns
FOR DELETE
USING (
    (SELECT user_id FROM public.piles WHERE id = pile_id) = auth.uid()
);
END IF; END$$;

-- Trigger function to update 'updated_at' timestamp on pile_turns table
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply the trigger to pile_turns table
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_pile_turns_updated' AND tgrelid = 'public.pile_turns'::regclass) THEN
CREATE TRIGGER on_pile_turns_updated
  BEFORE UPDATE ON public.pile_turns
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
END IF; END$$;

-- Optional: Consider adding RLS policies to the 'piles' table itself
-- if they don't already exist, ensuring users can only access/modify their own piles.
-- Example (assuming RLS isn't enabled on piles yet):
-- ALTER TABLE public.piles ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Allow full access for pile owners"
-- ON public.piles
-- FOR ALL
-- USING (user_id = auth.uid())
-- WITH CHECK (user_id = auth.uid());
