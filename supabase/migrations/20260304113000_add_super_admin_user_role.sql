-- Add super_admin role value to user_role enum if it does not already exist.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'user_role_type'
      AND typnamespace = 'public'::regnamespace
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'user_role_type'
        AND t.typnamespace = 'public'::regnamespace
        AND e.enumlabel = 'super_admin'
    ) THEN
      ALTER TYPE public.user_role_type ADD VALUE 'super_admin';
    END IF;
  END IF;
END $$;

COMMENT ON TYPE public.user_role_type IS 'Application user roles: user, consultant, admin, super_admin.';
