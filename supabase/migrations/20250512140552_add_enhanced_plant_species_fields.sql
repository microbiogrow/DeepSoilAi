-- File: migration_add_enhanced_plant_species_fields.sql
-- Description: Adds new columns to the plant_species table to support enhanced frontend display.

ALTER TABLE public.plant_species
    ADD COLUMN cultivation_details JSONB NULL,
    ADD COLUMN culinary_uses JSONB NULL, -- Can store a Markdown string or an array of strings
    ADD COLUMN medicinal_properties JSONB NULL, -- Can store a Markdown string or an array of strings
    ADD COLUMN ecological_role JSONB NULL, -- Can store a Markdown string or an array of strings
    ADD COLUMN origin_and_distribution TEXT NULL,
    ADD COLUMN propagation_methods JSONB NULL, -- Can store a Markdown string or an array of strings
    ADD COLUMN warnings_or_toxicity TEXT NULL,
    ADD COLUMN detailed_common_pests JSONB NULL, -- Array of PestOrDiseaseDetail objects
    ADD COLUMN detailed_common_diseases JSONB NULL, -- Array of PestOrDiseaseDetail objects
    ADD COLUMN suggested_companion_plants JSONB NULL, -- Array of CompanionInfo objects
    ADD COLUMN suggested_non_companion_plants JSONB NULL; -- Array of CompanionInfo objects

-- Optional: Add comments to the new columns for better schema understanding
COMMENT ON COLUMN public.plant_species.cultivation_details IS 'Structured cultivation information: { soil_type: string, sunlight_preference: string, water_needs: string, hardiness_zones: string }';
COMMENT ON COLUMN public.plant_species.culinary_uses IS 'Culinary uses of the plant, can be Markdown text or an array of strings.';
COMMENT ON COLUMN public.plant_species.medicinal_properties IS 'Medicinal properties and uses, can be Markdown text or an array of strings.';
COMMENT ON COLUMN public.plant_species.ecological_role IS 'Ecological role of the plant (e.g., "Attracts pollinators", "Nitrogen fixer"), can be Markdown text or an array of strings.';
COMMENT ON COLUMN public.plant_species.origin_and_distribution IS 'Text describing native range and where it''s commonly found (Markdown enabled).';
COMMENT ON COLUMN public.plant_species.propagation_methods IS 'Propagation methods (e.g., "Seed", "Cuttings"), can be Markdown text or an array of strings.';
COMMENT ON COLUMN public.plant_species.warnings_or_toxicity IS 'Important warnings or toxicity information (Markdown enabled).';
COMMENT ON COLUMN public.plant_species.detailed_common_pests IS 'Array of objects detailing common pests: { name: string; type: ''pest'' | ''disease''; description?: string; control_methods?: string; image_url?: string; }';
COMMENT ON COLUMN public.plant_species.detailed_common_diseases IS 'Array of objects detailing common diseases: { name: string; type: ''pest'' | ''disease''; description?: string; control_methods?: string; image_url?: string; }';
COMMENT ON COLUMN public.plant_species.suggested_companion_plants IS 'Array of objects for suggested companion plants: { species_id: string; name: string; benefits?: string; }';
COMMENT ON COLUMN public.plant_species.suggested_non_companion_plants IS 'Array of objects for plants to avoid planting with: { species_id: string; name: string; reasons?: string; }'; 