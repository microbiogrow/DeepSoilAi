import { apiGet } from './client';
import type { PlantSpecies } from '@/types/plantSpecies';

export async function fetchPlantSpecies(): Promise<PlantSpecies[]> {
  const data = await apiGet<unknown>('plant-species');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantSpecies[];
}
