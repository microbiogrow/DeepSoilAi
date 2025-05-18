-- Migration: Setup RLS policies for facilities, moisture_readings, and plant_sets tables
-- This migration enables Row Level Security (RLS) and defines policies
-- to ensure that authenticated users can only access and manage their own data.

-- Policies for the 'facilities' table
-- Assumes 'facilities' table has a 'user_id' column (UUID) linking to auth.users.id.

-- Enable RLS for the facilities table
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to SELECT their own facilities.
CREATE POLICY "Allow authenticated SELECT on own facilities"
ON public.facilities
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow authenticated users to INSERT new facilities for themselves.
CREATE POLICY "Allow authenticated INSERT on own facilities"
ON public.facilities
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to UPDATE their own facilities.
CREATE POLICY "Allow authenticated UPDATE on own facilities"
ON public.facilities
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to DELETE their own facilities.
CREATE POLICY "Allow authenticated DELETE on own facilities"
ON public.facilities
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);


-- Policies for the 'moisture_readings' table
-- Assumes 'moisture_readings' table has a 'user_id' column (UUID) linking to auth.users.id,
-- and a 'pile_id' column linking to public.piles.id.
-- The 'piles' table is assumed to have a 'user_id' column.
-- Ownership for SELECT, UPDATE, DELETE is based on moisture_readings.user_id.
-- Ownership for INSERT/UPDATE also checks if the referenced pile_id belongs to the user.

-- Enable RLS for the moisture_readings table
ALTER TABLE public.moisture_readings ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to SELECT their own moisture readings.
CREATE POLICY "Allow authenticated SELECT on own moisture_readings"
ON public.moisture_readings
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow authenticated users to INSERT moisture readings for their own piles.
CREATE POLICY "Allow authenticated INSERT on own moisture_readings"
ON public.moisture_readings
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id AND
  EXISTS (
    SELECT 1
    FROM public.piles p
    WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
  )
);

-- Policy: Allow authenticated users to UPDATE their own moisture readings.
CREATE POLICY "Allow authenticated UPDATE on own moisture_readings"
ON public.moisture_readings
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id AND
  EXISTS (
    SELECT 1
    FROM public.piles p
    WHERE p.id = moisture_readings.pile_id AND p.user_id = auth.uid()
  )
);

-- Policy: Allow authenticated users to DELETE their own moisture readings.
CREATE POLICY "Allow authenticated DELETE on own moisture_readings"
ON public.moisture_readings
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);


-- Policies for the 'plant_sets' table
-- Assumes 'plant_sets' table has a 'user_id' column (UUID) linking to auth.users.id.
-- Authenticated users can CRUD their own plant sets independently.

-- Enable RLS for the plant_sets table
ALTER TABLE public.plant_sets ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to SELECT their own plant sets.
CREATE POLICY "Allow authenticated SELECT on own plant_sets"
ON public.plant_sets
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow authenticated users to INSERT new plant sets for themselves.
CREATE POLICY "Allow authenticated INSERT on own plant_sets"
ON public.plant_sets
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to UPDATE their own plant sets.
CREATE POLICY "Allow authenticated UPDATE on own plant_sets"
ON public.plant_sets
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to DELETE their own plant sets.
CREATE POLICY "Allow authenticated DELETE on own plant_sets"
ON public.plant_sets
FOR DELETE
TO authenticated
USING (auth.uid() = user_id); 