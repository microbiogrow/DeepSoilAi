/**
 * Garden beds API client — mirrors DSAI_frontend/src/lib/api/garden.ts pattern.
 */

import { apiGet, apiPost, apiPut, apiDelete, encodePathSegment } from './client';
import type {
  GardenBed, CreateGardenBedPayload, UpdateGardenBedPayload,
  PlantingInstance, PlantSet,
} from '@/types/garden';

// ── Garden Beds ──────────────────────────────────────────────────────────────

export async function fetchGardenBeds(): Promise<GardenBed[]> {
  const data = await apiGet<unknown>('garden-beds');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as GardenBed[];
}

export async function fetchGardenBed(bedId: string): Promise<GardenBed> {
  return apiGet<GardenBed>(`garden-beds/${encodePathSegment(bedId)}`);
}

export async function createGardenBed(payload: CreateGardenBedPayload): Promise<GardenBed> {
  return apiPost<GardenBed>('garden-beds', payload);
}

export async function updateGardenBed(bedId: string, payload: UpdateGardenBedPayload): Promise<GardenBed> {
  return apiPut<GardenBed>(`garden-beds/${encodePathSegment(bedId)}`, payload);
}

export async function deleteGardenBed(bedId: string): Promise<void> {
  await apiDelete(`garden-beds/${encodePathSegment(bedId)}`);
}

// ── Plants in Bed ────────────────────────────────────────────────────────────

export async function fetchPlantsInBed(bedId: string): Promise<PlantingInstance[]> {
  const data = await apiGet<unknown>(`garden-beds/${encodePathSegment(bedId)}/plants`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantingInstance[];
}

// ── Plant Sets for Bed ──────────────────────────────────────────────────────

export async function fetchPlantSetsForBed(bedId: string): Promise<PlantSet[]> {
  const data = await apiGet<unknown>(`garden-beds/${encodePathSegment(bedId)}/plant-sets`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PlantSet[];
}
