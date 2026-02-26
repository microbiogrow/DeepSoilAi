import { app } from 'electron';
import { randomUUID } from 'crypto';
import * as path from 'path';
import * as sqlite3 from 'sqlite3';
import { promisify } from 'util';

// Simple grid validation - no complex conversions needed
export const isValidGridPosition = (position: string): boolean => {
  return /^[A-E][1-5]$/.test(position);
};

export const getAllGridPositions = (): string[] => {
  const positions: string[] = [];
  for (let row = 1; row <= 5; row++) {
    for (let col = 1; col <= 5; col++) {
      const rowLetter = String.fromCharCode(64 + row);
      positions.push(`${rowLetter}${col}`);
    }
  }
  return positions;
};

// Database types
export interface Sample {
  id: string;
  user_id: string;
  // Tenant / context identifiers (optional for now; populated as cloud alignment rolls out)
  organization_id?: string | null;
  farm_id?: string | null;
  project_id?: string | null;
  field_id?: string | null;
  plot_id?: string | null;
  site_id?: string | null;
  device_id?: string | null;
  name: string;
  description?: string;
  location?: string;
  collection_date: string;
  sample_type: 'soil' | 'compost_pile' | 'compost_tea_extract' | 'compost_tea_brew' | 'vermicast' | 'other';
  // Lifecycle & lab processing status (aligned with cloud, but optional for existing data)
  status?: 'planned' | 'in_progress' | 'collected' | 'validated' | 'synced' | 'archived';
  lab_status?: 'pending' | 'in_progress' | 'complete';
  processing_lab_id?: string | null;
  lab_received_at?: string | null;
  // Session tracking for desktop capture workflow
  desktop_session_id?: string | null;
  // Sync / versioning metadata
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
  version?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Frame {
  id: string;
  slide_id: string;
  gridPosition: string; // A1, B2, etc. - direct alphanumeric storage
  depth_level: number;
  image_number: number;
  file_path: string;
  file_type: 'image' | 'video';
  metadata?: string; // JSON string for additional data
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
  gridPosition: string; // A1, B2, etc.
  depthLevel: number;
  mediaNumber: number; // Image or video number at this position/depth
  organisms?: string[];
  created_at: string;
  updated_at: string;
}

export interface Analysis {
  id: string;
  frame_id: string;
  analysis_type: 'soil_composition' | 'microorganism_count' | 'nutrient_analysis';
  results: string; // JSON string for analysis results
  confidence_score: number;
  status: 'pending' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
}

// Internal DB row types
interface DbMicroscopeSettingsRow {
  id: string;
  media_id: string;
  objective?: string | null;
  tube_mag?: number | null;
  total_mag?: number | null;
  exposure_ms?: number | null;
  gain?: number | null;
  white_balance?: string | null;
  illumination?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

interface DbSlideDefaultsRow {
  id: string;
  slide_id: string;
  objective?: string | null;
  total_mag?: number | null;
  camera_resolution?: string | null;
  notes?: string | null;
  eyepiece_factor?: string | null;
  camera_model?: string | null;
  microscope_model?: string | null;
  created_at: string;
  updated_at: string;
}

class DatabaseService {
  private db!: sqlite3.Database;
  private dbPath: string;

  constructor(dbPathOverride?: string) {
    // Allow callers to override the DB path so we can support
    // per-tenant databases while keeping a sensible default.
    this.dbPath = dbPathOverride || path.join(app.getPath('userData'), 'deepsoilai.db');
    this.initializeDatabase();
  }

  private initializeDatabase(): void {
    this.db = new sqlite3.Database(this.dbPath, (err) => {
      if (err) {
        console.error('Error opening database:', err);
      } else {
        console.log('Database connected:', this.dbPath);
        this.createTables();
        this.migrateDatabase();
      }
    });
  }

  private createTables(): void {
    const createSamplesTable = `
      CREATE TABLE IF NOT EXISTS samples (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT,
        farm_id TEXT,
        project_id TEXT,
        field_id TEXT,
        plot_id TEXT,
        site_id TEXT,
        device_id TEXT,
        name TEXT NOT NULL,
        description TEXT,
        location TEXT,
        collection_date TEXT NOT NULL,
        sample_type TEXT NOT NULL DEFAULT 'soil',
        status TEXT,
        lab_status TEXT,
        processing_lab_id TEXT,
        lab_received_at TEXT,
        desktop_session_id TEXT,
        version INTEGER,
        sync_status TEXT,
        last_synced_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `;

    const createSlidesTable = `
      CREATE TABLE IF NOT EXISTS slides (
        id TEXT PRIMARY KEY,
        sample_id TEXT NOT NULL,
        name TEXT NOT NULL,
        slide_number INTEGER NOT NULL,
        description TEXT,
        version INTEGER,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (sample_id) REFERENCES samples (id) ON DELETE CASCADE
      )
    `;

    const createFramesTable = `
      CREATE TABLE IF NOT EXISTS frames (
        id TEXT PRIMARY KEY,
        slide_id TEXT NOT NULL,
        gridPosition TEXT NOT NULL,
        depth_level INTEGER NOT NULL,
        image_number INTEGER NOT NULL,
        file_path TEXT NOT NULL,
        file_type TEXT NOT NULL CHECK (file_type IN ('image', 'video')),
        metadata TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
      )
    `;

    const createMediaFilesTable = `
      CREATE TABLE IF NOT EXISTS media_files (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        filePath TEXT NOT NULL,
        fileType TEXT NOT NULL CHECK (fileType IN ('image', 'video')),
        fileSize INTEGER NOT NULL,
        timestamp TEXT NOT NULL,
        metadata TEXT,
        sampleId TEXT NOT NULL,
        slideId TEXT NOT NULL,
        gridPosition TEXT NOT NULL,
        depthLevel INTEGER NOT NULL,
        mediaNumber INTEGER NOT NULL,
        organisms TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (sampleId) REFERENCES samples (id) ON DELETE CASCADE,
        FOREIGN KEY (slideId) REFERENCES slides (id) ON DELETE CASCADE
      )
    `;

    const createAnalysisTable = `
      CREATE TABLE IF NOT EXISTS analysis (
        id TEXT PRIMARY KEY,
        frame_id TEXT NOT NULL,
        analysis_type TEXT NOT NULL CHECK (analysis_type IN ('soil_composition', 'microorganism_count', 'nutrient_analysis')),
        results TEXT NOT NULL,
        confidence_score REAL NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (frame_id) REFERENCES frames (id) ON DELETE CASCADE
      )
    `;

    // New tables for metadata services
    const createOrganismAnnotationsTable = `
      CREATE TABLE IF NOT EXISTS organism_annotations (
        id TEXT PRIMARY KEY,
        media_id TEXT NOT NULL,
        taxon_id TEXT NOT NULL,
        name TEXT NOT NULL,
        confidence REAL,
        tags TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (media_id) REFERENCES media_files (id) ON DELETE CASCADE
      )
    `;

    const createMicroscopeSettingsTable = `
      CREATE TABLE IF NOT EXISTS microscope_settings (
        id TEXT PRIMARY KEY,
        media_id TEXT NOT NULL UNIQUE,
        objective TEXT,
        tube_mag REAL,
        total_mag REAL,
        exposure_ms INTEGER,
        gain REAL,
        white_balance TEXT,
        illumination TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (media_id) REFERENCES media_files (id) ON DELETE CASCADE
      )
    `;

    const createSlideDefaultsTable = `
      CREATE TABLE IF NOT EXISTS slide_defaults (
        id TEXT PRIMARY KEY,
        slide_id TEXT NOT NULL UNIQUE,
        objective TEXT,
        total_mag REAL,
        camera_resolution TEXT,
        notes TEXT,
        eyepiece_factor TEXT,
        camera_model TEXT,
        microscope_model TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
      )
    `;

    // Equipment assignment table for attaching equipment to any entity
    const createEquipmentAssignmentsTable = `
      CREATE TABLE IF NOT EXISTS equipment_assignments (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL CHECK (entity_type IN ('sample','slide','frame','media')),
        entity_id TEXT NOT NULL UNIQUE,
        equipment_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `;

    // Sync tables
    const createSyncStateTable = `
      CREATE TABLE IF NOT EXISTS sync_state (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `;

    const createSyncEventsTable = `
      CREATE TABLE IF NOT EXISTS sync_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op TEXT NOT NULL CHECK (op IN ('created','updated','deleted')),
        type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        ts TEXT NOT NULL,
        payload TEXT
      )
    `;

    // Outbox for write sync
    const createSyncOutboxTable = `
      CREATE TABLE IF NOT EXISTS sync_outbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op TEXT NOT NULL CHECK (op IN ('created','updated','deleted')),
        type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        payload TEXT,
        version INTEGER,
        updated_at TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','error','conflict')),
        last_error TEXT,
        retries INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `;

    // Conflicts table for stale writes
    const createSyncConflictsTable = `
      CREATE TABLE IF NOT EXISTS sync_conflicts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        client_version INTEGER,
        server_version INTEGER,
        message TEXT,
        payload TEXT,
        created_at TEXT NOT NULL
      )
    `;

    // Create indexes for better performance
    const createIndexes = `
      CREATE INDEX IF NOT EXISTS idx_samples_user_id ON samples (user_id);
      CREATE INDEX IF NOT EXISTS idx_samples_org_farm ON samples (organization_id, farm_id);
      CREATE INDEX IF NOT EXISTS idx_slides_sample_id ON slides (sample_id);
      CREATE INDEX IF NOT EXISTS idx_frames_slide_id ON frames (slide_id);
      CREATE INDEX IF NOT EXISTS idx_frames_grid_position ON frames (gridPosition, depth_level);
      CREATE INDEX IF NOT EXISTS idx_media_files_sample_slide ON media_files (sampleId, slideId);
      CREATE INDEX IF NOT EXISTS idx_media_files_grid_position ON media_files (gridPosition, depthLevel);
      CREATE INDEX IF NOT EXISTS idx_analysis_frame_id ON analysis (frame_id);
      CREATE INDEX IF NOT EXISTS idx_analysis_type ON analysis (analysis_type);
      CREATE INDEX IF NOT EXISTS idx_org_annotations_media_id ON organism_annotations (media_id);
      CREATE INDEX IF NOT EXISTS idx_microscope_settings_media_id ON microscope_settings (media_id);
      CREATE INDEX IF NOT EXISTS idx_slide_defaults_slide_id ON slide_defaults (slide_id);
    `;

    this.db.serialize(() => {
      this.db.run(createSamplesTable);
      this.db.run(createSlidesTable);
      this.db.run(createFramesTable);
      this.db.run(createMediaFilesTable);
      this.db.run(createAnalysisTable);
      this.db.run(createOrganismAnnotationsTable);
      this.db.run(createMicroscopeSettingsTable);
      this.db.run(createSlideDefaultsTable);
      this.db.run(createEquipmentAssignmentsTable);
      this.db.run(createSyncStateTable);
      this.db.run(createSyncEventsTable);
      this.db.run(createSyncOutboxTable);
      this.db.run(createSyncConflictsTable);
      this.db.exec(createIndexes);
    });
  }

