import { apiGet, apiPost } from './client';
import type {
  SampleAssessment,
  AssessmentStatRow,
  AssessmentFrameGrid,
  NematodeTotalRow,
  CreateAssessmentPayload,
  CreateNematodeScanPayload,
} from '@/types/assessment';

export async function fetchAssessments(sampleId: string): Promise<SampleAssessment[]> {
  const data = await apiGet<unknown>(`samples/${sampleId}/assessments`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as SampleAssessment[];
}

export async function createAssessment(
  sampleId: string,
  payload: CreateAssessmentPayload,
): Promise<SampleAssessment> {
  return apiPost<SampleAssessment>(`samples/${sampleId}/assessments`, {
    assessment_type: payload.assessmentType ?? 'main',
    pattern: payload.pattern ?? 'five_face_die',
    expected_readings: payload.expectedReadings ?? 5,
    expected_fovs: payload.expectedFovs ?? 5,
  });
}

export async function createNematodeScan(
  sampleId: string,
  payload: CreateNematodeScanPayload,
): Promise<SampleAssessment> {
  return apiPost<SampleAssessment>(`samples/${sampleId}/assessments/nematode-scan`, {
    scan_magnification: payload.scanMagnification ?? 10,
    scan_lanes: payload.scanLanes,
    is_full_coverslip: payload.isFullCoverslip ?? true,
  });
}

export async function fetchAssessment(assessmentId: string): Promise<SampleAssessment> {
  return apiGet<SampleAssessment>(`samples/assessments/${assessmentId}`);
}

export async function fetchAssessmentStatistics(assessmentId: string): Promise<AssessmentStatRow[]> {
  const data = await apiGet<unknown>(`samples/assessments/${assessmentId}/statistics`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as AssessmentStatRow[];
}

export async function fetchAssessmentGrid(assessmentId: string): Promise<AssessmentFrameGrid> {
  return apiGet<AssessmentFrameGrid>(`samples/assessments/${assessmentId}/grid`);
}

export async function fetchNematodeTotals(assessmentId: string): Promise<NematodeTotalRow[]> {
  const data = await apiGet<unknown>(`samples/assessments/${assessmentId}/nematode-totals`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as NematodeTotalRow[];
}

export async function completeAssessment(assessmentId: string): Promise<SampleAssessment> {
  return apiPost<SampleAssessment>(`samples/assessments/${assessmentId}/complete`);
}
