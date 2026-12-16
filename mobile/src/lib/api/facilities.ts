/**
 * Facilities API client.
 */

import { apiGet, apiPost, apiPut, apiDelete } from './client';
import type { Facility, CreateFacilityPayload, UpdateFacilityPayload } from '@/types/facility';

export async function fetchFacilities(): Promise<Facility[]> {
  const data = await apiGet<unknown>('facilities');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as Facility[];
}

export async function fetchFacility(facilityId: string): Promise<Facility> {
  return apiGet<Facility>(`facilities/${facilityId}`);
}

export async function createFacility(payload: CreateFacilityPayload): Promise<Facility> {
  return apiPost<Facility>('facilities', payload);
}

export async function updateFacility(facilityId: string, payload: UpdateFacilityPayload): Promise<Facility> {
  return apiPut<Facility>(`facilities/${facilityId}`, payload);
}

export async function deleteFacility(facilityId: string): Promise<void> {
  await apiDelete(`facilities/${facilityId}`);
}
