-- Migration: Setup RLS policies for facilities, moisture_readings, and plant_sets tables
-- This migration enables Row Level Security (RLS) and defines policies
-- to ensure that authenticated users can only access and manage their own data.

-- Policies for the 'facilities' table
-- Assumes 'facilities' table has a 'user_id' column (UUID) linking to auth.users.id.

-- Enable RLS for the facilities table
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to SELECT their own facilities.
-- Users can only read facility records where their auth.uid() matches the facility's user_id.
CREATE POLICY "Allow authenticated SELECT on own facilities"
ON public.facilities
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Allow authenticated users to INSERT new facilities for themselves.
-- Users can only create new facility records where the user_id will match their auth.uid().
-- This assumes the application or a database default sets user_id to auth.uid().
CREATE POLICY "Allow authenticated INSERT on own facilities"
ON public.facilities
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to UPDATE their own facilities.
-- Users can only update facility records they own.
-- The WITH CHECK clause ensures they cannot change the user_id to someone else's.
CREATE POLICY "Allow authenticated UPDATE on own facilities"
ON public.facilities
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Allow authenticated users to DELETE their own facilities.
-- Users can only delete facility records they own.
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
USING (auth.uid() = user_id); -- Direct check on moisture_readings.user_id

-- Policy: Allow authenticated users to INSERT moisture readings for their own piles.
-- The user_id in the new record must match their auth.uid().
-- The referenced pile_id must belong to a pile where piles.user_id also matches auth.uid().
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
-- Users can only update records where their auth.uid() matches moisture_readings.user_id.
-- The WITH CHECK clause ensures they cannot change user_id or link to an unauthorized pile.
CREATE POLICY "Allow authenticated UPDATE on own moisture_readings"
ON public.moisture_readings
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id) -- Direct check on moisture_readings.user_id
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
USING (auth.uid() = user_id); -- Direct check on moisture_readings.user_id


-- Policies for the 'plant_sets' table
-- Assumes 'plant_sets' table has a 'facility_id' column (UUID)
-- linking to public.facilities.id.
-- Ownership is derived from the associated facility's owner.

-- Enable RLS for the plant_sets table
ALTER TABLE public.plant_sets ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to SELECT plant sets linked to their facilities.
CREATE POLICY "Allow authenticated SELECT on plant_sets via facility"
ON public.plant_sets
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = plant_sets.facility_id AND f.user_id = auth.uid()
  )
);

-- Policy: Allow authenticated users to INSERT plant sets linked to their facilities.
-- The facility_id provided must belong to the user.
CREATE POLICY "Allow authenticated INSERT on plant_sets via facility"
ON public.plant_sets
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = plant_sets.facility_id AND f.user_id = auth.uid()
  )
);

-- Policy: Allow authenticated users to UPDATE plant sets linked to their facilities.
-- Users can only update records linked to their facilities.
-- The WITH CHECK clause ensures the record remains linked to one of their facilities after update.
CREATE POLICY "Allow authenticated UPDATE on plant_sets via facility"
ON public.plant_sets
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = plant_sets.facility_id AND f.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = plant_sets.facility_id AND f.user_id = auth.uid()
  )
);

-- Policy: Allow authenticated users to DELETE plant sets linked to their facilities.
CREATE POLICY "Allow authenticated DELETE on plant_sets via facility"
ON public.plant_sets
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = plant_sets.facility_id AND f.user_id = auth.uid()
  )
); 