  // Save sync delta to local SQLite (event log + last cursor)
  async saveSyncDelta(delta: { cursor: string | null; created: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; updated: Array<{ id: string; type: string; version?: number | null; updatedAt: string; data: any }>; tombstones: Array<{ id: string; type: string; deletedAt: string }>; }): Promise<{ created: number; updated: number; deleted: number; cursor: string | null; }>{
    const runAsync = (sql: string, params: any[]) => new Promise<void>((resolve, reject) => {
      this.db.run(sql, params, (err) => {
        if (err) reject(err); else resolve();
      });
    });

    const insertEvent = async (op: 'created'|'updated'|'deleted', type: string, entityId: string, ts: string, payload: any, _version?: number | null) => {
      const sql = 'INSERT INTO sync_events (op, type, entity_id, ts, payload) VALUES (?,?,?,?,?)';
      const payloadStr = payload ? JSON.stringify(payload) : null;
      await runAsync(sql, [op, type, entityId, ts, payloadStr]);
    };

    let createdCount = 0;
    let updatedCount = 0;
    let deletedCount = 0;

    for (const c of delta.created || []) {
      await insertEvent('created', c.type, c.id, c.updatedAt, c.data, c.version ?? null);
      await this.applyDomainUpsert(c);
      createdCount++;
    }
    for (const u of delta.updated || []) {
      await insertEvent('updated', u.type, u.id, u.updatedAt, u.data, u.version ?? null);
      await this.applyDomainUpsert(u);
      updatedCount++;
    }
    for (const t of delta.tombstones || []) {
      await insertEvent('deleted', t.type, t.id, t.deletedAt, null);
      await this.applyDomainDelete(t.type, t.id);
      deletedCount++;
    }

    if (delta.cursor) {
      await runAsync('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', ['last_cursor', delta.cursor]);
    }

    return { created: createdCount, updated: updatedCount, deleted: deletedCount, cursor: delta.cursor || null };
  }

  // Outbox operations
  async enqueueOutbox(op: 'created'|'updated'|'deleted', type: string, entityId: string, payload: any, version?: number, updatedAt?: string): Promise<number> {
    const now = new Date().toISOString();
    const sql = `INSERT INTO sync_outbox (op, type, entity_id, payload, version, updated_at, status, created_at) VALUES (?,?,?,?,?,?, 'pending', ?)`;
    return new Promise<number>((resolve, reject) => {
      this.db.run(sql, [op, type, entityId, payload ? JSON.stringify(payload) : null, version ?? null, updatedAt ?? now, now], function(err) {
        if (err) reject(err); else resolve(this.lastID as number);
      });
    });
  }

  async getPendingOutbox(limit = 50): Promise<Array<{id:number; op:string; type:string; entity_id:string; payload:any; version:number|null; updated_at:string}>> {
    const sql = `SELECT id, op, type, entity_id, payload, version, updated_at FROM sync_outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?`;
    return new Promise((resolve, reject) => {
      this.db.all(sql, [limit], (err, rows) => {
        if (err) reject(err);
        else resolve((rows || []).map((r: any) => ({ id: r.id, op: r.op, type: r.type, entity_id: r.entity_id, payload: r.payload ? JSON.parse(r.payload) : null, version: r.version ?? null, updated_at: r.updated_at })));
      });
    });
  }

