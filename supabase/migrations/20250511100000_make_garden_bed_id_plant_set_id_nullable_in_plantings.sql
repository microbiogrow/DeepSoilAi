-- Migration to make garden_bed_id nullable and add plant_set_id as nullable in plantings

-- Part 1: Make garden_bed_id nullable in the plantings table
-- This allows a planting to exist without being immediately assigned to a specific garden bed.
ALTER TABLE public.plantings
ALTER COLUMN garden_bed_id DROP NOT NULL;

-- Part 2: Add plant_set_id column to public.plantings as UUID and make it nullable.
-- This column links a planting to a specific plant set.
-- It's made nullable to allow plantings that are not (yet) part of a set.
-- This replaces the previous attempt to ALTER a non-existent column.
-- We assume the primary key of 'plant_sets' table is 'id' of type UUID for the foreign key.
ALTER TABLE public.plantings
ADD COLUMN plant_set_id UUID NULL; -- Adds the column as nullable

-- Part 3: Add a foreign key constraint from plantings.plant_set_id to plant_sets.id
-- This assumes a table named 'plant_sets' with a primary key column 'id'.
-- ON DELETE SET NULL means if a plant_set is deleted, the corresponding plant_set_id in plantings will be set to NULL.
-- Adjust ON DELETE behavior if needed (e.g., CASCADE, RESTRICT).
ALTER TABLE public.plantings
ADD CONSTRAINT fk_plantings_plant_set
FOREIGN KEY (plant_set_id)
REFERENCES public.plant_sets(id)
ON DELETE SET NULL; 