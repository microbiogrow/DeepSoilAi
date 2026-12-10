import { DatabaseServiceInterface } from './database-interface';

/**
 * MockDatabaseService
 * 
 * This is a temporary mock implementation of the DatabaseService
 * for the packaged version where sqlite3 native modules are not included.
 */
export default class MockDatabaseService implements DatabaseServiceInterface {
  private samples: Array<any> = [];
  private slides: Array<any> = [];
  private frames: Array<any> = [];
  private media: Array<any> = [];
  private microscopeSettings: Map<string, any> = new Map();
  private slideDefaults: Map<string, any> = new Map();
  private outbox: Array<{id:number; op:string; type:string; entity_id:string; payload:any; version:number|null; updated_at:string; status:'pending'|'sent'|'error'|'conflict'; retries:number; last_error:string|null; created_at:string}> = [];
  private metrics = { attempts: 0, successes: 0, conflicts: 0, errors: 0, auth_errors: 0, last_outbox_run: null as string|null };
  private trend: Array<{ ts:string; batch_size:number; status:string; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }> = [];

  constructor() {
    console.warn('⚠️ Using mock database service (in-memory).');
  }

  // Sample methods
  async initDatabase() {
    return true;
  }

  async createSample(sample: any): Promise<any> {
    const id = `sample-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const now = new Date().toISOString();
    const created = {
      id,
      // Mirror real DB defaults for new schema fields
      organization_id: sample.organization_id ?? null,
      farm_id: sample.farm_id ?? null,
      project_id: sample.project_id ?? null,
      field_id: sample.field_id ?? null,
      plot_id: sample.plot_id ?? null,
      site_id: sample.site_id ?? null,
      device_id: sample.device_id ?? null,
      status: sample.status ?? 'collected',
      lab_status: sample.lab_status ?? null,
      processing_lab_id: sample.processing_lab_id ?? null,
      lab_received_at: sample.lab_received_at ?? null,
      desktop_session_id: sample.desktop_session_id ?? null,
      version: typeof sample.version === 'number' ? sample.version : 1,
      sync_status: sample.sync_status ?? 'local_only',
      last_synced_at: sample.last_synced_at ?? null,
      created_at: now,
      updated_at: now,
      ...sample
    };
    this.samples.push(created);
    return created;
  }

  async getSample(id: string): Promise<any> {
    return this.samples.find(s => s.id === id) || null;
  }

  async updateSample(id: string, updates: any): Promise<any | null> {
    const idx = this.samples.findIndex(s => s.id === id);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    const existing = this.samples[idx];
    const newVersion = (typeof existing.version === 'number' ? existing.version : 0) + 1;
    this.samples[idx] = {
      ...existing,
      ...updates,
      version: newVersion,
      sync_status: updates.sync_status ?? 'pending',
      updated_at: now
    };
    return this.samples[idx];
  }

  async getSamples(userId: string, filters?: { organization_id?: string|null; farm_id?: string|null; project_id?: string|null }): Promise<any[]> {
    return this.samples.filter(s => {
      if (userId && s.user_id !== userId) return false;
      if (filters?.organization_id && s.organization_id !== filters.organization_id) return false;
      if (filters?.farm_id && s.farm_id !== filters.farm_id) return false;
      if (filters?.project_id && s.project_id !== filters.project_id) return false;
      return true;
    });
  }

  async deleteSample(id: string): Promise<boolean> {
    const before = this.samples.length;
    this.samples = this.samples.filter(s => s.id !== id);
    this.slides = this.slides.filter(sl => sl.sample_id !== id);
    this.frames = this.frames.filter(f => f.sample_id !== id && f.slide_id !== id);
    this.media = this.media.filter(m => m.sampleId !== id && m.slideId !== id);
    return this.samples.length < before;
  }

  async createSlide(slide: any): Promise<any> {
    const id = `slide-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const now = new Date().toISOString();
    const version = typeof slide.version === 'number' ? slide.version : 1;
    const created = { id, created_at: now, updated_at: now, ...slide, version };
    this.slides.push(created);
    return created;
  }

  async getSlides(sampleId: string): Promise<any[]> {
    return this.slides.filter(sl => sl.sample_id === sampleId);
  }

  async getSlide(id: string): Promise<any | null> {
    return this.slides.find(sl => sl.id === id) || null;
  }

  async updateSlide(id: string, updates: any): Promise<any | null> {
    const idx = this.slides.findIndex(sl => sl.id === id);
    if (idx === -1) return null;
    const now = new Date().toISOString();
    const existing = this.slides[idx];
    const version = typeof updates.version === 'number'
      ? updates.version
      : ((typeof existing.version === 'number' ? existing.version : 0) + 1);
    this.slides[idx] = { ...existing, ...updates, version, updated_at: now };
    return this.slides[idx];
  }

  async deleteSlide(id: string): Promise<boolean> {
    const before = this.slides.length;
    this.slides = this.slides.filter(sl => sl.id !== id);
    this.frames = this.frames.filter(f => f.slide_id !== id);
    return this.slides.length < before;
  }

