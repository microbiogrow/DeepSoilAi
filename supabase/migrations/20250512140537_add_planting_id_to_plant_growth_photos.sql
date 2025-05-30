-- Add a foreign key column to plant_growth_photos to link to the plantings table.
-- This allows associating a specific plant growth photo with its corresponding planting instance.

ALTER TABLE public.plant_growth_photos
ADD COLUMN planting_id UUID, -- Assumes the primary key of plantings table is UUID. Adjust if different.
ADD CONSTRAINT fk_plant_growth_photos_planting_id
    FOREIGN KEY(planting_id)
    REFERENCES public.plantings(id) -- Assumes plantings table is named 'plantings' and PK is 'id'.
    ON DELETE SET NULL; -- If the referenced planting is deleted, set planting_id to NULL.
                        -- Consider ON DELETE CASCADE if photos should be deleted with the planting.

COMMENT ON COLUMN public.plant_growth_photos.planting_id IS 'Foreign key referencing the specific planting instance this photo belongs to.'; 