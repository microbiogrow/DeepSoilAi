-- Migration to drop the foreign key constraint fk_plantings_plant_set from the plantings table.
-- This constraint linked the plant_set_id in plantings to the id in plant_sets.
-- It is being removed as part of a schema refactor.

ALTER TABLE plantings
DROP CONSTRAINT IF EXISTS fk_plantings_plant_set; 