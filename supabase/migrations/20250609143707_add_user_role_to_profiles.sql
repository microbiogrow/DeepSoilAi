-- Add user_role enum type if it doesn't exist
DO $$ BEGIN
    CREATE TYPE user_role_type AS ENUM ('user', 'consultant', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add user_role column to profiles table
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS user_role user_role_type NOT NULL DEFAULT 'user';

-- Add index for faster role-based queries
CREATE INDEX IF NOT EXISTS idx_profiles_user_role ON profiles(user_role);

-- Add RLS policy for role-based access
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Policy for users to read their own profile
CREATE POLICY "Users can read their own profile"
ON profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Policy for users to update their own profile
CREATE POLICY "Users can update their own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id);

-- Policy for consultants to read profiles they are assigned to
CREATE POLICY "Consultants can read profiles they are assigned to"
ON profiles FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM soil_samples
        WHERE soil_samples.assigned_consultant = auth.uid()
        AND soil_samples.for_user_id = profiles.id
    )
);

-- Add comment to explain the user_role field
COMMENT ON COLUMN profiles.user_role IS 'Defines the role of the user in the system (user, consultant, admin)'; 