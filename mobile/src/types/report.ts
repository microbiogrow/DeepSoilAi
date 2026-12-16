import type { SampleDilution } from './sample';

export interface CfltReportOrganism {
  organismType: string;
  count: number;
  fungalDiameterMicrometers?: number | null;
  fungalLengthMicrometers?: number | null;
  actinobacteriaLengthUm?: number | null;
  oomyceteDiameterUm?: number | null;
  oomyceteLengthUm?: number | null;
  filamentColor?: string | null;
  septaObserved?: boolean | null;
  beneficialScore?: number | null;
  qualitativeNotes?: string | null;
}

export interface CfltReportFrame {
  id: string;
  frameCoordinate?: string | null;
  notes?: string | null;
  organisms: CfltReportOrganism[];
}

export interface CfltReportGridCell {
  readingNumber: number;
  fovIndex: number;
  frame: CfltReportFrame | null;
}

export interface CfltReportAssessmentStat {
  organismType: string;
  readingCount: number;
  totalCount: number;
  meanPerFov: number;
  stdDev: number;
  cvPct: number;
  reliability: 'optimal' | 'acceptable' | 'unreliable';
}

export interface CfltReportNematodeScan {
  assessmentId: string;
  completedAt: string | null;
  totals: Array<{
    functionalGroup: string;
    totalCount: number;
    framesObserved: number;
    pctOfTotal: number;
  }>;
}

export interface CfltReport {
  reportId: string;
  generatedAt: string;
  version: '1.0';
  sample: {
    id: string;
    name: string | null;
    collectionDate: string | null;
    source: string | null;
    status: string;
    facilityId: string | null;
  };
  chainOfCustody: {
    boundaryDefinition: string | null;
    collectionMethod: string | null;
    gridStrategy: string | null;
    shippingMethod: string | null;
    receivedAt: string | null;
    timeToAssessmentHours: number | null;
  } | null;
  dilutions: SampleDilution[];
  nematodeScan: CfltReportNematodeScan | null;
  mainAssessment: {
    assessmentId: string;
    completedAt: string | null;
    grid: CfltReportGridCell[];
    statistics: CfltReportAssessmentStat[];
  } | null;
  contamination: {
    severity: string;
    flags: Record<string, unknown>;
    recommendedDisposal: string;
    clientNotificationDraft: string | null;
  };
  disposalStatus: string | null;
  assessor: {
    userId: string;
    cltCode: string | null;
    certStatus: string | null;
    certExpiresAt: string | null;
  };
}
