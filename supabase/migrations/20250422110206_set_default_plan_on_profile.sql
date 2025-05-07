    -- Migration: Set default plan_id in profiles table via handle_new_user function

    -- Step 1: Define the updated function
    -- This function runs when a new user signs up in auth.users
    CREATE OR REPLACE FUNCTION public.handle_new_user()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER -- Runs with the privileges of the user who defined it (usually postgres)
    -- Set a secure search path to prevent potential hijacking
    SET search_path = public
    AS $$
    BEGIN
      -- Insert a new row into the public.profiles table for the new user.
      -- Explicitly set the 'plan_id' column to a default value (e.g., 'free').
      -- Add any other columns that need default values here.
      INSERT INTO public.profiles (id, plan_id)
      VALUES (NEW.id, 'free'); -- <<< SET YOUR DEFAULT PLAN ID HERE

      -- Return the NEW record to satisfy the trigger requirement
      RETURN NEW;
    END;
    $$;

    -- Step 2: Ensure the trigger calls the updated function
    -- Drop the existing trigger first to avoid errors if it already exists
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

    -- Create the trigger on the auth.users table.
    -- It fires AFTER a new row is inserted (AFTER INSERT).
    -- It executes the 'handle_new_user' function for each new user row (FOR EACH ROW).
    DO $$BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created' AND tgrelid = 'auth.users'::regclass) THEN
            CREATE TRIGGER on_auth_user_created
              AFTER INSERT ON auth.users
              FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
        END IF;
    END$$;