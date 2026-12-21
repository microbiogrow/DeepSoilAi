import { apiGet, apiPost, encodePathSegment } from './client';
import type { GardenSystem, CreateSystemPayload } from '@/types/system';

export async function fetchSystems(): Promise<GardenSystem[]> {
  const data = await apiGet<{ data?: GardenSystem[] }>('systems');
  return data.data ?? [];
}

export async function fetchSystemsForBed(bedId: string): Promise<GardenSystem[]> {
  const data = await apiGet<unknown>(`garden-beds/${encodePathSegment(bedId)}/systems`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as GardenSystem[];
}

export async function createSystem(bedId: string, payload: CreateSystemPayload): Promise<GardenSystem> {
  return apiPost<GardenSystem>(`garden-beds/${encodePathSegment(bedId)}/systems`, payload);
}
