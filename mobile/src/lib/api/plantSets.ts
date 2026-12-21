import { apiGet, apiPost, apiPut, apiDelete, encodePathSegment } from './client';
import type { PlantSet, CreatePlantSetPayload } from '@/types/plantSet';

export async function fetchPlantSets(): Promise<PlantSet[]> {
  const data = await apiGet<unknown>('plant-sets');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantSet[];
}

export async function fetchPlantSetsForBed(bedId: string): Promise<PlantSet[]> {
  const data = await apiGet<unknown>(`garden-beds/${encodePathSegment(bedId)}/plant-sets`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantSet[];
}

export async function createPlantSet(payload: CreatePlantSetPayload): Promise<PlantSet> {
  return apiPost<PlantSet>('plant-sets', payload);
}

export async function assignPlantSetToSystem(
  plantSetId: string,
  systemId: string | null,
): Promise<{ success: boolean }> {
  return apiPut<{ success: boolean }>(`systems/plant-sets/${encodePathSegment(plantSetId)}/system`, {
    system_id: systemId,
  });
}

export async function deletePlantSet(plantSetId: string): Promise<void> {
  await apiDelete(`plant-sets/${encodePathSegment(plantSetId)}`);
}
