// Shared types for the database service.
// Extracted from the monolithic database.ts to keep repositories focused.

export interface Sample {
  id: string;
  user_id: string;
  organization_id?: string | null;
  farm_id?: string | null;
  project_id?: string | null;
  field_id?: string | null;
  plot_id?: string | null;
  facility_id?: string | null;
  bed_id?: string | null;
  planting_id?: string | null;
  pile_id?: string | null;
  site_id?: string | null;
  device_id?: string | null;
  name: string;
  description?: string;
  location?: string;
  latitude?: number | null;
  longitude?: number | null;
  gps_accuracy_m?: number | null;
  gps_altitude_m?: number | null;
  gps_captured_at?: string | null;
  gps_capture_source?: 'device_gps' | 'manual_entry' | 'imported' | null;
  gps_capture_device?: string | null;
  collection_date: string;
  sample_type: 'soil' | 'compost_pile' | 'compost_tea_extract' | 'compost_tea_brew' | 'vermicast' | 'other';
  status?: 'planned' | 'in_progress' | 'collected' | 'validated' | 'synced' | 'archived';
  lab_status?: 'pending' | 'in_progress' | 'complete';
  processing_lab_id?: string | null;
  lab_received_at?: string | null;
  desktop_session_id?: string | null;
  version?: number | null;
  sync_status?: 'local_only' | 'pending' | 'synced' | 'conflict';
  last_synced_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Slide {
  id: string;
  sample_id: string;
  name: string;
  slide_number: number;
  description?: string;
  dilution_id?: string | null;
  version?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Frame {
  id: string;
  slide_id: string;
  gridPosition: string;
  depth_level: number;
  image_number: number;
  file_path: string;
  file_type: 'image' | 'video';
  metadata?: string;
  created_at: string;
  updated_at: string;
}

export interface MediaFile {
  id: string;
  filename: string;
  filePath: string;
  fileType: 'image' | 'video';
  fileSize: number;
  timestamp: string;
  metadata?: any;
  sampleId: string;
  slideId: string;
  gridPosition: string;
  depthLevel: number;
  mediaNumber: number;
  organisms?: string[];
  cloud_bucket?: string | null;
  cloud_path?: string | null;
  cloud_media_id?: string | null;
  upload_status?: 'local' | 'queued' | 'uploading' | 'uploaded' | 'linked' | 'failed' | null;
  upload_error?: string | null;
  uploaded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Analysis {
  id: string;
  frame_id: string;
  analysis_type: 'soil_composition' | 'microorganism_count' | 'nutrient_analysis';
  results: string;
  confidence_score: number;
  status: 'pending' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
}

export interface OrganismAnnotation {
  id: string;
  media_id: string;
  taxon_id: string;
  name: string;
  confidence?: number;
  tags?: string[];
  sync_status?: 'local' | 'pending' | 'synced' | 'failed' | null;
  sync_error?: string | null;
  synced_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaUploadOutboxEntry {
  id: number;
  media_file_id: string;
  local_file_path: string;
  filename: string;
  file_size: number;
  checksum: string | null;
  bucket: string;
  cloud_path: string;
  sample_id: string | null;
  slide_id: string | null;
  grid_position: string | null;
  depth_level: number | null;
  media_number: number | null;
  metadata_json: string | null;
  status: 'pending' | 'uploading' | 'uploaded' | 'linking' | 'synced' | 'failed';
  retry_count: number;
  last_error: string | null;
  last_attempt_at: string | null;
  next_attempt_at: string | null;
  cloud_media_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MicroscopeSettings {
  id: string;
  media_id: string;
  objective?: string;
  tube_mag?: number;
  total_mag?: number;
  exposure_ms?: number;
  gain?: number;
  white_balance?: string;
  illumination?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface SlideDefaults {
  id: string;
  slide_id: string;
  objective?: string;
  total_mag?: number;
  camera_resolution?: string;
  notes?: string;
  eyepiece_factor?: string;
  camera_model?: string;
  microscope_model?: string;
  created_at: string;
  updated_at: string;
}

export interface OutboxEntry {
  id: number;
  op: string;
  type: string;
  entity_id: string;
  payload: any;
  version: number | null;
  updated_at: string;
  status: string;
  retries: number;
  last_error: string | null;
  created_at: string;
}

export interface ConflictEntry {
  id: number;
  type: string;
  entity_id: string;
  client_version: number | null;
  server_version: number | null;
  message: string;
  payload: any;
}

export interface MetricsTrendEntry {
  ts: string;
  batch_size: number;
  status: string;
  attempts: number;
  successes: number;
  conflicts: number;
  errors: number;
  auth_errors: number;
}

export interface SyncMetrics {
  attempts: number;
  successes: number;
  conflicts: number;
  errors: number;
  auth_errors: number;
  last_outbox_run: string | null;
}

export interface AlignmentStatus {
  sampleId: string;
  name: string;
  slidesCount: number;
  framesCount: number;
  mediaCount: number;
  status: 'aligned' | 'missing_slides' | 'missing_frames' | 'missing_media';
}

export interface SyncDeltaResult {
  created: number;
  updated: number;
  deleted: number;
  cursor: string | null;
}
