--
-- SQL Migration for the Soil Samples Feature
--
-- This script creates the necessary tables for collecting, managing,
-- and analyzing soil sample data.
--

-- Create an ENUM type for the organism categories to ensure data consistency.
CREATE TYPE organism_type AS ENUM (
    'bacteria',
    'actinobacteria',
    'fungi',
    'flagellate',
    'amoeba',
    'ciliate',
    'nematode_bacterial',
    'nematode_fungal',
    'nematode_predatory',
    'nematode_root',
    'other'
);

-- Table 1: soil_samples
-- The core table for a sample collection session.
CREATE TABLE soil_samples (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    collection_date TIMESTAMPTZ NOT NULL,
    status VARCHAR(50) NOT NULL, -- e.g., 'Collected', 'In-Analysis', 'Completed'
    garden_facility_id UUID REFERENCES garden_facilities(id) ON DELETE SET NULL,
    garden_bed_id UUID REFERENCES garden_beds(id) ON DELETE SET NULL,
    garden_planting_id UUID REFERENCES garden_plantings(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table 2: soil_sample_cores
-- Stores the critical geo-location for each physical soil pull.
CREATE TABLE soil_sample_cores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    soil_sample_id UUID REFERENCES soil_samples(id) ON DELETE CASCADE NOT NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table 3: soil_sample_analysis_frames
-- Represents one of the 25 (or more) frames on a microscope slide for analysis.
CREATE TABLE soil_sample_analysis_frames (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    soil_sample_id UUID REFERENCES soil_samples(id) ON DELETE CASCADE NOT NULL,
    frame_number INT NOT NULL,
    technician_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(soil_sample_id, frame_number) -- Ensure frame numbers are unique per sample
);

-- Table 4: soil_sample_frame_media
-- Links photos and videos to a specific analysis frame.
CREATE TABLE soil_sample_frame_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    frame_id UUID REFERENCES soil_sample_analysis_frames(id) ON DELETE CASCADE NOT NULL,
    media_url TEXT NOT NULL,
    media_type VARCHAR(20) NOT NULL, -- 'photo' or 'video'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table 5: soil_sample_frame_data
-- Stores the detailed biological data (counts, measurements) for a single frame.
CREATE TABLE soil_sample_frame_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    frame_id UUID REFERENCES soil_sample_analysis_frames(id) ON DELETE CASCADE NOT NULL,
    organism_type organism_type NOT NULL,
    count INT NOT NULL CHECK (count >= 0),
    bacteria_dilution_factor INT,
    fungal_diameter_micrometers DECIMAL,
    fungal_length_micrometers DECIMAL,
    qualitative_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
); 