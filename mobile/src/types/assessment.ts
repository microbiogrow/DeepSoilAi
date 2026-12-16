export type AssessmentType = 'main' | 'bacterial_count' | 'nematode_scan' | 'custom';
export type AssessmentPattern = 'five_face_die' | 'swimming_lanes' | 'nematode_scan' | 'custom';
export type AssessmentStatus = 'open' | 'complete' | 'archived';
export type ReliabilityBand = 'optimal' | 'acceptable' | 'unreliable';

export interface SampleAssessment {
  id: string;
  sampleId: string;
  assessmentType: AssessmentType;
  pattern: AssessmentPattern;
  expectedReadings: number;
  expectedFovs: number;
  status: AssessmentStatus;
  completedAt?: string | null;
  fovCalibrationId?: string | null;
  pipetteCalibrationId?: string | null;
  scanMagnification?: number | null;
  scanLanes?: number | null;
  isFullCoverslip?: boolean | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentFrameCell {
  id: string;
  readingNumber: number | null;
  fovIndex: number | null;
  frameCoordinate: string;
  createdAt: string;
  notes?: string | null;
}

export interface AssessmentFrameGrid {
  assessment: SampleAssessment;
  frames: AssessmentFrameCell[];
}

export interface AssessmentStatRow {
  organismType: string;
  readingCount: number;
  totalCount: number;
  meanPerFov: number;
  stdDev: number;
  cvPct: number;
  reliability: ReliabilityBand;
}

export interface NematodeTotalRow {
  functionalGroup: string;
  totalCount: number;
  framesObserved: number;
  pctOfTotal: number;
}

export interface CreateAssessmentPayload {
  assessmentType?: AssessmentType;
  pattern?: AssessmentPattern;
  expectedReadings?: number;
  expectedFovs?: number;
}

export interface CreateNematodeScanPayload {
  scanMagnification?: number;
  scanLanes?: number;
  isFullCoverslip?: boolean;
}

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  main: 'Main Assessment (5×5)',
  bacterial_count: 'Bacterial Count',
  nematode_scan: 'Nematode Scan',
  custom: 'Custom',
};

export const ASSESSMENT_PATTERN_LABELS: Record<AssessmentPattern, string> = {
  five_face_die: 'Five-Face-of-Die',
  swimming_lanes: 'Swimming Lanes',
  nematode_scan: 'Nematode Scan',
  custom: 'Custom',
};

export const RELIABILITY_LABELS: Record<ReliabilityBand, string> = {
  optimal: 'Optimal',
  acceptable: 'Acceptable',
  unreliable: 'Unreliable',
};
