import Database from 'better-sqlite3';
import { Sample } from './types';
import { newId, nowISO } from './utils';

export class SamplesRepository {
  constructor(private db: Database.Database) {}

  create(data: Omit<Sample, 'created_at' | 'updated_at'>): Sample {
    const now = nowISO();
    const id = data.id || newId();
    const run = this.db.prepare(`
      INSERT INTO samples (
        id, user_id, organization_id, farm_id, project_id, field_id,
        plot_id, facility_id, bed_id, planting_id, pile_id, site_id,
        device_id, name, description, location,
        latitude, longitude, gps_accuracy_m, gps_altitude_m, gps_captured_at,
        gps_capture_source, gps_capture_device,
        collection_date, sample_type, status, lab_status, processing_lab_id,
        lab_received_at, desktop_session_id, version, sync_status,
        last_synced_at, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `);

    run.run(
      id, data.user_id,
      data.organization_id ?? null, data.farm_id ?? null, data.project_id ?? null,
      data.field_id ?? null, data.plot_id ?? null,
      data.facility_id ?? null, data.bed_id ?? null,
      data.planting_id ?? null, data.pile_id ?? null,
      data.site_id ?? null, data.device_id ?? null,
      data.name, data.description ?? null, data.location ?? null,
      data.latitude ?? null, data.longitude ?? null,
      data.gps_accuracy_m ?? null, data.gps_altitude_m ?? null,
      data.gps_captured_at ?? null, data.gps_capture_source ?? null,
      data.gps_capture_device ?? null,
      data.collection_date, data.sample_type || 'soil',
      data.status ?? 'collected', data.lab_status ?? null, data.processing_lab_id ?? null,
      data.lab_received_at ?? null, data.desktop_session_id ?? null,
      typeof data.version === 'number' ? data.version : 1,
      data.sync_status ?? 'local_only', data.last_synced_at ?? null,
      now, now
    );

    return { ...data, id, created_at: now, updated_at: now } as Sample;
  }

  getAll(userId: string, filters?: { organization_id?: string | null; farm_id?: string | null; project_id?: string | null }): Sample[] {
    let sql = 'SELECT * FROM samples WHERE user_id = ?';
    const params: any[] = [userId];

    if (filters?.organization_id) { sql += ' AND organization_id = ?'; params.push(filters.organization_id); }
    if (filters?.farm_id) { sql += ' AND farm_id = ?'; params.push(filters.farm_id); }
    if (filters?.project_id) { sql += ' AND project_id = ?'; params.push(filters.project_id); }

    sql += ' ORDER BY created_at DESC';
    return this.db.prepare(sql).all(...params) as Sample[];
  }

  getById(id: string): Sample | undefined {
    return this.db.prepare('SELECT * FROM samples WHERE id = ?').get(id) as Sample | undefined;
  }

  update(id: string, updates: Partial<Sample> & Record<string, any>): Sample | undefined {
    const existing = this.getById(id);
    if (!existing) return undefined;

    const now = nowISO();
    const version = (typeof existing.version === 'number' ? existing.version : 0) + 1;

    const fields: Record<string, string> = {
      name: 'name', description: 'description', location: 'location',
      latitude: 'latitude', longitude: 'longitude',
      gps_accuracy_m: 'gps_accuracy_m', gps_altitude_m: 'gps_altitude_m',
      gps_captured_at: 'gps_captured_at', gps_capture_source: 'gps_capture_source',
      gps_capture_device: 'gps_capture_device',
      collection_date: 'collection_date', sample_type: 'sample_type',
      status: 'status', lab_status: 'lab_status',
      processing_lab_id: 'processing_lab_id', lab_received_at: 'lab_received_at',
      desktop_session_id: 'desktop_session_id',
      organization_id: 'organization_id', farm_id: 'farm_id',
      project_id: 'project_id', field_id: 'field_id',
      plot_id: 'plot_id', facility_id: 'facility_id', bed_id: 'bed_id',
      planting_id: 'planting_id', pile_id: 'pile_id',
      site_id: 'site_id', device_id: 'device_id',
      sync_status: 'sync_status', last_synced_at: 'last_synced_at'
    };

    const setClauses: string[] = ['version = ?', 'updated_at = ?'];
    const params: any[] = [version, now];

    if (updates.sync_status === undefined) {
      setClauses.push('sync_status = ?');
      params.push('pending');
    }

    for (const [key, col] of Object.entries(fields)) {
      if (key in updates) {
        setClauses.push(`${col} = ?`);
        params.push(updates[key]);
      }
    }

    params.push(id);
    this.db.prepare(`UPDATE samples SET ${setClauses.join(', ')} WHERE id = ?`).run(...params);

    return this.getById(id);
  }

  remove(id: string): boolean {
    const result = this.db.prepare('DELETE FROM samples WHERE id = ?').run(id);
    return result.changes > 0;
  }

