/**
 * Soil samples API client — mirrors DSAI_frontend/src/lib/api/soilSamples.ts pattern.
 */

import { apiGet, apiPost } from './client';
import type { SoilSample, CreateSamplePayload } from '@/types/garden';

export async function fetchSamples(): Promise<SoilSample[]> {
  const data = await apiGet<unknown>('samples');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as SoilSample[];
}

export async function fetchSample(sampleId: string): Promise<SoilSample> {
  return apiGet<SoilSample>(`samples/${sampleId}`);
}

export async function createSample(payload: CreateSamplePayload): Promise<SoilSample> {
  return apiPost<SoilSample>('samples', {
    sample_type: 'soil',
    collection_date: new Date().toISOString(),
    ...payload,
  });
}
