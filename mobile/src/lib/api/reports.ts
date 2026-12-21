import { apiGet, encodePathSegment } from './client';
import type { CfltReport } from '@/types/report';

export async function fetchSampleReport(sampleId: string): Promise<CfltReport> {
  return apiGet<CfltReport>(`samples/${encodePathSegment(sampleId)}/report`);
}
