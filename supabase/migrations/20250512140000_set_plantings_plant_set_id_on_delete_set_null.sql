-- Migration: Change plantings.plant_set_id foreign key to ON DELETE SET NULL
-- Why: So deleting a plant set will set plantings.plant_set_id to NULL instead of deleting the planting
-- How: Drops the old constraint and adds a new one with ON DELETE SET NULL
-- Timestamp: 20250512140000 (sequential, 2025)

ALTER TABLE plantings
  DROP CONSTRAINT plantings_plant_set_id_fkey,
  ADD CONSTRAINT plantings_plant_set_id_fkey
    FOREIGN KEY (plant_set_id) REFERENCES plant_sets(id) ON DELETE SET NULL; 