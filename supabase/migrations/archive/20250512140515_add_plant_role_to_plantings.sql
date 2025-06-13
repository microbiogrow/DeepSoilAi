-- Add plant_role column to the 'plantings' table with an ENUM type

-- Create the ENUM type for plant_role
CREATE TYPE public.plant_role_type AS ENUM (
    'Cash Crop',
    'Cover Crop',
    'Companion Plant',
    'Overstory',
    'Understory'
);

-- Add the plant_role column to the plantings table
ALTER TABLE public.plantings
ADD COLUMN IF NOT EXISTS plant_role public.plant_role_type;

-- Add a comment to the new column for clarity
COMMENT ON COLUMN public.plantings.plant_role IS 'The ecological or agricultural role of the plant (e.g., Cash Crop, Cover Crop).'; 