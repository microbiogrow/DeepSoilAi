import { app } from 'electron';
import * as path from 'path';
import { DatabaseServiceInterface } from './database-interface';

export type TenantContext = {
  organization_id?: string | null;
  farm_id?: string | null;
  project_id?: string | null;
};

type DbFactory = (dbPath: string) => DatabaseServiceInterface;
type MockFactory = () => DatabaseServiceInterface;

interface TenantDatabaseManagerOptions {
  dbFactory: DbFactory | null;
  mockFactory: MockFactory | null;
  mode: 'real' | 'mock';
}

/**
 * TenantDatabaseManager
 *
 * Wraps a DatabaseServiceInterface implementation and routes all
 * database operations to a per-tenant SQLite file based on the
 * active TenantContext (organization + farm + project).
 */
/**
 * Sanitise a tenant identifier before it is used as a path segment.
 * Tenant ids come from the renderer, so `../` must never escape userData.
 */
function safeTenantSegment(value: string | null | undefined, fallback: string): string {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+$/, '_');
  return cleaned || fallback;
}

export class TenantDatabaseManager implements DatabaseServiceInterface {
  private readonly dbFactory: DbFactory | null;
  private readonly mockFactory: MockFactory | null;
  private readonly mode: 'real' | 'mock';
  private readonly services: Map<string, DatabaseServiceInterface> = new Map();
  private activeTenant: TenantContext | null = null;

  constructor(opts: TenantDatabaseManagerOptions) {
    this.dbFactory = opts.dbFactory;
    this.mockFactory = opts.mockFactory;
    this.mode = opts.mode;
  }

  // Tenant context control
  setActiveTenant(ctx: TenantContext | null): void {
    this.activeTenant = ctx || null;
  }

  getActiveTenant(): TenantContext | null {
    return this.activeTenant;
  }

  getMode(): 'real' | 'mock' {
    return this.mode;
  }

  getActiveServiceInfo(): { key: string; service: DatabaseServiceInterface } {
    const service = this.getOrCreateService();
    const key = this.getTenantKey();
    return { key, service };
  }

  getAllServices(): Array<{ key: string; service: DatabaseServiceInterface }> {
    if (this.services.size === 0) {
      try {
        return [this.getActiveServiceInfo()];
      } catch {
        return [];
      }
    }
    return Array.from(this.services.entries()).map(([key, service]) => ({ key, service }));
  }

  getServiceForTenant(organizationId?: string | null, farmId?: string | null): { key: string; service: DatabaseServiceInterface } {
    const key = this.getTenantKeyFor(organizationId, farmId);
    const existing = this.services.get(key);
    if (existing) return { key, service: existing };

    let service: DatabaseServiceInterface;
    if (this.mode === 'real' && this.dbFactory) {
      const org = safeTenantSegment(organizationId, 'default-org');
      const farm = safeTenantSegment(farmId, 'default-farm');
      const dbPath = key === 'default'
        ? path.join(app.getPath('userData'), 'deepsoilai.db')
        : path.join(app.getPath('userData'), 'tenants', org, farm, 'deepsoilai.db');
      service = this.dbFactory(dbPath);
    } else if (this.mockFactory) {
      service = this.mockFactory();
    } else {
      throw new Error('No database factory available for TenantDatabaseManager');
    }

    if (typeof (service as any).initDatabase === 'function') {
      try { (service as any).initDatabase(); } catch { /* ignore */ }
    }

    this.services.set(key, service);
    return { key, service };
  }

  private getTenantKey(): string {
    const t = this.activeTenant;
    const org = t?.organization_id || 'default-org';
    const farm = t?.farm_id || 'default-farm';
    // Use a single default DB when we truly have no tenant info
    if (!t?.organization_id && !t?.farm_id) {
      return 'default';
    }
    return `org=${org}|farm=${farm}`;
  }

  private getTenantKeyFor(organizationId?: string | null, farmId?: string | null): string {
    if (!organizationId && !farmId) {
      return 'default';
    }
    const org = organizationId || 'default-org';
    const farm = farmId || 'default-farm';
    return `org=${org}|farm=${farm}`;
  }

  private getOrCreateService(): DatabaseServiceInterface {
    const key = this.getTenantKey();
    const existing = this.services.get(key);
    if (existing) return existing;

    let service: DatabaseServiceInterface;

    if (this.mode === 'real' && this.dbFactory) {
      let dbPath: string;
      if (key === 'default') {
        dbPath = path.join(app.getPath('userData'), 'deepsoilai.db');
      } else {
        const t = this.activeTenant || {};
        const org = safeTenantSegment(t.organization_id, 'default-org');
        const farm = safeTenantSegment(t.farm_id, 'default-farm');
        dbPath = path.join(app.getPath('userData'), 'tenants', org, farm, 'deepsoilai.db');
      }
      service = this.dbFactory(dbPath);
    } else if (this.mockFactory) {
      service = this.mockFactory();
    } else {
      throw new Error('No database factory available for TenantDatabaseManager');
    }

    // If the implementation exposes initDatabase, call it defensively
    if (typeof (service as any).initDatabase === 'function') {
      try { (service as any).initDatabase(); } catch { /* ignore */ }
    }

    this.services.set(key, service);
    return service;
  }

