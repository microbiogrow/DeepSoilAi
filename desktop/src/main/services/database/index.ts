// DatabaseService — facade that composes all repositories.
// Preserves the exact same public API as the old monolithic database.ts.
// Switched from sqlite3 (async callbacks) to better-sqlite3 (synchronous)
// which has prebuilt binaries for Node 18/20/22 + Electron 26.

import { app } from 'electron';
import * as path from 'path';
import Database from 'better-sqlite3';

import { connect, disconnect } from './connection';
import { SamplesRepository } from './samples.repository';
import { SlidesRepository } from './slides.repository';
import { FramesRepository } from './frames.repository';
import { MediaRepository } from './media.repository';
import { MediaUploadRepository } from './media-upload.repository';
import { AnalysisRepository } from './analysis.repository';
import { AnnotationsRepository } from './annotations.repository';
import type { AnnotationWriteInput } from './annotations.repository';
import { MicroscopeSettingsRepository } from './microscope-settings.repo';
import { SlideDefaultsRepository } from './slide-defaults.repo';
import { EquipmentRepository } from './equipment.repository';
import { OutboxRepository } from './sync/outbox.repository';
import { EventsRepository } from './sync/events.repository';
import { ConflictsRepository } from './sync/conflicts.repository';
import { MetricsRepository } from './sync/metrics.repository';
import { AlignmentRepository } from './alignment.repository';
import { generateFileName } from './utils';

import type { Sample, Slide, Frame, MediaFile, Analysis, OrganismAnnotation, MicroscopeSettings, SlideDefaults, MediaUploadOutboxEntry } from './types';

export class DatabaseService {
  private db!: Database.Database;
  private dbPath: string;

  private samplesRepo!: SamplesRepository;
  private slidesRepo!: SlidesRepository;
  private framesRepo!: FramesRepository;
  private mediaRepo!: MediaRepository;
  private mediaUploadRepo!: MediaUploadRepository;
  private analysisRepo!: AnalysisRepository;
  private annotationsRepo!: AnnotationsRepository;
  private microscopeSettingsRepo!: MicroscopeSettingsRepository;
  private slideDefaultsRepo!: SlideDefaultsRepository;
  private equipmentRepo!: EquipmentRepository;
  private outboxRepo!: OutboxRepository;
  private eventsRepo!: EventsRepository;
  private conflictsRepo!: ConflictsRepository;
  private metricsRepo!: MetricsRepository;
  private alignmentRepo!: AlignmentRepository;

  constructor(dbPathOverride?: string) {
    this.dbPath = dbPathOverride || path.join(app.getPath('userData'), 'deepsoilai.db');
    this.initRepos();
  }

  private initRepos(): void {
    this.db = connect(this.dbPath);

    this.samplesRepo = new SamplesRepository(this.db);
    this.slidesRepo = new SlidesRepository(this.db);
    this.framesRepo = new FramesRepository(this.db);
    this.mediaRepo = new MediaRepository(this.db);
    this.mediaUploadRepo = new MediaUploadRepository(this.db);
    this.analysisRepo = new AnalysisRepository(this.db);
    this.annotationsRepo = new AnnotationsRepository(this.db);
    this.microscopeSettingsRepo = new MicroscopeSettingsRepository(this.db);
    this.slideDefaultsRepo = new SlideDefaultsRepository(this.db);
    this.equipmentRepo = new EquipmentRepository(this.db);
    this.outboxRepo = new OutboxRepository(this.db);
    try {
      const requeued = this.outboxRepo.requeueEqualVersionErrors();
      if (requeued > 0) console.log(`[outbox] Requeued ${requeued} equal-version error row(s)`);
    } catch (err) {
      console.warn('[outbox] Failed to requeue legacy errors:', (err as Error).message);
    }
    this.eventsRepo = new EventsRepository(this.db, this.samplesRepo, this.slidesRepo);
    this.conflictsRepo = new ConflictsRepository(this.db);
    this.metricsRepo = new MetricsRepository(this.db);
    this.alignmentRepo = new AlignmentRepository(this.db, this.samplesRepo, this.slidesRepo, this.framesRepo, this.mediaRepo);
  }

  // ─── Samples ────────────────────────────────────────

  createSample(data: Omit<Sample, 'created_at' | 'updated_at'>): Promise<Sample> {
    const created = this.samplesRepo.create(data);
    try {
      const eq = this.equipmentRepo.getCurrent();
      this.equipmentRepo.setEntityEquipment('sample', created.id, eq);
    } catch { /* non-fatal */ }
    return Promise.resolve(created);
  }

  async updateSample(id: string, updates: any): Promise<Sample | null> {
    const result = this.samplesRepo.update(id, updates);
    return Promise.resolve(result || null);
  }

