-- Migration: Add foreign key constraint garden_beds.facility_id -> facilities.id
-- Why: Establish relationship between garden beds and facilities.
-- How: Adds a foreign key constraint with ON DELETE SET NULL.
-- Timestamp: 20250512140500 (sequential, 2025)

ALTER TABLE public.garden_beds
ADD CONSTRAINT garden_beds_facility_id_fkey
FOREIGN KEY (facility_id) REFERENCES public.facilities(id) ON DELETE SET NULL;
-- Using ON DELETE SET NULL because facility_id is nullable.
-- This means if a facility is deleted, the corresponding garden_beds' facility_id will be set to NULL.
-- Change to ON DELETE RESTRICT if you want to prevent deleting facilities that still have beds.
-- Change to ON DELETE CASCADE if you want deleting a facility to also delete all its beds. 