  async markOutboxResult(ids: number[], status: 'sent'|'error'|'conflict', lastError?: string): Promise<void> {
    const sql = `UPDATE sync_outbox SET status = ?, last_error = ?, retries = CASE WHEN ? IS NULL THEN retries ELSE retries + 1 END WHERE id IN (${ids.map(()=>'?').join(',')})`;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [status, lastError ?? null, lastError ? 1 : null, ...ids], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async getOutbox(status?: 'pending'|'sent'|'error'|'conflict', limit = 200): Promise<Array<{id:number; op:string; type:string; entity_id:string; status:string; retries:number; last_error:string|null; created_at:string; updated_at:string}>> {
    const baseSql = `SELECT id, op, type, entity_id, status, retries, last_error, created_at, updated_at FROM sync_outbox`;
    const sql = status ? `${baseSql} WHERE status = ? ORDER BY created_at ASC LIMIT ?` : `${baseSql} ORDER BY created_at ASC LIMIT ?`;
    const params = status ? [status, limit] : [limit];
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve((rows || []).map((r: any) => ({ id: r.id, op: r.op, type: r.type, entity_id: r.entity_id, status: r.status, retries: r.retries, last_error: r.last_error ?? null, created_at: r.created_at, updated_at: r.updated_at })));
      });
    });
  }

  async retryOutboxItem(id: number): Promise<void> {
    const sql = `UPDATE sync_outbox SET status = 'pending', last_error = NULL WHERE id = ?`;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async cancelOutboxItem(id: number): Promise<void> {
    const sql = `UPDATE sync_outbox SET status = 'error', last_error = COALESCE(last_error, 'cancelled by user') WHERE id = ?`;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async addConflict(type: string, entityId: string, clientVersion: number | null, serverVersion: number | null, message: string, payload: any): Promise<void> {
    const now = new Date().toISOString();
    const sql = `INSERT INTO sync_conflicts (type, entity_id, client_version, server_version, message, payload, created_at) VALUES (?,?,?,?,?,?,?)`;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [type, entityId, clientVersion ?? null, serverVersion ?? null, message, payload ? JSON.stringify(payload) : null, now], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  // Metrics stored in sync_state as simple counters and timestamps
  async incrementMetric(name: 'attempts'|'successes'|'conflicts'|'errors'|'auth_errors', delta = 1): Promise<void> {
    const key = `metrics_${name}`;
    const current = await new Promise<number>((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', [key], (_err, row: any) => {
        const v = row?.value ? parseInt(row.value, 10) : 0;
        resolve(Number.isFinite(v) ? v : 0);
      });
    });
    const next = current + delta;
    await new Promise<void>((resolve, reject) => {
      this.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, String(next)], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async setLastOutboxRun(tsIso?: string): Promise<void> {
    const ts = tsIso || new Date().toISOString();
    await new Promise<void>((resolve, reject) => {
      this.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', ['metrics_last_outbox_run', ts], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async getSyncMetrics(): Promise<{ attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number; last_outbox_run:string|null }>{
    const get = (k: string) => new Promise<string | null>((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', [k], (_err, row: any) => resolve(row?.value || null));
    });
    const attempts = parseInt((await get('metrics_attempts')) || '0', 10) || 0;
    const successes = parseInt((await get('metrics_successes')) || '0', 10) || 0;
    const conflicts = parseInt((await get('metrics_conflicts')) || '0', 10) || 0;
    const errors = parseInt((await get('metrics_errors')) || '0', 10) || 0;
    const auth_errors = parseInt((await get('metrics_auth_errors')) || '0', 10) || 0;
    const last_outbox_run = (await get('metrics_last_outbox_run')) || null;
    return { attempts, successes, conflicts, errors, auth_errors, last_outbox_run };
  }

  async getSamplesCount(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT COUNT(*) as c FROM samples', [], (err, row: any) => {
        if (err) reject(err); else resolve(row?.c || 0);
      });
    });
  }

  getDbPath(): string {
    return this.dbPath;
  }

  // Equipment helpers
  private async getSyncStateValue(key: string): Promise<string | null> {
    return new Promise((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', [key], (_err, row: any) => {
        resolve(row?.value || null);
      });
    });
  }

  private async setSyncStateValue(key: string, value: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async getCurrentEquipment(): Promise<any>{
    const raw = await this.getSyncStateValue('current_equipment');
    if (!raw) return {};
    try { return JSON.parse(raw); } catch { return {}; }
  }

  async setCurrentEquipment(equipment: any): Promise<{ ok: true }>{
    const payload = JSON.stringify(equipment || {});
    await this.setSyncStateValue('current_equipment', payload);
    return { ok: true };
  }

  async setEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string, equipment: { microscope?: string; camera?: string; computer?: string }): Promise<void> {
    const now = new Date().toISOString();
    const id = `${entityType}-${entityId}`;
    const sql = `INSERT INTO equipment_assignments (id, entity_type, entity_id, equipment_json, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(entity_id) DO UPDATE SET equipment_json = excluded.equipment_json, updated_at = excluded.updated_at`;
    const equipmentJson = JSON.stringify(equipment || {});
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id, entityType, entityId, equipmentJson, now, now], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async getEntityEquipment(entityType: 'sample'|'slide'|'frame'|'media', entityId: string): Promise<{ microscope?: string; camera?: string; computer?: string } | null> {
    const sql = 'SELECT equipment_json FROM equipment_assignments WHERE entity_type = ? AND entity_id = ? LIMIT 1';
    return new Promise((resolve, reject) => {
      this.db.get(sql, [entityType, entityId], (err, row: any) => {
        if (err) return reject(err);
        if (!row?.equipment_json) return resolve(null);
        try { resolve(JSON.parse(row.equipment_json)); } catch { resolve(null); }
      });
    });
  }

  async reconcileSample(sampleId: string): Promise<{ createdFrames: number }>{
    let createdFrames = 0;
    const slides = await this.getSlides(sampleId);
    for (const sl of slides) {
      const frames = await this.getFrames(sl.id);
      const framePositions = new Set(frames.map(f => f.gridPosition));
      const media = await this.getMediaForSlide(sampleId, sl.id);
      const mediaByPos: Record<string, any[]> = {};
      for (const m of media) {
        mediaByPos[m.gridPosition] = mediaByPos[m.gridPosition] || [];
        mediaByPos[m.gridPosition].push(m);
      }
      const missing = Object.keys(mediaByPos).filter(pos => !framePositions.has(pos));
      for (const pos of missing) {
        const m = mediaByPos[pos][0];
        const payload = {
          id: undefined,
          slide_id: sl.id,
          gridPosition: pos,
          depth_level: m.depthLevel ?? 0,
          image_number: m.mediaNumber ?? 1,
          file_path: m.filePath ?? '',
          file_type: m.fileType ?? 'image',
          metadata: JSON.stringify({ reconciled: true, sourceMediaId: m.id })
        } as any;
        await this.createFrame(payload);
        createdFrames += 1;
      }
    }
    return { createdFrames };
  }

  // Metrics trend: store a JSON array under sync_state key 'metrics_history'
  async appendMetricsRun(entry: { ts:string; batch_size:number; status:'ok'|'conflict'|'auth'|'error'; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }): Promise<void> {
    const currentStr = await new Promise<string | null>((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', ['metrics_history'], (_err, row: any) => resolve(row?.value || null));
    });
    let arr: any[] = [];
    try { arr = currentStr ? JSON.parse(currentStr) : []; } catch { arr = []; }
    arr.push(entry);
    if (arr.length > 100) arr = arr.slice(arr.length - 100);
    const nextStr = JSON.stringify(arr);
    await new Promise<void>((resolve, reject) => {
      this.db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', ['metrics_history', nextStr], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  async getMetricsTrend(limit = 30): Promise<Array<{ ts:string; batch_size:number; status:string; attempts:number; successes:number; conflicts:number; errors:number; auth_errors:number }>> {
    const str = await new Promise<string | null>((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', ['metrics_history'], (_err, row: any) => resolve(row?.value || null));
    });
    let arr: any[] = [];
    try { arr = str ? JSON.parse(str) : []; } catch { arr = []; }
    const start = Math.max(0, arr.length - limit);
    return arr.slice(start);
  }

  async getConflicts(): Promise<Array<{id:number; type:string; entity_id:string; client_version:number|null; server_version:number|null; message:string; payload:any}>> {
    const sql = `SELECT * FROM sync_conflicts ORDER BY created_at DESC LIMIT 100`;
    return new Promise((resolve, reject) => {
      this.db.all(sql, [], (err, rows) => {
        if (err) reject(err);
        else resolve((rows || []).map((r: any) => ({ id: r.id, type: r.type, entity_id: r.entity_id, client_version: r.client_version ?? null, server_version: r.server_version ?? null, message: r.message, payload: r.payload ? JSON.parse(r.payload) : null })));
      });
    });
  }

  async resolveConflict(conflictId: number, action: 'accept_server'|'force_client'): Promise<void> {
    // For simplicity, just delete the conflict record and optionally re-enqueue client payload
    const conflict = await new Promise<any>((resolve, reject) => {
      this.db.get('SELECT * FROM sync_conflicts WHERE id = ?', [conflictId], (err, row) => {
        if (err) reject(err); else resolve(row || null);
      });
    });
    if (!conflict) return;
    if (action === 'force_client') {
      const payload = conflict.payload ? JSON.parse(conflict.payload) : null;
      await this.enqueueOutbox('updated', conflict.type, conflict.entity_id, payload, (conflict.client_version ?? 0) + 1, new Date().toISOString());
    }
    await new Promise<void>((resolve, reject) => {
      this.db.run('DELETE FROM sync_conflicts WHERE id = ?', [conflictId], (err) => {
        if (err) reject(err); else resolve();
      });
    });
  }

  private async applyDomainUpsert(rec: { id: string; type: string; version?: number | null; updatedAt: string; data: any }): Promise<void> {
    if (rec.type === 'sample') {
      await this.upsertSample(rec);
    } else if (rec.type === 'slide') {
      await this.upsertSlide(rec);
    } else {
      // Extend for other types as needed
      return;
    }
  }

  private async applyDomainDelete(type: string, id: string): Promise<void> {
    if (type === 'sample') {
      await this.deleteSample(id);
    } else if (type === 'slide') {
      await this.deleteSlide(id);
    }
  }

  private async upsertSample(rec: { id: string; version?: number | null; updatedAt: string; data: any }): Promise<void> {
    const now = rec.updatedAt || new Date().toISOString();
    const existing = await new Promise<Sample | null>((resolve, reject) => {
      this.db.get('SELECT * FROM samples WHERE id = ?', [rec.id], (err, row) => {
        if (err) reject(err); else resolve((row as Sample) || null);
      });
    });

    const name = rec.data?.name || existing?.name || `Sample ${rec.id}`;
    const description = rec.data?.description ?? existing?.description ?? null;
    const userId = rec.data?.user_id || existing?.user_id || 'sync';
    const collectionDate = rec.data?.collection_date || existing?.collection_date || now;
    const sampleType = rec.data?.sample_type || existing?.sample_type || 'soil';
    const location = rec.data?.location || existing?.location || null;

    // Tenant / context identifiers (optional; only set when provided by cloud or already present)
    const organizationId = rec.data?.organization_id ?? existing?.organization_id ?? null;
    const farmId = rec.data?.farm_id ?? existing?.farm_id ?? null;
    const projectId = rec.data?.project_id ?? existing?.project_id ?? null;
    const fieldId = rec.data?.field_id ?? existing?.field_id ?? null;
    const plotId = rec.data?.plot_id ?? existing?.plot_id ?? null;
    const siteId = rec.data?.site_id ?? existing?.site_id ?? null;
    const deviceId = rec.data?.device_id ?? existing?.device_id ?? null;

    // Lifecycle and lab status (defaults keep existing behavior for legacy data)
    const status = rec.data?.status ?? existing?.status ?? 'collected';
    const labStatus = rec.data?.lab_status ?? existing?.lab_status ?? null;
    const processingLabId = rec.data?.processing_lab_id ?? existing?.processing_lab_id ?? null;
    const labReceivedAt = rec.data?.lab_received_at ?? existing?.lab_received_at ?? null;
    const desktopSessionId = rec.data?.desktop_session_id ?? existing?.desktop_session_id ?? null;

    // Versioning / sync metadata – version is nullable until full optimistic concurrency is wired
    const version = typeof rec.version === 'number'
      ? rec.version
      : (typeof rec.data?.version === 'number' ? rec.data.version : existing?.version ?? null);
    const syncStatus = rec.data?.sync_status ?? existing?.sync_status ?? null;
    const lastSyncedAt = rec.data?.last_synced_at ?? existing?.last_synced_at ?? null;

    if (existing) {
      const sql = `UPDATE samples SET
        user_id = ?,
        organization_id = ?,
        farm_id = ?,
        project_id = ?,
        field_id = ?,
        plot_id = ?,
        site_id = ?,
        device_id = ?,
        name = ?,
        description = ?,
        location = ?,
        collection_date = ?,
        sample_type = ?,
        status = ?,
        lab_status = ?,
        processing_lab_id = ?,
        lab_received_at = ?,
        desktop_session_id = ?,
        version = ?,
        sync_status = ?,
        last_synced_at = ?,
        updated_at = ?
        WHERE id = ?`;
      await new Promise<void>((resolve, reject) => {
        this.db.run(
          sql,
          [
            userId,
            organizationId,
            farmId,
            projectId,
            fieldId,
            plotId,
            siteId,
            deviceId,
            name,
            description,
            location,
            collectionDate,
            sampleType,
            status,
            labStatus,
            processingLabId,
            labReceivedAt,
            desktopSessionId,
            version,
            syncStatus,
            lastSyncedAt,
            now,
            rec.id
          ],
          (err) => {
          if (err) reject(err); else resolve();
        });
      });
    } else {
      const createdAt = rec.data?.created_at || now;
      const sql = `INSERT INTO samples (
        id,
        user_id,
        organization_id,
        farm_id,
        project_id,
        field_id,
        plot_id,
        site_id,
        device_id,
        name,
        description,
        location,
        collection_date,
        sample_type,
        status,
        lab_status,
        processing_lab_id,
        lab_received_at,
        desktop_session_id,
        version,
        sync_status,
        last_synced_at,
        created_at,
        updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
      await new Promise<void>((resolve, reject) => {
        this.db.run(
          sql,
          [
            rec.id,
            userId,
            organizationId,
            farmId,
            projectId,
            fieldId,
            plotId,
            siteId,
            deviceId,
            name,
            description,
            location,
            collectionDate,
            sampleType,
            status,
            labStatus,
            processingLabId,
            labReceivedAt,
            desktopSessionId,
            version,
            syncStatus,
            lastSyncedAt,
            createdAt,
            now
          ],
          (err) => {
          if (err) reject(err); else resolve();
        });
      });
    }
  }

  private async upsertSlide(rec: { id: string; version?: number | null; updatedAt: string; data: any }): Promise<void> {
    const now = rec.updatedAt || new Date().toISOString();
    const existing = await new Promise<Slide | null>((resolve, reject) => {
      this.db.get('SELECT * FROM slides WHERE id = ?', [rec.id], (err, row) => {
        if (err) reject(err); else resolve((row as Slide) || null);
      });
    });

    const sampleId = rec.data?.sample_id || existing?.sample_id;
    if (!sampleId) return; // cannot upsert slide without sample_id
    const name = rec.data?.name || existing?.name || `Slide ${rec.id}`;
    const slideNumber = rec.data?.slide_number ?? existing?.slide_number ?? 1;
    const description = rec.data?.description ?? existing?.description ?? null;

    const version = typeof rec.version === 'number'
      ? rec.version
      : (typeof rec.data?.version === 'number' ? rec.data.version : existing?.version ?? null);

    if (existing) {
      const sql = 'UPDATE slides SET sample_id = ?, name = ?, slide_number = ?, description = ?, version = ?, updated_at = ? WHERE id = ?';
      await new Promise<void>((resolve, reject) => {
        this.db.run(sql, [sampleId, name, slideNumber, description, version, now, rec.id], (err) => {
          if (err) reject(err); else resolve();
        });
      });
    } else {
      const createdAt = rec.data?.created_at || now;
      const sql = 'INSERT INTO slides (id, sample_id, name, slide_number, description, version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)';
      await new Promise<void>((resolve, reject) => {
        this.db.run(sql, [rec.id, sampleId, name, slideNumber, description, version, createdAt, now], (err) => {
          if (err) reject(err); else resolve();
        });
      });
    }
  }

  async getSyncStats(): Promise<{ created: number; updated: number; deleted: number; cursor: string | null }>{
    const countByOp = (op: string) => new Promise<number>((resolve, reject) => {
      this.db.get('SELECT COUNT(*) as c FROM sync_events WHERE op = ?', [op], (err, row: any) => {
        if (err) reject(err); else resolve(row?.c || 0);
      });
    });
    const created = await countByOp('created');
    const updated = await countByOp('updated');
    const deleted = await countByOp('deleted');
    const cursor = await new Promise<string | null>((resolve) => {
      this.db.get('SELECT value FROM sync_state WHERE key = ?', ['last_cursor'], (_err, row: any) => {
        resolve(row?.value || null);
      });
    });
    return { created, updated, deleted, cursor };
  }

  // Alignment status across samples for a user
  async getAlignmentStatus(userId: string): Promise<Array<{
    sampleId: string;
    name: string;
    slidesCount: number;
    framesCount: number;
    mediaCount: number;
    status: 'aligned' | 'missing_slides' | 'missing_frames' | 'missing_media';
  }>> {
    const samples = await this.getSamples(userId);
    const out: Array<{ sampleId: string; name: string; slidesCount: number; framesCount: number; mediaCount: number; status: 'aligned' | 'missing_slides' | 'missing_frames' | 'missing_media'; }> = [];
    for (const s of samples) {
      const slides = await this.getSlides(s.id);
      const slidesCount = slides.length;
      let framesCount = 0;
      let mediaCount = 0;
      for (const sl of slides) {
        const frames = await this.getFrames(sl.id);
        framesCount += frames.length;
        const media = await this.getMediaForSlide(s.id, sl.id);
        mediaCount += media.length;
      }
      let status: 'aligned' | 'missing_slides' | 'missing_frames' | 'missing_media' = 'aligned';
      if (slidesCount === 0) status = 'missing_slides';
      else if (framesCount === 0) status = 'missing_frames';
      else if (mediaCount === 0) status = 'missing_media';
      out.push({ sampleId: s.id, name: s.name, slidesCount, framesCount, mediaCount, status });
    }
    return out;
  }

  // Detailed alignment per sample including grid coverage and orphan media
  async getAlignmentDetails(sampleId: string): Promise<{
    sampleId: string;
    slides: Array<{
      slideId: string;
      name: string;
      gridPositions: number;
      frames: number;
      media: number;
      orphanMedia: number;
      missingGridPositions: string[];
    }>;
  }> {
    const slides = await this.getSlides(sampleId);
    const details: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions: string[]; }> = [];
    for (const sl of slides) {
      const frames = await this.getFrames(sl.id);
      const uniqueGrid = new Set(frames.map((f) => f.gridPosition));
      const media = await this.getMediaForSlide(sampleId, sl.id);
      // Orphan media: media entries without a matching frame gridPosition
      const orphan = (media || []).filter((m) => !uniqueGrid.has(m.gridPosition)).length;
      const allPositions = getAllGridPositions();
      const missing = allPositions.filter((p) => !uniqueGrid.has(p));
      details.push({ slideId: sl.id, name: sl.name, gridPositions: uniqueGrid.size, frames: frames.length, media: media.length, orphanMedia: orphan, missingGridPositions: missing });
    }
    return { sampleId, slides: details };
  }

  private migrateDatabase(): void {
    // Samples table migrations (new columns for type + tenant + status/version)
    this.db.all("PRAGMA table_info(samples)", (err: Error | null, columns: any[]) => {
      if (err) {
        console.error('Error getting samples table info:', err);
        return;
      }

      const hasSampleTypeColumn = columns.some((col: any) => col.name === 'sample_type');
      if (!hasSampleTypeColumn) {
        console.log('Adding sample_type column to samples table...');
        this.db.run("ALTER TABLE samples ADD COLUMN sample_type TEXT NOT NULL DEFAULT 'soil'", (err: Error | null) => {
          if (err) {
            console.error('Error adding sample_type column:', err);
          } else {
            console.log('Successfully added sample_type column');
          }
        });
      }

      const ensureColumn = (name: string, ddl: string) => {
        const hasColumn = columns.some((col: any) => col.name === name);
        if (!hasColumn) {
          console.log(`Adding ${name} column to samples table...`);
          this.db.run(ddl, (colErr: Error | null) => {
            if (colErr) {
              console.error(`Error adding ${name} column:`, colErr);
            } else {
              console.log(`Successfully added ${name} column`);
            }
          });
        }
      };

      // Tenant/context identifiers
      ensureColumn('organization_id', "ALTER TABLE samples ADD COLUMN organization_id TEXT");
      ensureColumn('farm_id', "ALTER TABLE samples ADD COLUMN farm_id TEXT");
      ensureColumn('project_id', "ALTER TABLE samples ADD COLUMN project_id TEXT");
      ensureColumn('field_id', "ALTER TABLE samples ADD COLUMN field_id TEXT");
      ensureColumn('plot_id', "ALTER TABLE samples ADD COLUMN plot_id TEXT");
      ensureColumn('site_id', "ALTER TABLE samples ADD COLUMN site_id TEXT");
      ensureColumn('device_id', "ALTER TABLE samples ADD COLUMN device_id TEXT");

      // Lifecycle / lab and sync metadata
      ensureColumn('status', "ALTER TABLE samples ADD COLUMN status TEXT");
      ensureColumn('lab_status', "ALTER TABLE samples ADD COLUMN lab_status TEXT");
      ensureColumn('processing_lab_id', "ALTER TABLE samples ADD COLUMN processing_lab_id TEXT");
      ensureColumn('lab_received_at', "ALTER TABLE samples ADD COLUMN lab_received_at TEXT");
      ensureColumn('desktop_session_id', "ALTER TABLE samples ADD COLUMN desktop_session_id TEXT");
      ensureColumn('version', "ALTER TABLE samples ADD COLUMN version INTEGER");
      ensureColumn('sync_status', "ALTER TABLE samples ADD COLUMN sync_status TEXT");
      ensureColumn('last_synced_at', "ALTER TABLE samples ADD COLUMN last_synced_at TEXT");
    });

    // Check if frames table needs migration to gridPosition
    this.db.all("PRAGMA table_info(frames)", (err: Error | null, columns: any[]) => {
      if (err) {
        console.error('Error getting frames table info:', err);
        return;
      }
      
      const hasGridPositionColumn = columns.some((col: any) => col.name === 'gridPosition');
      const hasFrameXColumn = columns.some((col: any) => col.name === 'frame_x');
      
      if (!hasGridPositionColumn && hasFrameXColumn) {
        console.log('Migrating frames table to use gridPosition...');
        
        // Add gridPosition column
        this.db.run("ALTER TABLE frames ADD COLUMN gridPosition TEXT", (err: Error | null) => {
          if (err) {
            console.error('Error adding gridPosition column:', err);
            return;
          }
          
          // Convert existing frame_x, frame_y to gridPosition
          this.db.all("SELECT id, frame_x, frame_y FROM frames WHERE gridPosition IS NULL", (err: Error | null, rows: any[]) => {
            if (err) {
              console.error('Error getting frames to migrate:', err);
              return;
            }
            
            rows.forEach((row: any) => {
              const rowLetter = String.fromCharCode(64 + row.frame_y);
              const gridPos = `${rowLetter}${row.frame_x}`;
              
              this.db.run("UPDATE frames SET gridPosition = ? WHERE id = ?", [gridPos, row.id], (err) => {
                if (err) {
                  console.error('Error updating frame gridPosition:', err);
                }
              });
            });
            
            console.log('Successfully migrated frames to gridPosition');
          });
        });
      } else if (hasGridPositionColumn) {
        console.log('gridPosition column already exists in frames table');
      }
    });

    // Check if slides table needs migration to include name column
    this.db.all("PRAGMA table_info(slides)", (err: Error | null, columns: any[]) => {
      if (err) {
        console.error('Error getting slides table info:', err);
        return;
      }
      
      const hasNameColumn = columns.some((col: any) => col.name === 'name');
      const hasVersionColumn = columns.some((col: any) => col.name === 'version');

      if (!hasVersionColumn) {
        console.log('Adding version column to slides table...');
        this.db.run("ALTER TABLE slides ADD COLUMN version INTEGER", (colErr: Error | null) => {
          if (colErr) {
            console.error('Error adding version column to slides table:', colErr);
          } else {
            console.log('Successfully added version column to slides table');
          }
        });
      }
      
              if (!hasNameColumn) {
          console.log('Adding name column to slides table...');
          this.db.run("ALTER TABLE slides ADD COLUMN name TEXT NOT NULL DEFAULT 'Slide'", (err: Error | null) => {
            if (err) {
              console.error('Error adding name column to slides table:', err);
            } else {
              console.log('Successfully added name column to slides table');
            }
          });
        } else {
          console.log('name column already exists in slides table');
          
          // Check if there are any existing slides with NULL names and update them
          this.db.all("SELECT id, slide_number FROM slides WHERE name IS NULL OR name = ''", (err: Error | null, rows: any[]) => {
            if (err) {
              console.error('Error checking for slides with NULL names:', err);
              return;
            }
            
            if (rows.length > 0) {
              console.log(`Found ${rows.length} slides with NULL names, updating them...`);
              rows.forEach((row: any) => {
                const defaultName = `Slide ${row.slide_number}`;
                this.db.run("UPDATE slides SET name = ? WHERE id = ?", [defaultName, row.id], (err) => {
                  if (err) {
                    console.error('Error updating slide name:', err);
                  }
                });
              });
              console.log('Successfully updated existing slides with default names');
            }
          });
        }
    });

    // Check if media_files table exists, if not create it
    this.db.all("PRAGMA table_info(media_files)", (err: Error | null, columns: any[]) => {
      if (err) {
        console.log('Creating media_files table...');
        const createMediaFilesTable = `
          CREATE TABLE IF NOT EXISTS media_files (
            id TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            filePath TEXT NOT NULL,
            fileType TEXT NOT NULL CHECK (fileType IN ('image', 'video')),
            fileSize INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            metadata TEXT,
            sampleId TEXT NOT NULL,
            slideId TEXT NOT NULL,
            gridPosition TEXT NOT NULL,
            depthLevel INTEGER NOT NULL,
            mediaNumber INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (sampleId) REFERENCES samples (id) ON DELETE CASCADE,
            FOREIGN KEY (slideId) REFERENCES slides (id) ON DELETE CASCADE
          )
        `;
        
        this.db.run(createMediaFilesTable, (err: Error | null) => {
          if (err) {
            console.error('Error creating media_files table:', err);
          } else {
            console.log('Successfully created media_files table');
          }
        });
      } else {
        console.log('media_files table already exists');
      }
    });

    // Check if media_files table needs migration for organisms column
    this.db.all("PRAGMA table_info(media_files)", (err: Error | null, columns: any[]) => {
      if (err) {
        // table likely doesn't exist, will be created
        return;
      }
      const hasOrganismsColumn = columns.some((col: any) => col.name === 'organisms');
      if (!hasOrganismsColumn) {
        console.log('Adding organisms column to media_files table...');
        this.db.run("ALTER TABLE media_files ADD COLUMN organisms TEXT", (err: Error | null) => {
          if (err) {
            console.error('Error adding organisms column:', err);
          } else {
            console.log('Successfully added organisms column');
          }
        });
      }
    });
  }

  // Sample operations
  async createSample(sample: Omit<Sample, 'created_at' | 'updated_at'>): Promise<Sample> {
    const now = new Date().toISOString();
    const sampleId = sample.id || randomUUID();

    // Tenant / context fields are optional for now; default lifecycle/sync metadata
    const organizationId = sample.organization_id ?? null;
    const farmId = sample.farm_id ?? null;
    const projectId = sample.project_id ?? null;
    const fieldId = sample.field_id ?? null;
    const plotId = sample.plot_id ?? null;
    const siteId = sample.site_id ?? null;
    const deviceId = sample.device_id ?? null;

    const status = sample.status ?? 'collected';
    const labStatus = sample.lab_status ?? null;
    const processingLabId = sample.processing_lab_id ?? null;
    const labReceivedAt = sample.lab_received_at ?? null;
    const desktopSessionId = sample.desktop_session_id ?? null;
    const version = typeof sample.version === 'number' ? sample.version : 1;
    const syncStatus = sample.sync_status ?? 'local_only';
    const lastSyncedAt = sample.last_synced_at ?? null;

    const sql = `
      INSERT INTO samples (
        id,
        user_id,
        organization_id,
        farm_id,
        project_id,
        field_id,
        plot_id,
        site_id,
        device_id,
        name,
        description,
        location,
        collection_date,
        sample_type,
        status,
        lab_status,
        processing_lab_id,
        lab_received_at,
        desktop_session_id,
        version,
        sync_status,
        last_synced_at,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        sampleId,
        sample.user_id,
        organizationId,
        farmId,
        projectId,
        fieldId,
        plotId,
        siteId,
        deviceId,
        sample.name,
        sample.description,
        sample.location,
        sample.collection_date,
        sample.sample_type || 'soil',
        status,
        labStatus,
        processingLabId,
        labReceivedAt,
        desktopSessionId,
        version,
        syncStatus,
        lastSyncedAt,
        now,
        now
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            ...sample,
            id: sampleId,
            organization_id: organizationId,
            farm_id: farmId,
            project_id: projectId,
            field_id: fieldId,
            plot_id: plotId,
            site_id: siteId,
            device_id: deviceId,
            status,
            lab_status: labStatus ?? undefined,
            processing_lab_id: processingLabId ?? undefined,
            lab_received_at: labReceivedAt ?? undefined,
            desktop_session_id: desktopSessionId ?? undefined,
            version,
            sync_status: syncStatus,
            last_synced_at: lastSyncedAt ?? undefined,
            created_at: now,
            updated_at: now
          });
        }
      });
    }).then(async (created: Sample) => {
      try {
        const eq = await this.getCurrentEquipment();
        await this.setEntityEquipment('sample', created.id, eq);
      } catch {/* non-fatal */}
      return created;
    });
  }

  async updateSample(id: string, updates: any): Promise<Sample | null> {
    // First check the sample exists
    const existing = await this.getSample(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    // Bump version; mark sync_status pending so outbox picks it up
    const newVersion = (typeof existing.version === 'number' ? existing.version : 0) + 1;

    // Allowlist of mutable fields
    // TODO: Add status transition validation when backend enforcement is introduced.
    const mutable: Record<string, string> = {
      name: 'name', description: 'description', location: 'location',
      collection_date: 'collection_date', sample_type: 'sample_type',
      status: 'status', lab_status: 'lab_status',
      processing_lab_id: 'processing_lab_id',
      lab_received_at: 'lab_received_at',
      desktop_session_id: 'desktop_session_id',
      organization_id: 'organization_id', farm_id: 'farm_id',
      project_id: 'project_id', field_id: 'field_id',
      plot_id: 'plot_id', site_id: 'site_id', device_id: 'device_id',
      sync_status: 'sync_status', last_synced_at: 'last_synced_at'
    };

    const setClauses: string[] = ['version = ?', 'updated_at = ?'];
    const params: any[] = [newVersion, now];

    // Only set sync_status to pending if the caller did NOT explicitly provide it
    if (updates.sync_status === undefined) {
      setClauses.push('sync_status = ?');
      params.push('pending');
    }

    for (const [key, col] of Object.entries(mutable)) {
      if (key in updates) {
        setClauses.push(`${col} = ?`);
        params.push(updates[key]);
      }
    }

    params.push(id); // WHERE id = ?

    const sql = `UPDATE samples SET ${setClauses.join(', ')} WHERE id = ?`;

    return new Promise((resolve, reject) => {
      this.db.run(sql, params, (err) => {
        if (err) {
          reject(err);
        } else {
          // Re-read the updated row
          this.getSample(id).then(resolve).catch(reject);
        }
      });
    });
  }

  async getSamples(userId: string, filters?: { organization_id?: string|null; farm_id?: string|null; project_id?: string|null }): Promise<Sample[]> {
    const clauses: string[] = ['user_id = ?'];
    const params: any[] = [userId];
    if (filters?.organization_id) {
      clauses.push('organization_id = ?');
      params.push(filters.organization_id);
    }
    if (filters?.farm_id) {
      clauses.push('farm_id = ?');
      params.push(filters.farm_id);
    }
    if (filters?.project_id) {
      clauses.push('project_id = ?');
      params.push(filters.project_id);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const sql = `SELECT * FROM samples ${whereSql} ORDER BY created_at DESC`;

    return new Promise<Sample[]>((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          // Temporarily disable mock data to allow for clean testing
          // const mockSamples: Sample[] = [
          //   {
          //     id: 'sample-001',
          //     user_id: userId,
          //     name: 'Garden Soil Sample A',
          //     description: 'Topsoil from vegetable garden, collected after spring planting',
          //     location: 'Backyard Garden, Zone 3',
          //     collection_date: '2024-03-15',
          //     sample_type: 'soil',
          //     created_at: '2024-03-15T10:30:00Z',
          //     updated_at: '2024-03-15T10:30:00Z'
          //   },
          //   {
          //     id: 'sample-002',
          //     user_id: userId,
          //     name: 'Compost Pile Sample',
          //     description: 'Mature compost from kitchen waste and yard trimmings',
          //     location: 'Compost Bin, Northeast Corner',
          //     collection_date: '2024-03-10',
          //     sample_type: 'compost_pile',
          //     created_at: '2024-03-10T14:20:00Z',
          //     updated_at: '2024-03-10T14:20:00Z'
          //   },
          //   {
          //     id: 'sample-003',
          //     user_id: userId,
          //     name: 'Compost Tea Extract',
          //     description: 'Aerated compost tea from worm castings',
          //     location: 'Brewing Station, Lab 1',
          //     collection_date: '2024-03-08',
          //     sample_type: 'compost_tea_extract',
          //     created_at: '2024-03-08T09:15:00Z',
          //     updated_at: '2024-03-08T09:15:00Z'
          //   },
          //   {
          //     id: 'sample-004',
          //     user_id: userId,
          //     name: 'Vermicast Analysis',
          //     description: 'Worm castings from red wiggler bin',
          //     location: 'Worm Farm, Bin 2',
          //     collection_date: '2024-03-12',
          //     sample_type: 'vermicast',
          //     created_at: '2024-03-12T16:45:00Z',
          //     updated_at: '2024-03-12T16:45:00Z'
          //   }
          // ];
          
          // Return only real samples from the database
          resolve(rows as Sample[] || []);
        }
      });
    });
  }

  async getSample(id: string): Promise<Sample | null> {
    const sql = 'SELECT * FROM samples WHERE id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row as Sample || null);
        }
      });
    });
  }

  async deleteSample(id: string): Promise<boolean> {
    const sql = 'DELETE FROM samples WHERE id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], function(this: { changes: number }, err: Error | null) {
        if (err) {
          reject(err);
        } else {
          // Check if any row was affected
          resolve(this.changes > 0);
        }
      });
    });
  }

  // Slide operations
  async createSlide(slide: Omit<Slide, 'created_at' | 'updated_at' | 'id'>): Promise<Slide> {
    const now = new Date().toISOString();
    const slideId = randomUUID();
    const version = typeof slide.version === 'number' ? slide.version : 1;
    
    return new Promise((resolve, reject) => {
      const { sample_id, name, slide_number, description } = slide;
      
      console.log('📝 Creating slide with data:', { sample_id, name, slide_number, description });
      
      const sql = `
        INSERT INTO slides (id, sample_id, name, slide_number, description, version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      console.log('📝 Executing SQL:', sql);
      console.log('📝 SQL parameters:', [slideId, sample_id, name, slide_number, description, version, now, now]);
      
      this.db.run(sql, [
        slideId,
        sample_id,
        name,
        slide_number,
        description,
        version,
        now,
        now
      ], function(err) {
        if (err) {
          console.error('❌ SQL Error:', err);
          reject(err);
        } else {
          const createdSlide = {
            id: slideId,
            ...slide,
            version,
            created_at: now,
            updated_at: now
          };
          console.log('✅ Slide created successfully:', createdSlide);
          resolve(createdSlide);
        }
      });
    }).then(async (created: Slide) => {
      try {
        const eq = await this.getCurrentEquipment();
        await this.setEntityEquipment('slide', created.id, eq);
      } catch {/* non-fatal */}
      return created;
    });
  }

  async getSlides(sampleId: string): Promise<Slide[]> {
    const sql = 'SELECT * FROM slides WHERE sample_id = ? ORDER BY slide_number ASC';
    
    return new Promise<Slide[]>((resolve, reject) => {
      this.db.all(sql, [sampleId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as Slide[]);
        }
      });
    });
  }

  async getSlide(id: string): Promise<Slide | null> {
    const sql = 'SELECT * FROM slides WHERE id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve((row as Slide) || null);
        }
      });
    });
  }

  async updateSlide(id: string, updates: Partial<Slide>): Promise<Slide | null> {
    const existing = await this.getSlide(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.slide_number !== undefined) {
      fields.push('slide_number = ?');
      values.push(updates.slide_number);
    }

    const nextVersion = updates.version ?? ((typeof existing.version === 'number' ? existing.version : 0) + 1);
    fields.push('version = ?');
    values.push(nextVersion);

    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);

    const sql = `UPDATE slides SET ${fields.join(', ')} WHERE id = ?`;

    return new Promise((resolve, reject) => {
      this.db.run(sql, values, async (err) => {
        if (err) {
          reject(err);
        } else {
          const updated = await this.getSlide(id);
          resolve(updated);
        }
      });
    });
  }

  async deleteSlide(id: string): Promise<boolean> {
    const sql = 'DELETE FROM slides WHERE id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], function(this: { changes: number }, err: Error | null) {
        if (err) {
          reject(err);
        } else {
          // Check if any row was affected
          resolve(this.changes > 0);
        }
      });
    });
  }

  // Frame operations
  async createFrame(frame: Omit<Frame, 'created_at' | 'updated_at'>): Promise<Frame> {
    const now = new Date().toISOString();
    const frameId = frame.id || randomUUID();
    // Merge current equipment into frame metadata JSON
    let metadataStr: string | null = null;
    try {
      const eq = await this.getCurrentEquipment();
      let metaObj: any = {};
      if (frame.metadata) {
        try { metaObj = JSON.parse(frame.metadata); } catch { metaObj = {}; }
      }
      metaObj.equipment = eq;
      metadataStr = JSON.stringify(metaObj);
    } catch {
      metadataStr = frame.metadata || null;
    }

    const sql = `
      INSERT INTO frames (id, slide_id, gridPosition, depth_level, image_number, file_path, file_type, metadata, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        frameId,
        frame.slide_id,
        frame.gridPosition,
        frame.depth_level,
        frame.image_number,
        frame.file_path,
        frame.file_type,
        metadataStr,
        now,
        now
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            ...frame,
            id: frameId,
            metadata: metadataStr || undefined,
            created_at: now,
            updated_at: now
          });
        }
      });
    }).then(async (created: Frame) => {
      try {
        const eq = await (async () => {
          try { return await this.getCurrentEquipment(); } catch { return null; }
        })();
        if (eq) await this.setEntityEquipment('frame', created.id, eq);
      } catch {/* non-fatal */}
      return created;
    });
  }

  async getFrames(slideId: string): Promise<Frame[]> {
    const sql = 'SELECT * FROM frames WHERE slide_id = ? ORDER BY gridPosition ASC, depth_level ASC, image_number ASC';
    
    return new Promise<Frame[]>((resolve, reject) => {
      this.db.all(sql, [slideId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as Frame[]);
        }
      });
    });
  }

  async getFrame(id: string): Promise<Frame | null> {
    const sql = 'SELECT * FROM frames WHERE id = ?';
    
    return new Promise((resolve, reject) => {
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row as Frame || null);
        }
      });
    });
  }

  // Media file operations
  async createMediaFile(mediaFile: Omit<MediaFile, 'created_at' | 'updated_at'>): Promise<MediaFile> {
    const now = new Date().toISOString();
    const mediaId = mediaFile.id || randomUUID();
    // Merge current equipment into media metadata JSON
    let metadataMerged: any = mediaFile.metadata ? { ...(mediaFile.metadata as any) } : {};
    try {
      const eq = await this.getCurrentEquipment();
      metadataMerged = { ...metadataMerged, equipment: eq };
    } catch {
      // ignore
    }

    const sql = `
      INSERT INTO media_files (id, filename, filePath, fileType, fileSize, timestamp, metadata, sampleId, slideId, gridPosition, depthLevel, mediaNumber, organisms, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        mediaId,
        mediaFile.filename,
        mediaFile.filePath,
        mediaFile.fileType,
        mediaFile.fileSize,
        mediaFile.timestamp,
        metadataMerged ? JSON.stringify(metadataMerged) : null,
        mediaFile.sampleId,
        mediaFile.slideId,
        mediaFile.gridPosition,
        mediaFile.depthLevel,
        mediaFile.mediaNumber,
        mediaFile.organisms ? JSON.stringify(mediaFile.organisms) : null,
        now,
        now
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            ...mediaFile,
            id: mediaId,
            created_at: now,
            updated_at: now
          });
        }
      });
    }).then(async (created: MediaFile) => {
      try {
        const eq = await (async () => {
          try { return await this.getCurrentEquipment(); } catch { return null; }
        })();
        if (eq) await this.setEntityEquipment('media', created.id, eq);
      } catch {/* non-fatal */}
      return created;
    });
  }

  async getMediaForGridPosition(sampleId: string, slideId: string, gridPosition: string): Promise<MediaFile[]> {
    const sql = `
      SELECT * FROM media_files 
      WHERE sampleId = ? AND slideId = ? AND gridPosition = ?
      ORDER BY depthLevel ASC, mediaNumber ASC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [sampleId, slideId, gridPosition], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as MediaFile[]);
        }
      });
    });
  }

  async getMediaForSlide(sampleId: string, slideId: string): Promise<MediaFile[]> {
    const sql = `
      SELECT * FROM media_files 
      WHERE sampleId = ? AND slideId = ?
      ORDER BY gridPosition ASC, depthLevel ASC, mediaNumber ASC
    `;
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [sampleId, slideId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as MediaFile[]);
        }
      });
    });
  }

  async getMediaFile(id: string): Promise<MediaFile | null> {
    const sql = `SELECT * FROM media_files WHERE id = ?`;
    return new Promise((resolve, reject) => {
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve((row as MediaFile) || null);
        }
      });
    });
  }

  async getRecentMedia(limit: number = 10): Promise<MediaFile[]> {
    const sql = `
      SELECT * FROM media_files 
      ORDER BY timestamp DESC, updated_at DESC 
      LIMIT ?
    `;
    return new Promise((resolve, reject) => {
      this.db.all(sql, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as MediaFile[]);
        }
      });
    });
  }

  // Organism annotations operations
  async createOrganismAnnotation(annotation: {
    id?: string;
    media_id: string;
    taxon_id: string;
    name: string;
    confidence?: number;
    tags?: string[];
  }): Promise<{
    id: string;
    media_id: string;
    taxon_id: string;
    name: string;
    confidence?: number;
    tags?: string[];
    created_at: string;
    updated_at: string;
  }> {
    const now = new Date().toISOString();
    const id = annotation.id || `org-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const sql = `
      INSERT INTO organism_annotations (id, media_id, taxon_id, name, confidence, tags, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        id,
        annotation.media_id,
        annotation.taxon_id,
        annotation.name,
        annotation.confidence ?? null,
        annotation.tags ? JSON.stringify(annotation.tags) : null,
        now,
        now
      ], (err) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            id,
            media_id: annotation.media_id,
            taxon_id: annotation.taxon_id,
            name: annotation.name,
            confidence: annotation.confidence,
            tags: annotation.tags,
            created_at: now,
            updated_at: now
          });
        }
      });
    });
  }

  async getOrganismsForMedia(mediaId: string): Promise<Array<{
    id: string;
    media_id: string;
    taxon_id: string;
    name: string;
    confidence?: number;
    tags?: string[];
    created_at: string;
    updated_at: string;
  }>> {
    const sql = `
      SELECT * FROM organism_annotations WHERE media_id = ? ORDER BY created_at DESC
    `;
    return new Promise((resolve, reject) => {
      this.db.all(sql, [mediaId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const mapped = (rows || []).map((r: any) => ({
            id: r.id,
            media_id: r.media_id,
            taxon_id: r.taxon_id,
            name: r.name,
            confidence: r.confidence ?? undefined,
            tags: r.tags ? JSON.parse(r.tags) : undefined,
            created_at: r.created_at,
            updated_at: r.updated_at
          }));
          resolve(mapped);
        }
      });
    });
  }

  // Microscope settings operations (one per mediaId)
  async upsertMicroscopeSettings(settings: {
    id?: string;
    media_id: string;
    objective?: string;
    tube_mag?: number;
    total_mag?: number;
    exposure_ms?: number;
    gain?: number;
    white_balance?: string;
    illumination?: string;
    notes?: string;
  }): Promise<{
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
  }> {
    const now = new Date().toISOString();
    const id = settings.id || `mic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const sql = `
      INSERT INTO microscope_settings (id, media_id, objective, tube_mag, total_mag, exposure_ms, gain, white_balance, illumination, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(media_id) DO UPDATE SET
        objective = excluded.objective,
        tube_mag = excluded.tube_mag,
        total_mag = excluded.total_mag,
        exposure_ms = excluded.exposure_ms,
        gain = excluded.gain,
        white_balance = excluded.white_balance,
        illumination = excluded.illumination,
        notes = excluded.notes,
        updated_at = excluded.updated_at
    `;
    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        id,
        settings.media_id,
        settings.objective ?? null,
        settings.tube_mag ?? null,
        settings.total_mag ?? null,
        settings.exposure_ms ?? null,
        settings.gain ?? null,
        settings.white_balance ?? null,
        settings.illumination ?? null,
        settings.notes ?? null,
        now,
        now
      ], (err) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            id,
            media_id: settings.media_id,
            objective: settings.objective,
            tube_mag: settings.tube_mag,
            total_mag: settings.total_mag,
            exposure_ms: settings.exposure_ms,
            gain: settings.gain,
            white_balance: settings.white_balance,
            illumination: settings.illumination,
            notes: settings.notes,
            created_at: now,
            updated_at: now
          });
        }
      });
    });
  }

  async getMicroscopeSettingsForMedia(mediaId: string): Promise<{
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
  } | null> {
    const sql = `
      SELECT * FROM microscope_settings WHERE media_id = ? LIMIT 1
    `;
    return new Promise((resolve, reject) => {
      this.db.get(sql, [mediaId], (err, row) => {
        if (err) {
          reject(err);
        } else if (!row) {
          resolve(null);
        } else {
          const r = row as DbMicroscopeSettingsRow;
          resolve({
            id: r.id,
            media_id: r.media_id,
            objective: r.objective ?? undefined,
            tube_mag: r.tube_mag ?? undefined,
            total_mag: r.total_mag ?? undefined,
            exposure_ms: r.exposure_ms ?? undefined,
            gain: r.gain ?? undefined,
            white_balance: r.white_balance ?? undefined,
            illumination: r.illumination ?? undefined,
            notes: r.notes ?? undefined,
            created_at: r.created_at,
            updated_at: r.updated_at
          });
        }
      });
    });
  }

  async upsertSlideDefaults(slideId: string, settings: {
    objective?: string;
    total_mag?: number;
    camera_resolution?: string;
    notes?: string;
    eyepiece_factor?: string;
    camera_model?: string;
    microscope_model?: string;
  }): Promise<{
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
  }> {
    const now = new Date().toISOString();
    const id = `sdef-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const sql = `
      INSERT INTO slide_defaults (id, slide_id, objective, total_mag, camera_resolution, notes, eyepiece_factor, camera_model, microscope_model, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slide_id) DO UPDATE SET
        objective = excluded.objective,
        total_mag = excluded.total_mag,
        camera_resolution = excluded.camera_resolution,
        notes = excluded.notes,
        eyepiece_factor = excluded.eyepiece_factor,
        camera_model = excluded.camera_model,
        microscope_model = excluded.microscope_model,
        updated_at = excluded.updated_at
    `;

    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        id,
        slideId,
        settings.objective ?? null,
        settings.total_mag ?? null,
        settings.camera_resolution ?? null,
        settings.notes ?? null,
        settings.eyepiece_factor ?? null,
        settings.camera_model ?? null,
        settings.microscope_model ?? null,
        now,
        now
      ], (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve({
          id,
          slide_id: slideId,
          objective: settings.objective,
          total_mag: settings.total_mag,
          camera_resolution: settings.camera_resolution,
          notes: settings.notes,
          eyepiece_factor: settings.eyepiece_factor,
          camera_model: settings.camera_model,
          microscope_model: settings.microscope_model,
          created_at: now,
          updated_at: now,
        });
      });
    });
  }

  async getSlideDefaults(slideId: string): Promise<{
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
  } | null> {
    const sql = 'SELECT * FROM slide_defaults WHERE slide_id = ? LIMIT 1';

    return new Promise((resolve, reject) => {
      this.db.get(sql, [slideId], (err, row) => {
        if (err) {
          reject(err);
          return;
        }
        if (!row) {
          resolve(null);
          return;
        }
        const r = row as DbSlideDefaultsRow;
        resolve({
          id: r.id,
          slide_id: r.slide_id,
          objective: r.objective ?? undefined,
          total_mag: r.total_mag ?? undefined,
          camera_resolution: r.camera_resolution ?? undefined,
          notes: r.notes ?? undefined,
          eyepiece_factor: r.eyepiece_factor ?? undefined,
          camera_model: r.camera_model ?? undefined,
          microscope_model: r.microscope_model ?? undefined,
          created_at: r.created_at,
          updated_at: r.updated_at,
        });
      });
    });
  }

  // Analysis operations
  async createAnalysis(analysis: Omit<Analysis, 'created_at' | 'updated_at'>): Promise<Analysis> {
    const now = new Date().toISOString();
    const sql = `
      INSERT INTO analysis (id, frame_id, analysis_type, results, confidence_score, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    return new Promise((resolve, reject) => {
      this.db.run(sql, [
        analysis.id,
        analysis.frame_id,
        analysis.analysis_type,
        analysis.results,
        analysis.confidence_score,
        analysis.status,
        now,
        now
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            ...analysis,
            created_at: now,
            updated_at: now
          });
        }
      });
    });
  }

  async getAnalysis(frameId: string): Promise<Analysis[]> {
    const sql = 'SELECT * FROM analysis WHERE frame_id = ? ORDER BY created_at DESC';
    
    return new Promise((resolve, reject) => {
      this.db.all(sql, [frameId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows as Analysis[]);
        }
      });
    });
  }

  // Utility methods
  async generateFileName(params: {
    userId: string;
    sampleId: string;
    slideId: string;
    gridPosition: string; // A1, B2, etc.
    depthLevel: number;
    mediaNumber: number;
    mediaType: 'Img' | 'Vid';
    fileType: 'jpg' | 'png' | 'mp4';
    timestamp?: Date;
  }): Promise<string> {
    // Enhanced naming format: DSAI_timestamp_sampleId_slideId_gridPosition_depth.ext
    // Includes all data needed for online platform integration
    
    const {
      userId,
      sampleId,
      slideId,
      gridPosition,
      depthLevel,
      mediaNumber,
      mediaType,
      fileType,
      timestamp = new Date()
    } = params;
    
    // Generate timestamp in YYYYMMDDHHMMSS format for easy sorting
    const timestampStr = timestamp.toISOString()
      .replace(/[-:T.]/g, '')
      .slice(0, 14); // YYYYMMDDHHMMSS
    
    // Build filename components
    const filenameComponents = [
      'DSAI',                    // App identifier (shorter version)
      timestampStr,              // Timestamp for chronological sorting
      sampleId,                  // Sample ID
      slideId,                   // Slide ID
      gridPosition,              // Grid position (A1, B2, etc.)
      `depth${depthLevel}`,      // Depth level
    ];
    
    // Add media number if multiple captures at same position/depth
    if (mediaNumber && mediaNumber > 1) {
      filenameComponents.push(`media${mediaNumber.toString().padStart(2, '0')}`);
    }
    
    // Build final filename
    const filename = `${filenameComponents.join('_')}.${fileType}`;
    
    console.log('📝 Database service generated enhanced filename:', {
      filename,
      components: filenameComponents,
      mediaType,
      fileType,
      params
    });
    
    return filename;
  }

  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }
}

export default DatabaseService;
