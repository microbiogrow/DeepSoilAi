/**
 * Plantings API client — mirrors DSAI_frontend/src/lib/api/plantings.ts pattern.
 */

import { apiGet, apiPost, apiPut, apiDelete } from './client';
import type { PlantingInstance, CreatePlantingPayload } from '@/types/garden';

export async function fetchPlantings(bedId?: string): Promise<PlantingInstance[]> {
  const query = bedId ? `?garden_bed_id=${encodeURIComponent(bedId)}` : '';
  const data = await apiGet<unknown>(`plantings${query}`);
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

export async function updatePlanting(
  plantingId: string,
  payload: Partial<CreatePlantingPayload>,
): Promise<PlantingInstance> {
  return apiPut<PlantingInstance>(`plantings/${plantingId}`, payload);
}

export async function deletePlanting(plantingId: string): Promise<void> {
  await apiDelete(`plantings/${plantingId}`);
}
