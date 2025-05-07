-- Migration to create a trigger that automatically creates a profile
-- in public.profiles when a new user signs up in auth.users.

-- Function to create a profile entry when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER -- Allows the function to write to public.profiles even with RLS
SET search_path = public -- Explicitly set search path
AS $$
BEGIN
  -- Insert a new row into public.profiles
  -- Use NEW.id to get the id of the newly inserted user from auth.users
  INSERT INTO public.profiles (id, plan_id) -- Specify columns
  VALUES (
    NEW.id,
    'free' -- Set a default plan_id, adjust 'free' if needed
  );
  RETURN NEW; -- Return the newly inserted row from auth.users (required for trigger function)
END;
$$;

-- Trigger to call the function after a new user is inserted into auth.users
DO $$BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created' AND tgrelid = 'auth.users'::regclass) THEN
        CREATE TRIGGER on_auth_user_created
          AFTER INSERT ON auth.users
          FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
    END IF;
END$$;

-- Add comments for clarity
COMMENT ON FUNCTION public.handle_new_user() IS 'Creates a corresponding profile row in public.profiles when a new user is added to auth.users.';
COMMENT ON TRIGGER on_auth_user_created ON auth.users IS 'Automatically creates a profile entry upon user signup.';

  -- Triggering GitHub Action workflow run
-- https://github.com/supabase/supabase/issues/10000#issuecomment-1545422100
-- https://github.com/supabase/supabase/issues/10000#issuecomment-1545422100
-- https://github.com/supabase/supabase/issues/10000#issuecomment-1545422100
-- https://github.com/supabase/supabase/issues/10000#issuecomment-1545422100
-- https://github.com/supabase/supabase/issues/10000#issuecomment-1545422100
