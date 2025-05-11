-- Migration to create facilities, beds, plant_sets, adjust plantings, and establish foreign keys

-- Part 0: Create the 'facilities' table accurately based on DEV schema
CREATE TABLE IF NOT EXISTS public.facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NULL,
    location TEXT NULL,
    management_practices TEXT NULL,
    certifications TEXT NULL,
    climate_zone TEXT NULL,
    water_source TEXT NULL,
    notes_sfw TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()), -- Note: No DB trigger for auto-update
    successional_stage TEXT NULL,
    fungi_bacteria_ratio NUMERIC NULL
);

-- Add necessary indexes for 'facilities' identified from DEV schema
CREATE INDEX IF NOT EXISTS idx_facilities_user_id ON public.facilities USING btree (user_id);

-- Part 1: Create the 'beds' table accurately based on DEV schema
CREATE TABLE IF NOT EXISTS public.beds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    facility_id UUID NULL REFERENCES facilities(id) ON DELETE SET NULL, -- This now depends on Part 0
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    user_container_id TEXT NULL,
    length NUMERIC NULL,
    width NUMERIC NULL,
    depth NUMERIC NULL,
    units TEXT NULL,
    soil_type TEXT NULL,
    soil_organic_matter NUMERIC NULL,
    fungi_bacteria_ratio NUMERIC NULL,
    last_amendment_date DATE NULL,
    cover_crop_used TEXT NULL,
    compost_applied BOOLEAN NULL,
    mulch_type TEXT NULL,
    biology_observations JSONB NULL,
    notes_sfw TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()), -- Note: No DB trigger for auto-update
    successional_stage TEXT NULL
);

-- Add necessary indexes for 'beds' identified from DEV schema
CREATE INDEX IF NOT EXISTS idx_beds_user_id ON public.beds USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_beds_facility_id ON public.beds USING btree (facility_id);
CREATE INDEX IF NOT EXISTS idx_beds_type ON public.beds USING btree (type);

-- Part 1b: (Original Part 1) Make garden_bed_id nullable in the plantings table
-- This allows a planting to exist without being immediately assigned to a specific garden bed.
ALTER TABLE public.plantings
ALTER COLUMN garden_bed_id DROP NOT NULL;

-- Part 2: Create the plant_sets table accurately based on DEV schema
-- This table is essential for linking plantings to a set.
CREATE TABLE IF NOT EXISTS public.plant_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    bed_id UUID NOT NULL REFERENCES beds(id) ON DELETE CASCADE, -- Assumes 'beds' table with 'id' PK exists
    name TEXT NULL,
    crop TEXT NULL,
    date_planted DATE NULL,
    cover_crop_interplanted BOOLEAN NULL,
    companion_plants TEXT NULL,
    compost_applied BOOLEAN NULL,
    mulch_applied BOOLEAN NULL,
    biology_observations JSONB NULL,
    notes_sfw TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()), -- Note: No DB trigger for auto-update
    successional_stage TEXT NULL,
    fungi_bacteria_ratio NUMERIC NULL
);

-- Add necessary indexes identified from DEV schema
CREATE INDEX IF NOT EXISTS idx_plant_sets_user_id ON public.plant_sets USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_plant_sets_space_id ON public.plant_sets USING btree (bed_id); -- Name as per dev

-- Part 3: Add plant_set_id column to public.plantings as UUID and make it nullable.
-- Using IF NOT EXISTS for idempotency, though previous errors indicated it wasn't present.
ALTER TABLE public.plantings
ADD COLUMN IF NOT EXISTS plant_set_id UUID NULL;

-- Part 4: Add a foreign key constraint from plantings.plant_set_id to plant_sets.id
-- This ensures data integrity between plantings and plant_sets.
-- ON DELETE SET NULL means if a plant_set is deleted, its reference in plantings becomes NULL.
-- This part will now succeed as public.plant_sets will have been created by Part 2.
-- We need to ensure the constraint name is unique or drop it if it might exist from a partial run
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM   pg_constraint
        WHERE  conname = 'fk_plantings_plant_set'
    ) THEN
        ALTER TABLE public.plantings
        ADD CONSTRAINT fk_plantings_plant_set
        FOREIGN KEY (plant_set_id)
        REFERENCES public.plant_sets(id)
        ON DELETE SET NULL;
    END IF;
END;
$$; 