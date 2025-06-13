-- Add the user_id column to plant_dimension_logs
ALTER TABLE public.plant_dimension_logs
ADD COLUMN user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid();

-- Optional: If every dimension log MUST have a user_id, make the column NOT NULL.
-- If you have existing rows without a user_id, you'll need to populate them first
-- or this command will fail.
-- For new setups, this is generally a good idea.
-- Consider if existing logs (if any) need backfilling or can remain NULL.
-- If all new logs should have user_id from this point on, and old ones are fine as NULL,
-- you might not add NOT NULL, or add it after backfilling.
-- For simplicity with a new table where all logs will be user-associated:
ALTER TABLE public.plant_dimension_logs
ALTER COLUMN user_id SET NOT NULL;

-- Ensure Row Level Security is enabled for the table (if it isn't already)
-- This is a standard Supabase practice.
ALTER TABLE public.plant_dimension_logs ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (adjust to your needs):
-- Allow users to see their own dimension logs (and logs for plants they own, if user_id isn't on plants table itself)
-- This policy assumes that plant ownership is checked by the application logic or another RLS on `plantings`.
-- The most direct policy for dimension logs would be:
CREATE POLICY "Users can view their own dimension logs"
ON public.plant_dimension_logs
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own dimension logs"
ON public.plant_dimension_logs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own dimension logs"
ON public.plant_dimension_logs
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own dimension logs"
ON public.plant_dimension_logs
FOR DELETE
USING (auth.uid() = user_id);

-- After applying these changes, it's a good idea to notify Supabase to refresh its schema cache.
-- This can often be done via the Supabase Dashboard (Project Settings > API > "Reload Schema")
-- or sometimes happens automatically. If you continue to see "column not found" errors
-- immediately after migration, a manual schema refresh is a good troubleshooting step. 