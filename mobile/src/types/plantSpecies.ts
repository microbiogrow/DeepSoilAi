export interface PlantSpecies {
  id: string;
  name: string;
  species_name?: string | null;
  description?: string | null;
  image_url?: string | null;
  planting_instance_count?: number | null;
}
