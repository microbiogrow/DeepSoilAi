import Database from 'better-sqlite3';
import { Frame } from './types';
import { newId, nowISO } from './utils';

export class FramesRepository {
  constructor(private db: Database.Database) {}

  create(data: Omit<Frame, 'created_at' | 'updated_at'>): Frame {
    const now = nowISO();
    const id = (data as any).id || newId();

    this.db.prepare(`
      INSERT INTO frames (id, slide_id, gridPosition, depth_level, image_number, file_path, file_type, metadata, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)
    `).run(id, data.slide_id, data.gridPosition, data.depth_level, data.image_number,
           data.file_path, data.file_type, data.metadata ?? null, now, now);

    return { ...data, id, created_at: now, updated_at: now } as Frame;
  }

  getBySlideId(slideId: string): Frame[] {
    return this.db.prepare(
      'SELECT * FROM frames WHERE slide_id = ? ORDER BY gridPosition, depth_level, image_number'
    ).all(slideId) as Frame[];
  }

  getById(id: string): Frame | undefined {
    return this.db.prepare('SELECT * FROM frames WHERE id = ?').get(id) as Frame | undefined;
  }
}
