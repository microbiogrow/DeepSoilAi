import Database from 'better-sqlite3';
import { MicroscopeSettings } from './types';
import { nowISO } from './utils';

export class MicroscopeSettingsRepository {
  constructor(private db: Database.Database) {}

  upsert(settings: {
    id?: string; media_id: string; objective?: string; tube_mag?: number;
    total_mag?: number; exposure_ms?: number; gain?: number;
    white_balance?: string; illumination?: string; notes?: string;
  }): MicroscopeSettings {
    const now = nowISO();
    const id = settings.id || `mic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    this.db.prepare(`
      INSERT INTO microscope_settings (id, media_id, objective, tube_mag, total_mag,
        exposure_ms, gain, white_balance, illumination, notes, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(media_id) DO UPDATE SET
        objective=excluded.objective, tube_mag=excluded.tube_mag, total_mag=excluded.total_mag,
        exposure_ms=excluded.exposure_ms, gain=excluded.gain,
        white_balance=excluded.white_balance, illumination=excluded.illumination,
        notes=excluded.notes, updated_at=excluded.updated_at
    `).run(id, settings.media_id, settings.objective ?? null, settings.tube_mag ?? null,
           settings.total_mag ?? null, settings.exposure_ms ?? null, settings.gain ?? null,
           settings.white_balance ?? null, settings.illumination ?? null,
           settings.notes ?? null, now, now);

    return { id, ...settings, created_at: now, updated_at: now } as MicroscopeSettings;
  }

  getByMediaId(mediaId: string): MicroscopeSettings | undefined {
    const row = this.db.prepare('SELECT * FROM microscope_settings WHERE media_id = ? LIMIT 1')
      .get(mediaId) as any;
    if (!row) return undefined;
    return {
      id: row.id, media_id: row.media_id,
      objective: row.objective ?? undefined, tube_mag: row.tube_mag ?? undefined,
      total_mag: row.total_mag ?? undefined, exposure_ms: row.exposure_ms ?? undefined,
      gain: row.gain ?? undefined, white_balance: row.white_balance ?? undefined,
      illumination: row.illumination ?? undefined, notes: row.notes ?? undefined,
      created_at: row.created_at, updated_at: row.updated_at
    };
  }
}
