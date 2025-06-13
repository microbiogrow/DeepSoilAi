-- File: 20250512140551_5_add_image_fields_to_plant_species.sql
-- Description: Adds main_image_id and image_gallery columns to the plant_species table.

ALTER TABLE public.plant_species
    ADD COLUMN IF NOT EXISTS main_image_id UUID NULL,
    ADD COLUMN IF NOT EXISTS image_gallery JSONB NULL;

COMMENT ON COLUMN public.plant_species.main_image_id IS 'UUID of the main display image for the plant species, references an image in a storage bucket (e.g., plant_species_images).';
COMMENT ON COLUMN public.plant_species.image_gallery IS 'Stores an array of image metadata objects for a gallery. Example: [{ "id": "uuid", "url": "...", "caption": "..." }]'; 