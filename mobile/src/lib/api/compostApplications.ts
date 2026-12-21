import { apiGet, apiPost, encodePathSegment } from './client';
import type { CompostApplication, CreateCompostApplicationPayload } from '@/types/compostApplication';

export async function fetchAllCompostApplications(): Promise<CompostApplication[]> {
  const data = await apiGet<unknown>('garden-beds/compost-applications');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as CompostApplication[];
}

export async function fetchCompostApplications(bedId: string): Promise<CompostApplication[]> {
  const data = await apiGet<unknown>(`garden-beds/${encodePathSegment(bedId)}/compost`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as CompostApplication[];
}

export async function createCompostApplication(
  bedId: string,
  payload: CreateCompostApplicationPayload,
): Promise<CompostApplication> {
  const data = await apiPost<{ data?: CompostApplication } | CompostApplication>(
    `garden-beds/${encodePathSegment(bedId)}/compost`,
    payload,
  );
  if (data && typeof data === 'object' && 'data' in data && data.data) {
    return data.data;
  }
  return data as CompostApplication;
}