  async getSample(id: string): Promise<Sample | null> {
    return Promise.resolve(this.samplesRepo.getById(id) || null);
  }

  async getSamples(userId: string, filters?: { organization_id?: string | null; farm_id?: string | null; project_id?: string | null }): Promise<Sample[]> {
    return Promise.resolve(this.samplesRepo.getAll(userId, filters));
  }

  async deleteSample(id: string): Promise<boolean> {
    return Promise.resolve(this.samplesRepo.remove(id));
  }

  // ─── Slides ─────────────────────────────────────────

  async createSlide(data: Omit<Slide, 'created_at' | 'updated_at' | 'id'>): Promise<Slide> {
    const created = this.slidesRepo.create(data);
    try {
      const eq = this.equipmentRepo.getCurrent();
      this.equipmentRepo.setEntityEquipment('slide', created.id, eq);
    } catch { /* non-fatal */ }
    return Promise.resolve(created);
  }

  async getSlides(sampleId: string): Promise<Slide[]> {
    return Promise.resolve(this.slidesRepo.getBySampleId(sampleId));
  }

  async getSlide(id: string): Promise<Slide | null> {
    return Promise.resolve(this.slidesRepo.getById(id) || null);
  }

  async updateSlide(id: string, updates: Partial<Slide>): Promise<Slide | null> {
    return Promise.resolve(this.slidesRepo.update(id, updates) || null);
  }

  async deleteSlide(id: string): Promise<boolean> {
    return Promise.resolve(this.slidesRepo.remove(id));
  }

  // ─── Frames ─────────────────────────────────────────

  async createFrame(data: Omit<Frame, 'created_at' | 'updated_at'>): Promise<Frame> {
    let metadataStr = data.metadata ?? null;
    try {
      const eq = this.equipmentRepo.getCurrent();
      let metaObj: any = {};
      if (data.metadata) { try { metaObj = JSON.parse(data.metadata); } catch { metaObj = {}; } }
      metaObj.equipment = eq;
      metadataStr = JSON.stringify(metaObj);
    } catch { /* keep original */ }
    const created = this.framesRepo.create({ ...data, metadata: metadataStr || undefined });
    try {
      const eq = this.equipmentRepo.getCurrent();
      if (eq) this.equipmentRepo.setEntityEquipment('frame', created.id, eq);
    } catch { /* non-fatal */ }
    return Promise.resolve(created);
  }

  async getFrames(slideId: string): Promise<Frame[]> {
    return Promise.resolve(this.framesRepo.getBySlideId(slideId));
  }

  async getFrame(id: string): Promise<Frame | null> {
    return Promise.resolve(this.framesRepo.getById(id) || null);
  }

  // ─── Media ──────────────────────────────────────────

  async createMediaFile(data: Omit<MediaFile, 'created_at' | 'updated_at'>): Promise<MediaFile> {
    let metadataMerged: any = data.metadata ? { ...(data.metadata as any) } : {};
    try {
      const eq = this.equipmentRepo.getCurrent();
      metadataMerged = { ...metadataMerged, equipment: eq };
    } catch { /* ignore */ }
    const created = this.mediaRepo.create({ ...data, metadata: metadataMerged ? metadataMerged : undefined });
    try {
      const eq = this.equipmentRepo.getCurrent();
      if (eq) this.equipmentRepo.setEntityEquipment('media', created.id, eq);
    } catch { /* non-fatal */ }
    return Promise.resolve(created);
  }

  async getMediaFile(id: string): Promise<MediaFile | null> {
    return Promise.resolve(this.mediaRepo.getById(id) || null);
  }

  async getMediaForGridPosition(sampleId: string, slideId: string, gridPosition: string): Promise<MediaFile[]> {
    return Promise.resolve(this.mediaRepo.getByGridPosition(sampleId, slideId, gridPosition));
  }

  async getMediaForSlide(sampleId: string, slideId: string): Promise<MediaFile[]> {
    return Promise.resolve(this.mediaRepo.getBySlide(sampleId, slideId));
  }

  async getRecentMedia(limit = 10): Promise<MediaFile[]> {
    return Promise.resolve(this.mediaRepo.getRecent(limit));
  }

  async deleteMediaFile(id: string): Promise<boolean> {
    return Promise.resolve(this.mediaRepo.deleteById(id));
  }

  async deleteMediaByFilePath(filePath: string): Promise<number> {
    return Promise.resolve(this.mediaRepo.deleteByFilePath(filePath));
  }

  async updateMediaCloudState(
    id: string,
    patch: {
      cloud_bucket?: string | null;
      cloud_path?: string | null;
      cloud_media_id?: string | null;
      upload_status?: string | null;
      upload_error?: string | null;
      uploaded_at?: string | null;
    },
  ): Promise<void> {
    this.mediaRepo.updateCloudState(id, patch);
  }

  // ─── Media upload outbox ────────────────────────────

