-- migrations/YYYYMMDDHHMMSS_add_plant_species_fk_to_plantings.sql

-- Add the new column 'plant_species_id' to the 'plantings' table.
-- This column will store the UUID of the related plant species.
-- It is nullable because a planting instance might not always be linked to a specific species entry,
-- or the species link might be established later.
ALTER TABLE public.plantings
ADD COLUMN plant_species_id UUID;

-- Add a foreign key constraint to link 'plantings.plant_species_id' to 'plant_species.id'.
-- This formalizes the relationship between a planting instance and its general species definition.
-- ON DELETE SET NULL: If a record in 'plant_species' is deleted, the 'plant_species_id'
--                     in any referencing 'plantings' records will be set to NULL.
--                     This prevents accidental deletion of planting instances if a species is removed
--                     and preserves the planting data, just without the species link.
-- ON UPDATE CASCADE: If the 'id' of a record in 'plant_species' is updated (which is rare for UUIDs but possible),
--                    the 'plant_species_id' in referencing 'plantings' records will also be updated.
ALTER TABLE public.plantings
ADD CONSTRAINT fk_plantings_plant_species
FOREIGN KEY (plant_species_id)
REFERENCES public.plant_species (id)
ON DELETE SET NULL
ON UPDATE CASCADE;

-- Optional: Create an index on the new 'plant_species_id' column in the 'plantings' table.
-- This can improve the performance of queries that filter or join based on this column,
-- especially if you have many planting instances.
CREATE INDEX IF NOT EXISTS idx_plantings_plant_species_id
ON public.plantings(plant_species_id);

-- RLS Considerations:
-- Remember to review and update your Row Level Security (RLS) policies for the 'plantings' table
-- to ensure they correctly handle this new 'plant_species_id' column for SELECT, INSERT, UPDATE,
-- and DELETE operations. For example, if users should only be able to link to species they own
-- or public species, your policies might need to reflect that.
--
-- Example (ensure your existing policies for 'plantings' are checked and updated as needed):
-- Assuming 'plantings' has a 'user_id' column:
--
-- For SELECT:
-- Ensure users can see the plant_species_id of plantings they are allowed to see.
-- This is usually covered if the base select policy on 'plantings' is correct.
--
-- For INSERT:
-- If you want to restrict which plant_species_id can be inserted:
-- CREATE POLICY "Users can insert plantings and link to valid species"
-- ON public.plantings
-- FOR INSERT
-- WITH CHECK (
--   auth.uid() = user_id AND
--   (plant_species_id IS NULL OR EXISTS (SELECT 1 FROM plant_species ps WHERE ps.id = plant_species_id AND ps.user_id = auth.uid())) -- Example: only link to own species
-- );
--
-- For UPDATE:
-- Similar to INSERT, ensure users can only update plant_species_id to valid species they have access to.
-- CREATE POLICY "Users can update their plantings and link to valid species"
-- ON public.plantings
-- FOR UPDATE
-- USING (auth.uid() = user_id)
-- WITH CHECK (
--   auth.uid() = user_id AND
--   (plant_species_id IS NULL OR EXISTS (SELECT 1 FROM plant_species ps WHERE ps.id = plant_species_id AND ps.user_id = auth.uid())) -- Example: only link to own species
-- );

-- The general RLS policies you already have on 'plantings' for user_id based access
-- (e.g., USING (auth.uid() = user_id)) will likely still apply correctly for row visibility.
-- The main new consideration is if you want to add checks during INSERT/UPDATE
-- related to *which* plant_species_id values are permissible, beyond just the planting itself. 