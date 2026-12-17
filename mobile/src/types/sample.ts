/**
 * Sample / lab types.
 *
 * Backend shapes:
 * - GET /api/samples and POST /api/samples return snake_case rows.
 * - GET /api/samples/:sampleId returns camelCase with soilSampleCores + slides.
 * - POST /api/samples/:sampleId/cores returns camelCase.
 * - POST /api/samples/cores/:coreId/media returns camelCase media rows with `url`.
 */

export type SampleStatus =
  | 'draft'
  | 'awaiting_analysis'
  | 'analysis_in_progress'
  | 'analysis_complete'
  | 'analysis_failed'
  | 'cancelled'
  | 'pending'
  | 'in_progress'
  | 'complete'
  | 'collected';

export type SampleType =
  | 'soil'
  | 'compost'
  | 'vermicast'
  | 'compost_tea_brew'
  | 'compost_extract'
  | 'compost_pile'
  | 'other';

export const SAMPLE_TYPE_CREATE_OPTIONS = [
  'soil',
  'compost',
  'vermicast',
  'compost_tea_brew',
  'compost_extract',
] as const;

export type SampleLocationStatus =
  | 'missing'
  | 'pending'
  | 'verified'
  | 'weak'
  | 'imported'
  | 'overridden';

export type LabStatus = 'pending' | 'in_progress' | 'complete' | null;

