/**
 * DatabaseServiceInterface
 * 
 * This interface defines the methods that all database service implementations should provide.
 * Both the real DatabaseService and MockDatabaseService implement this interface.
 */
export interface DatabaseServiceInterface {
  initDatabase(): Promise<boolean>;
  createSample(sample: any): Promise<any>;
  updateSample(id: string, updates: any): Promise<any | null>;
  getSample(id: string): Promise<any>;
  getSamples(userId: string, filters?: { organization_id?: string|null; farm_id?: string|null; project_id?: string|null }): Promise<any[]>;
  deleteSample(id: string): Promise<boolean>;
  createSlide(slide: any): Promise<any>;
  getSlides(sampleId: string): Promise<any[]>;
  getSlide(id: string): Promise<any | null>;
  updateSlide(id: string, updates: any): Promise<any | null>;
  deleteSlide(id: string): Promise<boolean>;
  createFrame(frame: any): Promise<any>;
  getFrames(slideId: string): Promise<any[]>;
  generateFileName(params: any): Promise<string>;
  createMediaFile(mediaFile: any): Promise<any>;
  getMediaForGridPosition(sampleId: string, slideId: string, gridPosition: string): Promise<any[]>;
  getMediaForSlide(sampleId: string, slideId: string): Promise<any[]>;
  getMediaFile(id: string): Promise<any | null>;
  deleteMediaFile(id: string): Promise<boolean>;
  updateMediaCloudState(id: string, patch: {
    cloud_bucket?: string | null;
    cloud_path?: string | null;
    cloud_media_id?: string | null;
    upload_status?: string | null;
    upload_error?: string | null;
    uploaded_at?: string | null;
  }): Promise<void>;
  // Media upload outbox
  enqueueMediaUpload(input: any): Promise<any>;
  getMediaUploadOutbox(mediaFileId: string): Promise<any | null>;
  listMediaUploadOutbox(status?: string, limit?: number): Promise<any[]>;
  claimMediaUploadBatch(limit: number, maxRetries: number): Promise<any[]>;
  markMediaUploadSynced(id: number, cloudMediaId: string | null): Promise<void>;
  markMediaUploadFailure(id: number, error: string, maxRetries: number, nextAttemptAt: string): Promise<void>;
  resetMediaUpload(id: number): Promise<void>;
  // New metadata methods
  createOrganismAnnotation(annotation: any): Promise<any>;
  replaceOrganismAnnotations(mediaId: string, items: any[]): Promise<any[]>;
  getOrganismsForMedia(mediaId: string): Promise<any[]>;
  getMediaIdsPendingLabelSync(limit?: number): Promise<string[]>;
  markAnnotationsSynced(mediaId: string): Promise<void>;
  markAnnotationSyncError(mediaId: string, error: string): Promise<void>;
  resetAnnotationSync(mediaId: string): Promise<void>;
  upsertMicroscopeSettings(settings: any): Promise<any>;
  getMicroscopeSettingsForMedia(mediaId: string): Promise<any | null>;
  upsertSlideDefaults(slideId: string, settings: any): Promise<any>;
  getSlideDefaults(slideId: string): Promise<any | null>;

  // Sync read-side
  saveSyncDelta(delta: { cursor: string | null; created: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; updated: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; tombstones: Array<{ id: string; type: string; deletedAt: string }>; }): Promise<{ created: number; updated: number; deleted: number; cursor: string | null; }>;
  getSyncStats(): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }>;

  // Alignment
  getAlignmentStatus(userId: string): Promise<Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: 'aligned'|'missing_slides'|'missing_frames'|'missing_media' }>>;
  getAlignmentDetails(sampleId: string): Promise<{ sampleId: string; slides: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions: string[] }>; }>;

  // Outbox write-side
  enqueueOutbox(op: 'created'|'updated'|'deleted', type: string, entityId: string, payload: any, version?: number, updatedAt?: string): Promise<number>;
  getPendingOutbox(limit?: number): Promise<Array<{id:number; op:string; type:string; entity_id:string; payload:any; version:number|null; updated_at:string}>>;
  markOutboxResult(ids: number[], status: 'sent'|'error'|'conflict', lastError?: string): Promise<void>;
  getOutbox(status?: 'pending'|'sent'|'error'|'conflict', limit?: number): Promise<Array<{id:number; op:string; type:string; entity_id:string; status:string; retries:number; last_error:string|null; created_at:string; updated_at:string}>>;
  retryOutboxItem(id: number): Promise<void>;
  cancelOutboxItem(id: number): Promise<void>;
  addConflict(type: string, entityId: string, clientVersion: number | null, serverVersion: number | null, message: string, payload: any): Promise<void>;
  getConflicts(): Promise<Array<{id:number; type:string; entity_id:string; client_version:number|null; server_version:number|null; message:string; payload:any}>>;
  resolveConflict(conflictId: number, action: 'accept_server'|'force_client'): Promise<void>;

  // Metrics and trend
  incrementMetric(name: 'attempts'|'successes'|'conflicts'|'errors'|'auth_errors', delta?: number): Promise<void>;
  setLastOutboxRun(tsIso?: string): Promise<void>;
  getSyncMetrics(): Promise<{ attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number; last_outbox_run:string|null }>;
  appendMetricsRun(entry: { ts:string; batch_size:number; status:'ok'|'conflict'|'auth'|'error'; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }): Promise<void>;
  getMetricsTrend(limit?: number): Promise<Array<{ ts:string; batch_size:number; status:string; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }>>;

  // Diagnostics
  getSamplesCount(): Promise<number>;
  getDbPath(): string;

  // Reconciliation
  reconcileSample(sampleId: string): Promise<{ createdFrames: number }>;

  close(): Promise<void>;
}
