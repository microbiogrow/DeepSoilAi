-- Migration: Add consultant profile read policy after assigned_consultant column exists
-- This migration must run after the assigned_consultant column is added to soil_samples.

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