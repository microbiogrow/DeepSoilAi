--
-- SQL Migration to add media to soil sample cores
--
-- This script adds a new table to store photos associated with
-- a specific GPS sample core pull during collection.
--

-- Table: soil_sample_core_media
-- Links photos to a specific soil sample core.
CREATE TABLE soil_sample_core_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    core_id UUID REFERENCES soil_sample_cores(id) ON DELETE CASCADE NOT NULL,
    media_url TEXT NOT NULL,
    media_type VARCHAR(20) NOT NULL DEFAULT 'photo', -- For now, only 'photo' is expected.
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add a comment to the table for clarity
COMMENT ON TABLE soil_sample_core_media IS 'Stores media files (e.g., photos) associated with a single soil sample core collection point.'; 