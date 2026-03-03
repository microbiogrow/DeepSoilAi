-- Add email column to profiles and backfill from auth.users

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS email TEXT;

COMMENT ON COLUMN public.profiles.email IS 'User email address (copied from auth.users).';

-- Backfill existing profile emails from auth.users
UPDATE public.profiles
SET email = auth.users.email
FROM auth.users
WHERE profiles.id = auth.users.id
  AND profiles.email IS NULL;

-- Keep new profiles in sync with auth.users email
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, plan_id, email)
  VALUES (
    NEW.id,
    'free',
    NEW.email
  );
  RETURN NEW;
END;
$$;

-- Optional: Prevent duplicate emails in profiles (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_unique
ON public.profiles (LOWER(email))
WHERE email IS NOT NULL;
