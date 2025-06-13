-- Add a foreign key column to plant_growth_photos to link to the plantings table.
-- This allows associating a specific plant growth photo with its corresponding planting instance.

ALTER TABLE public.plant_growth_photos
ADD COLUMN IF NOT EXISTS planting_id UUID; -- Made idempotent

-- Drop constraint if it exists before trying to add it
ALTER TABLE public.plant_growth_photos
DROP CONSTRAINT IF EXISTS fk_plant_growth_photos_planting_id;

ALTER TABLE public.plant_growth_photos
ADD CONSTRAINT fk_plant_growth_photos_planting_id
    FOREIGN KEY(planting_id)
    REFERENCES public.plantings(id) -- Assumes plantings table is named 'plantings' and PK is 'id'.
    ON DELETE SET NULL; -- If the referenced planting is deleted, set planting_id to NULL.
                        -- Consider ON DELETE CASCADE if photos should be deleted with the planting.

COMMENT ON COLUMN public.plant_growth_photos.planting_id IS 'Foreign key referencing the specific planting instance this photo belongs to.'; 