  upsert(rec: { id: string; version?: number | null; updatedAt: string; data: any }): void {
    const existing = this.getById(rec.id);
    const now = rec.updatedAt || nowISO();

    if (existing) {
      const stmt = this.db.prepare(`UPDATE samples SET
        user_id=?, organization_id=?, farm_id=?, project_id=?, field_id=?,
        plot_id=?, facility_id=?, bed_id=?, planting_id=?, pile_id=?,
        site_id=?, device_id=?, name=?, description=?, location=?,
        latitude=?, longitude=?, gps_accuracy_m=?, gps_altitude_m=?,
        gps_captured_at=?, gps_capture_source=?, gps_capture_device=?,
        collection_date=?, sample_type=?, status=?, lab_status=?, processing_lab_id=?,
        lab_received_at=?, desktop_session_id=?, version=?, sync_status=?,
        last_synced_at=?, updated_at=? WHERE id=?`);
      stmt.run(
        rec.data?.user_id || existing.user_id,
        rec.data?.organization_id ?? existing.organization_id ?? null,
        rec.data?.farm_id ?? existing.farm_id ?? null,
        rec.data?.project_id ?? existing.project_id ?? null,
        rec.data?.field_id ?? existing.field_id ?? null,
        rec.data?.plot_id ?? existing.plot_id ?? null,
        rec.data?.facility_id ?? (existing as any).facility_id ?? null,
        rec.data?.bed_id ?? (existing as any).bed_id ?? null,
        rec.data?.planting_id ?? (existing as any).planting_id ?? null,
        rec.data?.pile_id ?? (existing as any).pile_id ?? null,
        rec.data?.site_id ?? existing.site_id ?? null,
        rec.data?.device_id ?? existing.device_id ?? null,
        rec.data?.name || existing.name,
        rec.data?.description ?? existing.description ?? null,
        rec.data?.location || existing.location || null,
        rec.data?.latitude ?? existing.latitude ?? null,
        rec.data?.longitude ?? existing.longitude ?? null,
        rec.data?.gps_accuracy_m ?? existing.gps_accuracy_m ?? null,
        rec.data?.gps_altitude_m ?? existing.gps_altitude_m ?? null,
        rec.data?.gps_captured_at ?? existing.gps_captured_at ?? null,
        rec.data?.gps_capture_source ?? existing.gps_capture_source ?? null,
        rec.data?.gps_capture_device ?? existing.gps_capture_device ?? null,
        rec.data?.collection_date || existing.collection_date || now,
        rec.data?.sample_type || existing.sample_type || 'soil',
        rec.data?.status ?? existing.status ?? 'collected',
        rec.data?.lab_status ?? existing.lab_status ?? null,
        rec.data?.processing_lab_id ?? existing.processing_lab_id ?? null,
        rec.data?.lab_received_at ?? existing.lab_received_at ?? null,
        rec.data?.desktop_session_id ?? existing.desktop_session_id ?? null,
        typeof rec.version === 'number' ? rec.version : (existing.version ?? null),
        rec.data?.sync_status ?? existing.sync_status ?? null,
        rec.data?.last_synced_at ?? existing.last_synced_at ?? null,
        now, rec.id
      );
    } else {
      this.create({
        id: rec.id,
        user_id: rec.data?.user_id || 'sync',
        name: rec.data?.name || `Sample ${rec.id}`,
        description: rec.data?.description ?? null,
        location: rec.data?.location ?? null,
        latitude: rec.data?.latitude ?? null,
        longitude: rec.data?.longitude ?? null,
        gps_accuracy_m: rec.data?.gps_accuracy_m ?? null,
        gps_altitude_m: rec.data?.gps_altitude_m ?? null,
        gps_captured_at: rec.data?.gps_captured_at ?? null,
        gps_capture_source: rec.data?.gps_capture_source ?? null,
        gps_capture_device: rec.data?.gps_capture_device ?? null,
        collection_date: rec.data?.collection_date || now,
        sample_type: rec.data?.sample_type || 'soil',
        organization_id: rec.data?.organization_id ?? null,
        farm_id: rec.data?.farm_id ?? null,
        project_id: rec.data?.project_id ?? null,
        field_id: rec.data?.field_id ?? null,
        plot_id: rec.data?.plot_id ?? null,
        facility_id: rec.data?.facility_id ?? null,
        bed_id: rec.data?.bed_id ?? null,
        planting_id: rec.data?.planting_id ?? null,
        pile_id: rec.data?.pile_id ?? null,
        site_id: rec.data?.site_id ?? null,
        device_id: rec.data?.device_id ?? null,
        status: rec.data?.status ?? 'collected',
        lab_status: rec.data?.lab_status ?? null,
        processing_lab_id: rec.data?.processing_lab_id ?? null,
        lab_received_at: rec.data?.lab_received_at ?? null,
        desktop_session_id: rec.data?.desktop_session_id ?? null,
        version: typeof rec.version === 'number' ? rec.version : 1,
        sync_status: rec.data?.sync_status ?? null,
        last_synced_at: rec.data?.last_synced_at ?? null,
      } as any);
    }
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) as c FROM samples').get() as { c: number };
    return row?.c || 0;
  }
}
