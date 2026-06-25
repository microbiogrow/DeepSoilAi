/**
 * Plantings API client — mirrors DSAI_frontend/src/lib/api/plantings.ts pattern.
 */

import { apiGet, apiPost } from './client';
import type { PlantingInstance, CreatePlantingPayload } from '@/types/garden';

export async function fetchPlantings(): Promise<PlantingInstance[]> {
  const data = await apiGet<unknown>('plantings');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantingInstance[];
}

export async function fetchPlanting(plantingId: string): Promise<PlantingInstance> {
  return apiGet<PlantingInstance>(`plantings/${plantingId}`);
}

export async function createPlanting(
  payload: CreatePlantingPayload,
): Promise<{ created_instance: PlantingInstance }> {
  return apiPost('plantings', payload) as Promise<{ created_instance: PlantingInstance }>;
}

export async function deletePlanting(plantingId: string): Promise<void> {
  await apiGet(`plantings/${plantingId}/delete`);
}
