-- File: migration_add_default_value_to_plant_species_images_fields.sql
-- Description: Sets a default value for main_image_id and image_gallery in plant_species table.

ALTER TABLE public.plant_species
    ALTER COLUMN main_image_id SET DEFAULT NULL,
    ALTER COLUMN image_gallery SET DEFAULT '{}'::JSONB;

-- Comment to clarify the default for image_gallery
COMMENT ON COLUMN public.plant_species.image_gallery IS 'Stores an array of image metadata objects. Defaults to an empty array. Example: [{ "id": "uuid", "url": "...", "caption": "..." }]'; 
-- Triggering CI run 