  // DatabaseServiceInterface implementation – delegate methods

  async initDatabase(): Promise<boolean> {
    const svc = this.getOrCreateService();
    if (typeof (svc as any).initDatabase === 'function') {
      return (svc as any).initDatabase();
    }
    return true;
  }

  async createSample(sample: any): Promise<any> {
    const svc = this.getOrCreateService();
    const tenant = this.activeTenant;
    const enriched = {
      ...sample,
      organization_id: tenant?.organization_id ?? sample.organization_id ?? null,
      farm_id: tenant?.farm_id ?? sample.farm_id ?? null,
      project_id: tenant?.project_id ?? sample.project_id ?? null,
    };
    return svc.createSample(enriched);
  }

  async getSample(id: string): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.getSample(id);
  }

  async updateSample(id: string, updates: any): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.updateSample(id, updates);
  }

  async getSamples(userId: string, _filters?: { organization_id?: string | null; farm_id?: string | null; project_id?: string | null }): Promise<any[]> {
    const svc = this.getOrCreateService();
    const tenant = this.activeTenant;
    return (svc as any).getSamples(userId, tenant || undefined);
  }

  async deleteSample(id: string): Promise<boolean> {
    const svc = this.getOrCreateService();
    return svc.deleteSample(id);
  }

  async createSlide(slide: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.createSlide(slide);
  }

  async getSlides(sampleId: string): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.getSlides(sampleId);
  }

  async getSlide(id: string): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.getSlide(id);
  }

  async updateSlide(id: string, updates: any): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.updateSlide(id, updates);
  }

  async deleteSlide(id: string): Promise<boolean> {
    const svc = this.getOrCreateService();
    return svc.deleteSlide(id);
  }

  async createFrame(frame: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.createFrame(frame);
  }

  async getFrames(slideId: string): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.getFrames(slideId);
  }

  async generateFileName(params: any): Promise<string> {
    const svc = this.getOrCreateService();
    return svc.generateFileName(params);
  }

  async createMediaFile(mediaFile: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.createMediaFile(mediaFile);
  }

  async getMediaForGridPosition(sampleId: string, slideId: string, gridPosition: string): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.getMediaForGridPosition(sampleId, slideId, gridPosition);
  }

  async getMediaForSlide(sampleId: string, slideId: string): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.getMediaForSlide(sampleId, slideId);
  }

  async getMediaFile(id: string): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.getMediaFile(id);
  }

  async deleteMediaFile(id: string): Promise<boolean> {
    const svc = this.getOrCreateService();
    return svc.deleteMediaFile(id);
  }

  async updateMediaCloudState(id: string, patch: any): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.updateMediaCloudState(id, patch);
  }

  async enqueueMediaUpload(input: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.enqueueMediaUpload(input);
  }

  async getMediaUploadOutbox(mediaFileId: string): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.getMediaUploadOutbox(mediaFileId);
  }

  async listMediaUploadOutbox(status?: string, limit?: number): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.listMediaUploadOutbox(status, limit);
  }

  async claimMediaUploadBatch(limit: number, maxRetries: number): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.claimMediaUploadBatch(limit, maxRetries);
  }

  async markMediaUploadSynced(id: number, cloudMediaId: string | null): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.markMediaUploadSynced(id, cloudMediaId);
  }

  async markMediaUploadFailure(id: number, error: string, maxRetries: number, nextAttemptAt: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.markMediaUploadFailure(id, error, maxRetries, nextAttemptAt);
  }

  async resetMediaUpload(id: number): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.resetMediaUpload(id);
  }

  async createOrganismAnnotation(annotation: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.createOrganismAnnotation(annotation);
  }

  async replaceOrganismAnnotations(mediaId: string, items: any[]): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.replaceOrganismAnnotations(mediaId, items);
  }

  async getOrganismsForMedia(mediaId: string): Promise<any[]> {
    const svc = this.getOrCreateService();
    return svc.getOrganismsForMedia(mediaId);
  }

  async getMediaIdsPendingLabelSync(limit?: number): Promise<string[]> {
    const svc = this.getOrCreateService();
    return svc.getMediaIdsPendingLabelSync(limit);
  }

  async markAnnotationsSynced(mediaId: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.markAnnotationsSynced(mediaId);
  }

  async markAnnotationSyncError(mediaId: string, error: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.markAnnotationSyncError(mediaId, error);
  }

  async resetAnnotationSync(mediaId: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.resetAnnotationSync(mediaId);
  }

  async upsertMicroscopeSettings(settings: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.upsertMicroscopeSettings(settings);
  }

  async getMicroscopeSettingsForMedia(mediaId: string): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.getMicroscopeSettingsForMedia(mediaId);
  }

  async upsertSlideDefaults(slideId: string, settings: any): Promise<any> {
    const svc = this.getOrCreateService();
    return svc.upsertSlideDefaults(slideId, settings);
  }

  async getSlideDefaults(slideId: string): Promise<any | null> {
    const svc = this.getOrCreateService();
    return svc.getSlideDefaults(slideId);
  }

  async saveSyncDelta(delta: { cursor: string | null; created: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; updated: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; tombstones: Array<{ id: string; type: string; deletedAt: string }>; }): Promise<{ created: number; updated: number; deleted: number; cursor: string | null; }> {
    const svc = this.getOrCreateService();
    return svc.saveSyncDelta(delta);
  }

  async getSyncStats(): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }> {
    const svc = this.getOrCreateService();
    return svc.getSyncStats();
  }

  async getAlignmentStatus(userId: string): Promise<Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: 'aligned' | 'missing_slides' | 'missing_frames' | 'missing_media' }>> {
    const svc = this.getOrCreateService();
    return svc.getAlignmentStatus(userId);
  }

  async getAlignmentDetails(sampleId: string): Promise<{ sampleId: string; slides: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions: string[] }>; }> {
    const svc = this.getOrCreateService();
    return svc.getAlignmentDetails(sampleId);
  }

  async enqueueOutbox(op: 'created' | 'updated' | 'deleted', type: string, entityId: string, payload: any, version?: number, updatedAt?: string): Promise<number> {
    const svc = this.getOrCreateService();
    return svc.enqueueOutbox(op, type, entityId, payload, version, updatedAt);
  }

  async getPendingOutbox(limit = 50): Promise<Array<{ id: number; op: string; type: string; entity_id: string; payload: any; version: number | null; updated_at: string }>> {
    const svc = this.getOrCreateService();
    return svc.getPendingOutbox(limit);
  }

  async markOutboxResult(ids: number[], status: 'sent' | 'error' | 'conflict', lastError?: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.markOutboxResult(ids, status, lastError);
  }

  async getOutbox(status?: 'pending' | 'sent' | 'error' | 'conflict', limit = 200): Promise<Array<{ id: number; op: string; type: string; entity_id: string; status: string; retries: number; last_error: string | null; created_at: string; updated_at: string }>> {
    const svc = this.getOrCreateService();
    return svc.getOutbox(status, limit);
  }

  async retryOutboxItem(id: number): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.retryOutboxItem(id);
  }

  async cancelOutboxItem(id: number): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.cancelOutboxItem(id);
  }

  async addConflict(type: string, entityId: string, clientVersion: number | null, serverVersion: number | null, message: string, payload: any): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.addConflict(type, entityId, clientVersion, serverVersion, message, payload);
  }

  async getConflicts(): Promise<Array<{ id: number; type: string; entity_id: string; client_version: number | null; server_version: number | null; message: string; payload: any }>> {
    const svc = this.getOrCreateService();
    return svc.getConflicts();
  }

  async resolveConflict(conflictId: number, action: 'accept_server' | 'force_client'): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.resolveConflict(conflictId, action);
  }

  async incrementMetric(name: 'attempts' | 'successes' | 'conflicts' | 'errors' | 'auth_errors', delta = 1): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.incrementMetric(name, delta);
  }

  async setLastOutboxRun(tsIso?: string): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.setLastOutboxRun(tsIso);
  }

  async getSyncMetrics(): Promise<{ attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number; last_outbox_run: string | null }> {
    const svc = this.getOrCreateService();
    return svc.getSyncMetrics();
  }

  async appendMetricsRun(entry: { ts: string; batch_size: number; status: 'ok' | 'conflict' | 'auth' | 'error'; attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number }): Promise<void> {
    const svc = this.getOrCreateService();
    return svc.appendMetricsRun(entry);
  }

  async getMetricsTrend(limit = 30): Promise<Array<{ ts: string; batch_size: number; status: string; attempts: number; successes: number; conflicts: number; errors: number; auth_errors: number }>> {
    const svc = this.getOrCreateService();
    return svc.getMetricsTrend(limit);
  }

  async getSamplesCount(): Promise<number> {
    const svc = this.getOrCreateService();
    return svc.getSamplesCount();
  }

  getDbPath(): string {
    const svc = this.getOrCreateService();
    if (typeof (svc as any).getDbPath === 'function') {
      return (svc as any).getDbPath();
    }
    return '';
  }

  async reconcileSample(sampleId: string): Promise<{ createdFrames: number }> {
    const svc = this.getOrCreateService();
    if (typeof (svc as any).reconcileSample === 'function') {
      return (svc as any).reconcileSample(sampleId);
    }
    return { createdFrames: 0 };
  }

  async close(): Promise<void> {
    // Close all underlying services if they expose a close() method
    const promises: Promise<void>[] = [];
    for (const svc of this.services.values()) {
      if (typeof (svc as any).close === 'function') {
        try {
          promises.push((svc as any).close());
        } catch {
          // ignore
        }
      }
    }
    if (promises.length) await Promise.all(promises);
  }
}

export default TenantDatabaseManager;