export interface SampleSummary {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  collection_date: string;
  status: SampleStatus;
  sample_type: SampleType;
  bed_id?: string | null;
  planting_id?: string | null;
  pile_id?: string | null;
  facility_id?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  gps_accuracy_m?: number | null;
  gps_altitude_m?: number | null;
  gps_captured_at?: string | null;
  gps_capture_source?: string | null;
  gps_capture_device?: string | null;
  location?: string | null;
  location_status?: SampleLocationStatus | null;
  collected_by_user_id?: string | null;
  collected_by_name?: string | null;
  collected_by_kind?: string | null;
  collected_at?: string | null;
  owner_lab_id?: string | null;
  processing_lab_id?: string | null;
  submitted_to_lab_id?: string | null;
  lab_status?: LabStatus;
  lab_received_at?: string | null;
  disposal_status?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SampleMedia {
  id: string;
  coreId?: string | null;
  frameId?: string | null;
  mediaUrl: string;
  mediaType: string;
  createdAt: string;
  src?: string | null;
  alt?: string | null;
  bucket?: string | null;
  path?: string | null;
}

export interface SampleCore {
  id: string;
  sampleId: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
  createdAt: string;
  depthCm?: number | null;
  coreDiameterCm?: number | null;
  samplePosition?: string | null;
  replicateIndex?: number | null;
  accuracyM?: number | null;
  altitudeM?: number | null;
  capturedAt?: string | null;
  captureSource?: string | null;
  captureDevice?: string | null;
  media?: SampleMedia[];
}

export interface SlideSummary {
  id: string;
  sampleId: string;
  slideNumber: number;
  name?: string | null;
  notes?: string | null;
  status: string;
  analysisStatus?: string | null;
  dilutionId?: string | null;
  source?: string | null;
  createdAt: string;
  updatedAt?: string;
  frames?: Array<{
    id: string;
    frameCoordinate: string;
    frameNumber: number;
    media?: SampleMedia[];
  }>;
  analysisSummary?: {
    frameCount?: number;
    mediaCount?: number;
    analyzedMediaCount?: number;
    pendingMediaCount?: number;
    failedMediaCount?: number;
    bacteriaTotal?: number;
    fungiTotal?: number;
    actinobacteriaTotal?: number;
    oomyceteTotal?: number;
    biomassTotalPerMlUg?: number;
    meanConfidence?: number;
    organismTotals?: Record<string, number>;
  } | null;
}

export interface SampleDetail {
  id: string;
  userId: string;
  name: string;
  sampleName?: string | null;
  description?: string | null;
  collectionDate: string;
  status: SampleStatus;
  sampleType: SampleType;
  bedId?: string | null;
  plantingId?: string | null;
  pileId?: string | null;
  facilityId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  gpsAccuracyM?: number | null;
  gpsAltitudeM?: number | null;
  gpsCapturedAt?: string | null;
  gpsCaptureSource?: string | null;
  gpsCaptureDevice?: string | null;
  location?: string | null;
  locationStatus?: SampleLocationStatus | null;
  collectedByUserId?: string | null;
  collectedByName?: string | null;
  collectedByKind?: string | null;
  collectedAt?: string | null;
  ownerLabId?: string | null;
  submittedToLabId?: string | null;
  processingLabId?: string | null;
  labStatus?: LabStatus;
  labReceivedAt?: string | null;
  disposalStatus?: string | null;
  createdAt: string;
  updatedAt: string;
  ownerLabName?: string | null;
  submittedToLabName?: string | null;
  processingLabName?: string | null;
  soilSampleCores: SampleCore[];
  slides: SlideSummary[];
  fovCalibration?: Record<string, unknown> | null;
  pipetteCalibration?: Record<string, unknown> | null;
}

export interface SampleDilution {
  id: string;
  sampleId: string;
  parentDilutionId?: string | null;
  label: string;
  dilutionFactorNumerator: number;
  dilutionFactorDenominator: number;
  prepDate: string;
  prepNotes?: string | null;
  waterSource?: string | null;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDilutionPayload {
  label: string;
  dilutionFactorNumerator: number;
  dilutionFactorDenominator: number;
  parentDilutionId?: string | null;
  prepDate?: string;
  prepNotes?: string;
  waterSource?: string;
}

export interface CustodyEvent {
  id: string;
  sampleId: string;
  eventType: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorLabId?: string | null;
  actorLabName?: string | null;
  deviceId?: string | null;
  occurredAt: string;
  recordedAt: string;
  entityType?: string | null;
  entityId?: string | null;
  sourceSystem?: string | null;
  notes?: string | null;
  payload?: Record<string, unknown> | null;
}

export interface CreateSamplePayload {
  name: string;
  description?: string | null;
  collection_date?: string;
  sample_type?: SampleType;
  bed_id?: string | null;
  planting_id?: string | null;
  pile_id?: string | null;
  facility_id?: string | null;
  location?: string | null;
  latitude: number;
  longitude: number;
  gps_accuracy_m?: number | null;
  gps_altitude_m?: number | null;
  gps_captured_at?: string | null;
  gps_capture_source?: 'device_gps' | 'manual_entry' | 'imported';
  gps_capture_device?: string | null;
  collected_by_name?: string | null;
  collected_by_email?: string | null;
  collected_by_kind?: 'owner' | 'ecosystem_user' | 'external_name' | 'lab_operator';
}

export interface AddCorePayload {
  latitude: number;
  longitude: number;
  notes?: string | null;
  accuracy_m?: number | null;
  altitude_m?: number | null;
  captured_at?: string | null;
  capture_source?: 'device_gps' | 'manual_entry' | 'imported';
  capture_device?: string | null;
}

export interface UpdateCorePayload {
  depth_cm?: number;
  core_diameter_cm?: number;
  sample_position?: 'stem_to_dripline' | 'grid_cell' | 'compost_subsample' | 'edge_exclusion' | 'custom';
  replicate_index?: number;
}

export const SAMPLE_STATUS_LABELS: Record<SampleStatus, string> = {
  draft: 'Draft',
  awaiting_analysis: 'Awaiting Analysis',
  analysis_in_progress: 'Analysis In Progress',
  analysis_complete: 'Analysis Complete',
  analysis_failed: 'Analysis Failed',
  cancelled: 'Cancelled',
  pending: 'Pending',
  in_progress: 'In Progress',
  complete: 'Complete',
  collected: 'Collected',
};

export const SAMPLE_TYPE_LABELS: Record<SampleType, string> = {
  soil: 'Soil',
  compost: 'Compost',
  vermicast: 'Vermicast',
  compost_tea_brew: 'Compost Tea Brew',
  compost_extract: 'Compost Extract',
  compost_pile: 'Compost Pile',
  other: 'Other',
};

export const SAMPLE_LOCATION_LABELS: Record<SampleLocationStatus, string> = {
  missing: 'Missing',
  pending: 'Pending',
  verified: 'Verified',
  weak: 'Weak',
  imported: 'Imported',
  overridden: 'Overridden',
};
