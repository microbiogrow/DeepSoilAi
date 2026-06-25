import Database from 'better-sqlite3';
import { SlideDefaults } from './types';
import { nowISO } from './utils';

export class SlideDefaultsRepository {
  constructor(private db: Database.Database) {}

  upsert(slideId: string, settings: {
    objective?: string; total_mag?: number; camera_resolution?: string; notes?: string;
    eyepiece_factor?: string; camera_model?: string; microscope_model?: string;
  }): SlideDefaults {
    const now = nowISO();
    const id = `sdef-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    this.db.prepare(`
      INSERT INTO slide_defaults (id, slide_id, objective, total_mag, camera_resolution,
        notes, eyepiece_factor, camera_model, microscope_model, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(slide_id) DO UPDATE SET
        objective=excluded.objective, total_mag=excluded.total_mag,
        camera_resolution=excluded.camera_resolution, notes=excluded.notes,
        eyepiece_factor=excluded.eyepiece_factor, camera_model=excluded.camera_model,
        microscope_model=excluded.microscope_model, updated_at=excluded.updated_at
    `).run(id, slideId, settings.objective ?? null, settings.total_mag ?? null,
           settings.camera_resolution ?? null, settings.notes ?? null,
           settings.eyepiece_factor ?? null, settings.camera_model ?? null,
           settings.microscope_model ?? null, now, now);

    return { id, slide_id: slideId, ...settings, created_at: now, updated_at: now };
  }

  getBySlideId(slideId: string): SlideDefaults | undefined {
    const row = this.db.prepare('SELECT * FROM slide_defaults WHERE slide_id = ? LIMIT 1')
      .get(slideId) as any;
    if (!row) return undefined;
    return {
      id: row.id, slide_id: row.slide_id,
      objective: row.objective ?? undefined, total_mag: row.total_mag ?? undefined,
      camera_resolution: row.camera_resolution ?? undefined, notes: row.notes ?? undefined,
      eyepiece_factor: row.eyepiece_factor ?? undefined,
      camera_model: row.camera_model ?? undefined,
      microscope_model: row.microscope_model ?? undefined,
      created_at: row.created_at, updated_at: row.updated_at
    };
  }
}
