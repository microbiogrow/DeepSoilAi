-- supabase/migrations/20250421194958_create_profiles_table.sql

-- Create the profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    plan_id text NULL, -- Stores the user's current plan identifier (e.g., 'basic', 'pro', 'free')
    created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add comments to the table and columns for clarity
COMMENT ON TABLE public.profiles IS 'Stores public profile information for users, linked to auth.users.';
COMMENT ON COLUMN public.profiles.id IS 'Links to the corresponding user in auth.users.';
COMMENT ON COLUMN public.profiles.plan_id IS 'Identifier for the user''s subscription plan (e.g., ''free'', ''basic'', ''pro'').';
COMMENT ON COLUMN public.profiles.created_at IS 'Timestamp of when the profile was created.';
COMMENT ON COLUMN public.profiles.updated_at IS 'Timestamp of when the profile was last updated.';

-- Function to update the updated_at timestamp
-- From: https://supabase.com/docs/guides/database/functions#trigger-functions
CREATE OR REPLACE FUNCTION public.trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically call the function before update
DO $$BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_timestamp' AND tgrelid = 'public.profiles'::regclass) THEN
        CREATE TRIGGER "set_timestamp"
        BEFORE UPDATE ON public.profiles
        FOR EACH ROW
        EXECUTE FUNCTION public.trigger_set_timestamp();
    END IF;
END$$;

-- Optional: Enable Row Level Security (RLS) on the table
-- It's generally a good idea to enable RLS and define policies
-- even if you start with permissive policies.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Optional: Define RLS Policies (Example: Allow users to see/update their own profile)
-- You'll likely want to adjust these based on your application's needs.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow individual read access' AND polrelid = 'public.profiles'::regclass
    ) THEN
        CREATE POLICY "Allow individual read access"
        ON public.profiles
        FOR SELECT USING (auth.uid() = id);
    END IF;
END$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow individual update access' AND polrelid = 'public.profiles'::regclass
    ) THEN
        CREATE POLICY "Allow individual update access"
        ON public.profiles
        FOR UPDATE USING (auth.uid() = id);
    END IF;
END$$;

-- Note: You might need a policy for INSERT if users create their own profiles,
-- or handle profile creation via a backend function or trigger upon user signup.
-- Example INSERT policy (if needed):
-- CREATE POLICY "Allow individual insert access"
-- ON public.profiles
-- FOR INSERT WITH CHECK (auth.uid() = id);