  async createFrame(frame: any): Promise<any> {
    const id = `frame-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const now = new Date().toISOString();
    const created = { id, created_at: now, updated_at: now, ...frame };
    this.frames.push(created);
    return created;
  }

  async getFrames(slideId: string): Promise<any[]> {
    return this.frames.filter(f => f.slide_id === slideId);
  }

  async generateFileName(params: any): Promise<string> {
    return `mock-filename-${Date.now()}`;
  }

  async createMediaFile(mediaFile: any): Promise<any> {
    const id = `media-${Date.now()}-${Math.floor(Math.random()*1000)}`;
    const now = new Date().toISOString();
    const created = { id, updated_at: now, created_at: now, ...mediaFile };
    this.media.push(created);
    return created;
  }

  async getMediaForGridPosition(sampleId: string, slideId: string, gridPosition: string): Promise<any[]> {
    return this.media.filter(m => m.sampleId === sampleId && m.slideId === slideId && m.gridPosition === gridPosition);
  }

  async getMediaForSlide(sampleId: string, slideId: string): Promise<any[]> {
    return this.media.filter(m => m.sampleId === sampleId && m.slideId === slideId);
  }

  async getRecentMedia(limit: number = 10): Promise<any[]> {
    const sorted = [...this.media].sort((a, b) => {
      const ta = new Date(a.timestamp || a.updated_at || a.created_at).getTime();
      const tb = new Date(b.timestamp || b.updated_at || b.created_at).getTime();
      return tb - ta;
    });
    return sorted.slice(0, limit);
  }

  async getMediaFile(id: string): Promise<any | null> {
    return this.media.find(m => m.id === id) || null;
  }

  async deleteMediaFile(id: string): Promise<boolean> {
    const index = this.media.findIndex(m => m.id === id);
    if (index === -1) return false;
    this.media.splice(index, 1);
    return true;
  }

  async updateMediaCloudState(_id: string, _patch: any): Promise<void> {
    console.warn('Database features disabled in this build');
  }

  async enqueueMediaUpload(input: any): Promise<any> {
    console.warn('Database features disabled in this build');
    return { ...input, id: 0, status: 'pending', retry_count: 0 };
  }

  async getMediaUploadOutbox(_mediaFileId: string): Promise<any | null> {
    return null;
  }

  async listMediaUploadOutbox(_status?: string, _limit?: number): Promise<any[]> {
    return [];
  }

  async claimMediaUploadBatch(_limit: number, _maxRetries: number): Promise<any[]> {
    return [];
  }

  async markMediaUploadSynced(_id: number, _cloudMediaId: string | null): Promise<void> {}

  async markMediaUploadFailure(_id: number, _error: string, _maxRetries: number, _nextAttemptAt: string): Promise<void> {}

  async resetMediaUpload(_id: number): Promise<void> {}

  // New metadata methods (mocked)
  async createOrganismAnnotation(annotation: any): Promise<any> {
    console.warn('Database features disabled in this build');
    return { ...annotation, id: `mock-org-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  }

  async replaceOrganismAnnotations(_mediaId: string, items: any[]): Promise<any[]> {
    console.warn('Database features disabled in this build');
    return items;
  }

  async getOrganismsForMedia(mediaId: string): Promise<any[]> {
    console.warn('Database features disabled in this build');
    return [];
  }

  async getMediaIdsPendingLabelSync(_limit?: number): Promise<string[]> {
    return [];
  }

  async markAnnotationsSynced(_mediaId: string): Promise<void> {}

  async markAnnotationSyncError(_mediaId: string, _error: string): Promise<void> {}

  async resetAnnotationSync(_mediaId: string): Promise<void> {}

  async upsertMicroscopeSettings(settings: any): Promise<any> {
    const now = new Date().toISOString();
    const next = { id: settings.id || `mock-mic-${Date.now()}`, ...settings, created_at: now, updated_at: now };
    this.microscopeSettings.set(settings.media_id, next);
    return next;
  }

  async getMicroscopeSettingsForMedia(mediaId: string): Promise<any | null> {
    return this.microscopeSettings.get(mediaId) || null;
  }

  async upsertSlideDefaults(slideId: string, settings: any): Promise<any> {
    const now = new Date().toISOString();
    const next = {
      id: `mock-sdef-${Date.now()}`,
      slide_id: slideId,
      ...settings,
      created_at: now,
      updated_at: now,
    };
    this.slideDefaults.set(slideId, next);
    return next;
  }

  async getSlideDefaults(slideId: string): Promise<any | null> {
    return this.slideDefaults.get(slideId) || null;
  }

  // Sync read-side (mock)
    async saveSyncDelta(delta: { cursor: string | null; created: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; updated: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; tombstones: Array<{ id: string; type: string; deletedAt: string }>; }): Promise<{ created: number; updated: number; deleted: number; cursor: string | null; }> {
    // No-op mock: return counts
    return { created: delta.created.length, updated: delta.updated.length, deleted: delta.tombstones.length, cursor: delta.cursor || null };
  }