  async enqueueMediaUpload(input: {
    media_file_id: string;
    local_file_path: string;
    filename: string;
    file_size: number;
    bucket: string;
    cloud_path: string;
    sample_id?: string | null;
    slide_id?: string | null;
    grid_position?: string | null;
    depth_level?: number | null;
    media_number?: number | null;
    metadata_json?: string | null;
    checksum?: string | null;
  }): Promise<MediaUploadOutboxEntry> {
    return Promise.resolve(this.mediaUploadRepo.enqueue(input));
  }

  async getMediaUploadOutbox(mediaFileId: string): Promise<MediaUploadOutboxEntry | null> {
    return Promise.resolve(this.mediaUploadRepo.getByMediaFileId(mediaFileId) || null);
  }

  async listMediaUploadOutbox(status?: string, limit = 200): Promise<MediaUploadOutboxEntry[]> {
    return Promise.resolve(this.mediaUploadRepo.list(status, limit));
  }

  async claimMediaUploadBatch(limit: number, maxRetries: number): Promise<MediaUploadOutboxEntry[]> {
    return Promise.resolve(this.mediaUploadRepo.claimBatch(limit, maxRetries));
  }

  async markMediaUploadSynced(id: number, cloudMediaId: string | null): Promise<void> {
    this.mediaUploadRepo.markSynced(id, cloudMediaId);
  }

  async markMediaUploadFailure(
    id: number,
    error: string,
    maxRetries: number,
    nextAttemptAt: string,
  ): Promise<void> {
    this.mediaUploadRepo.markFailure(id, error, maxRetries, nextAttemptAt);
  }

  async resetMediaUpload(id: number): Promise<void> {
    this.mediaUploadRepo.reset(id);
  }

  // ─── Analysis ───────────────────────────────────────

  async createAnalysis(data: Analysis): Promise<Analysis> {
    return Promise.resolve(this.analysisRepo.create(data));
  }

  async getAnalysis(frameId: string): Promise<Analysis[]> {
    return Promise.resolve(this.analysisRepo.getByFrameId(frameId));
  }

  // ─── Organism Annotations ───────────────────────────

  async createOrganismAnnotation(data: {
    id?: string; media_id: string; taxon_id: string; name: string;
    confidence?: number; tags?: string[];
  }): Promise<OrganismAnnotation> {
    return Promise.resolve(this.annotationsRepo.upsert(data));
  }

  async replaceOrganismAnnotations(mediaId: string, items: AnnotationWriteInput[]): Promise<OrganismAnnotation[]> {
    return Promise.resolve(this.annotationsRepo.replaceForMedia(mediaId, items));
  }

  async getOrganismsForMedia(mediaId: string): Promise<OrganismAnnotation[]> {
    return Promise.resolve(this.annotationsRepo.getByMediaId(mediaId));
  }

  async getMediaIdsPendingLabelSync(limit = 25): Promise<string[]> {
    return Promise.resolve(this.annotationsRepo.getMediaIdsPendingCloudSync(limit));
  }

  async markAnnotationsSynced(mediaId: string): Promise<void> {
    this.annotationsRepo.markSyncedForMedia(mediaId);
  }

  async markAnnotationSyncError(mediaId: string, error: string): Promise<void> {
    this.annotationsRepo.markSyncErrorForMedia(mediaId, error);
  }

  async resetAnnotationSync(mediaId: string): Promise<void> {
    this.annotationsRepo.resetSyncForMedia(mediaId);
  }

  // ─── Microscope Settings ────────────────────────────

  async upsertMicroscopeSettings(settings: {
    id?: string; media_id: string; objective?: string; tube_mag?: number;
    total_mag?: number; exposure_ms?: number; gain?: number;
    white_balance?: string; illumination?: string; notes?: string;
  }): Promise<MicroscopeSettings> {
    return Promise.resolve(this.microscopeSettingsRepo.upsert(settings));
  }

  async getMicroscopeSettingsForMedia(mediaId: string): Promise<MicroscopeSettings | null> {
    return Promise.resolve(this.microscopeSettingsRepo.getByMediaId(mediaId) || null);
  }

  // ─── Slide Defaults ─────────────────────────────────

  async upsertSlideDefaults(slideId: string, settings: {
    objective?: string; total_mag?: number; camera_resolution?: string; notes?: string;
    eyepiece_factor?: string; camera_model?: string; microscope_model?: string;
  }): Promise<SlideDefaults> {
    return Promise.resolve(this.slideDefaultsRepo.upsert(slideId, settings));
  }

  async getSlideDefaults(slideId: string): Promise<SlideDefaults | null> {
    return Promise.resolve(this.slideDefaultsRepo.getBySlideId(slideId) || null);
  }

  // ─── Equipment ──────────────────────────────────────