  async getSyncStats(): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }>{
    return { created: 0, updated: 0, deleted: 0, cursor: null };
  }

  // Alignment (mock)
  async getAlignmentStatus(userId: string): Promise<Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: 'aligned'|'missing_slides'|'missing_frames'|'missing_media' }>>{
    const samples = await this.getSamples(userId);
    return samples.map(s => {
      const slides = this.slides.filter(sl => sl.sample_id === s.id);
      const frames = this.frames.filter(f => f.sample_id === s.id);
      const media = this.media.filter(m => m.sampleId === s.id);
      let status: 'aligned'|'missing_slides'|'missing_frames'|'missing_media' = 'aligned';
      if (slides.length === 0) status = 'missing_slides';
      else if (frames.length === 0) status = 'missing_frames';
      else if (media.length === 0) status = 'missing_media';
      return { sampleId: s.id, name: s.name, slidesCount: slides.length, framesCount: frames.length, mediaCount: media.length, status };
    });
  }

  async getAlignmentDetails(sampleId: string): Promise<{ sampleId: string; slides: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions: string[] }>; }>{
    const slides = this.slides.filter(sl => sl.sample_id === sampleId);
    const details = slides.map(sl => {
      const frames = this.frames.filter(f => f.slide_id === sl.id);
      const media = this.media.filter(m => m.slideId === sl.id);
      return { slideId: sl.id, name: sl.name || sl.description || 'Slide', gridPositions: 0, frames: frames.length, media: media.length, orphanMedia: 0, missingGridPositions: [] };
    });
    return { sampleId, slides: details };
  }

  // Outbox write-side (mock)
  async enqueueOutbox(op: 'created'|'updated'|'deleted', type: string, entityId: string, payload: any, version?: number, updatedAt?: string): Promise<number> {
    const id = (this.outbox.length ? this.outbox[this.outbox.length - 1].id + 1 : 1);
    const now = new Date().toISOString();
    this.outbox.push({ id, op, type, entity_id: entityId, payload, version: version ?? null, updated_at: updatedAt || now, status: 'pending', retries: 0, last_error: null, created_at: now });
    return id;
  }

  async getPendingOutbox(limit = 50): Promise<Array<{id:number; op:string; type:string; entity_id:string; payload:any; version:number|null; updated_at:string}>> {
    return this.outbox.filter(o => o.status === 'pending').slice(0, limit);
  }

  async markOutboxResult(ids: number[], status: 'sent'|'error'|'conflict', lastError?: string): Promise<void> {
    this.outbox = this.outbox.map(o => ids.includes(o.id) ? { ...o, status, last_error: lastError ?? null } : o);
  }

  async getOutbox(status?: 'pending'|'sent'|'error'|'conflict', limit = 200): Promise<Array<{id:number; op:string; type:string; entity_id:string; status:string; retries:number; last_error:string|null; created_at:string; updated_at:string}>> {
    const rows = status ? this.outbox.filter(o => o.status === status) : this.outbox;
    return rows.slice(0, limit);
  }

  async retryOutboxItem(id: number): Promise<void> {
    this.outbox = this.outbox.map(o => o.id === id ? { ...o, status: 'pending', retries: o.retries + 1, last_error: null } : o);
  }

  async cancelOutboxItem(id: number): Promise<void> {
    this.outbox = this.outbox.filter(o => o.id !== id);
  }

  async addConflict(_type: string, _entityId: string, _clientVersion: number | null, _serverVersion: number | null, _message: string, _payload: any): Promise<void> {
    // No-op in mock for now
  }

  async getConflicts(): Promise<Array<{id:number; type:string; entity_id:string; client_version:number|null; server_version:number|null; message:string; payload:any}>> {
    return [];
  }

  async resolveConflict(_conflictId: number, _action: 'accept_server'|'force_client'): Promise<void> {
    // No-op
  }

  // Metrics and trend (mock)
  async incrementMetric(name: 'attempts'|'successes'|'conflicts'|'errors'|'auth_errors', delta = 1): Promise<void> {
    this.metrics[name] += delta;
  }

  async setLastOutboxRun(tsIso?: string): Promise<void> {
    this.metrics.last_outbox_run = tsIso || new Date().toISOString();
  }

  async getSyncMetrics(): Promise<{ attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number; last_outbox_run:string|null }>{
    return { ...this.metrics };
  }

  async appendMetricsRun(entry: { ts:string; batch_size:number; status:'ok'|'conflict'|'auth'|'error'; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }): Promise<void> {
    this.trend.push(entry);
  }

  async getMetricsTrend(limit = 30): Promise<Array<{ ts:string; batch_size:number; status:string; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }>> {
    return this.trend.slice(-limit);
  }

  // Diagnostics (mock)
  async getSamplesCount(): Promise<number> {
    return this.samples.length;
  }

  getDbPath(): string {
    return 'mock-db';
  }

  // Reconciliation (mock)
  async reconcileSample(_sampleId: string): Promise<{ createdFrames: number }>{
    return { createdFrames: 0 };
  }

  async close(): Promise<void> {
    // No-op
  }
}