  async getCurrentEquipment(): Promise<Record<string, any>> {
    return Promise.resolve(this.equipmentRepo.getCurrent());
  }

  async setCurrentEquipment(equipment: Record<string, any>): Promise<{ ok: true }> {
    return Promise.resolve(this.equipmentRepo.setCurrent(equipment));
  }

  async setEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string,
                           equipment: { microscope?: string; camera?: string; computer?: string }): Promise<void> {
    this.equipmentRepo.setEntityEquipment(entityType, entityId, equipment);
  }

  async getEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string): Promise<Record<string, any> | null> {
    return Promise.resolve(this.equipmentRepo.getEntityEquipment(entityType, entityId) || null);
  }

  // ─── Sync ───────────────────────────────────────────

  async saveSyncDelta(delta: any): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }> {
    return Promise.resolve(this.eventsRepo.saveSyncDelta(delta));
  }

  async getSyncStats(): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }> {
    return Promise.resolve(this.eventsRepo.getStats());
  }

  async enqueueOutbox(op: string, type: string, entityId: string, payload: any, version?: number, updatedAt?: string): Promise<number> {
    return Promise.resolve(this.outboxRepo.enqueue(op, type, entityId, payload, version, updatedAt));
  }

  async getPendingOutbox(limit = 50): Promise<Array<{ id: number; op: string; type: string; entity_id: string; payload: any; version: number | null; updated_at: string }>> {
    return Promise.resolve(this.outboxRepo.getPending(limit));
  }

  async markOutboxResult(ids: number[], status: string, lastError?: string): Promise<void> {
    this.outboxRepo.markResult(ids, status, lastError);
  }

  async getOutbox(status?: string, limit = 200): Promise<Array<{ id: number; op: string; type: string; entity_id: string; status: string; retries: number; last_error: string | null; created_at: string; updated_at: string }>> {
    return Promise.resolve(this.outboxRepo.list(status, limit));
  }

  async retryOutboxItem(id: number): Promise<void> {
    this.outboxRepo.retry(id);
  }

  async cancelOutboxItem(id: number): Promise<void> {
    this.outboxRepo.cancel(id);
  }

  async addConflict(type: string, entityId: string, clientVersion: number | null, serverVersion: number | null, message: string, payload: any): Promise<void> {
    this.conflictsRepo.add(type, entityId, clientVersion, serverVersion, message, payload);
  }

  async getConflicts(): Promise<Array<{ id: number; type: string; entity_id: string; client_version: number | null; server_version: number | null; message: string; payload: any }>> {
    return Promise.resolve(this.conflictsRepo.list());
  }

  async resolveConflict(conflictId: number, action: string): Promise<void> {
    this.conflictsRepo.resolve(conflictId, action as any, (conflict: any) => {
      const payload = conflict.payload ? JSON.parse(conflict.payload) : null;
      this.outboxRepo.enqueue('updated', conflict.type, conflict.entity_id, payload,
        (conflict.client_version ?? 0) + 1, new Date().toISOString());
    });
  }

  // ─── Metrics ────────────────────────────────────────

  async incrementMetric(name: string, delta = 1): Promise<void> {
    this.metricsRepo.increment(name, delta);
  }

  async setLastOutboxRun(tsIso?: string): Promise<void> {
    this.metricsRepo.setLastOutboxRun(tsIso);
  }

  async getSyncMetrics(): Promise<{ attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number; last_outbox_run: string | null }> {
    return Promise.resolve(this.metricsRepo.getSyncMetrics());
  }

  async appendMetricsRun(entry: any): Promise<void> {
    this.metricsRepo.appendTrend(entry);
  }

  async getMetricsTrend(limit = 30): Promise<Array<{ ts: string; batch_size: number; status: string; attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number }>> {
    return Promise.resolve(this.metricsRepo.getTrend(limit));
  }

  // ─── Alignment ──────────────────────────────────────

  async getAlignmentStatus(userId: string): Promise<Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: string }>> {
    return Promise.resolve(this.alignmentRepo.getAlignmentStatus(userId));
  }

  async getAlignmentDetails(sampleId: string): Promise<any> {
    return Promise.resolve(this.alignmentRepo.getAlignmentDetails(sampleId));
  }

  async reconcileSample(sampleId: string): Promise<{ createdFrames: number }> {
    const result = this.alignmentRepo.reconcileSample(sampleId);
    return Promise.resolve(result);
  }

  // ─── Utility ────────────────────────────────────────

  async getSamplesCount(): Promise<number> {
    return Promise.resolve(this.samplesRepo.count());
  }

  getDbPath(): string {
    return this.dbPath;
  }

  async generateFileName(params: any): Promise<string> {
    return generateFileName(params);
  }

  async close(): Promise<void> {
    disconnect(this.db);
  }
}

export * from './types';
export default DatabaseService;
