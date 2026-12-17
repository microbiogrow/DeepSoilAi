import Database from 'better-sqlite3';
import { Slide } from './types';
import { newId, nowISO } from './utils';

export class SlidesRepository {
  constructor(private db: Database.Database) {}

  create(data: Omit<Slide, 'created_at' | 'updated_at' | 'id'>): Slide {
    const now = nowISO();
    const id = newId();
    const version = typeof (data as any).version === 'number' ? (data as any).version : 1;

    this.db.prepare(`
      INSERT INTO slides (id, sample_id, name, slide_number, description, dilution_id, version, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?)
    `).run(id, data.sample_id, data.name, data.slide_number, data.description ?? null, data.dilution_id ?? null, version, now, now);

    return { id, ...data, dilution_id: data.dilution_id ?? null, version, created_at: now, updated_at: now } as Slide;
  }

  getBySampleId(sampleId: string): Slide[] {
    return this.db.prepare('SELECT * FROM slides WHERE sample_id = ? ORDER BY slide_number ASC')
      .all(sampleId) as Slide[];
  }

  getById(id: string): Slide | undefined {
    return this.db.prepare('SELECT * FROM slides WHERE id = ?').get(id) as Slide | undefined;
  }

  update(id: string, updates: Partial<Slide>): Slide | undefined {
    const existing = this.getById(id);
    if (!existing) return undefined;

    const now = nowISO();
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
    if (updates.description !== undefined) { fields.push('description = ?'); values.push(updates.description); }
    if (updates.slide_number !== undefined) { fields.push('slide_number = ?'); values.push(updates.slide_number); }
    if (updates.dilution_id !== undefined) { fields.push('dilution_id = ?'); values.push(updates.dilution_id); }

    const version = updates.version ?? ((typeof existing.version === 'number' ? existing.version : 0) + 1);
    fields.push('version = ?'); values.push(version);
    fields.push('updated_at = ?'); values.push(now);
    values.push(id);

    this.db.prepare(`UPDATE slides SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    return this.getById(id);
  }

  remove(id: string): boolean {
    return this.db.prepare('DELETE FROM slides WHERE id = ?').run(id).changes > 0;
  }

  upsert(rec: { id: string; version?: number | null; updatedAt: string; data: any }): void {
    const existing = this.getById(rec.id);
    const now = rec.updatedAt || nowISO();
    const sampleId = rec.data?.sample_id || existing?.sample_id;
    if (!sampleId) return;

    if (existing) {
      this.db.prepare(`UPDATE slides SET sample_id=?, name=?, slide_number=?, description=?, dilution_id=?, version=?, updated_at=? WHERE id=?`)
        .run(sampleId, rec.data?.name || existing.name, rec.data?.slide_number ?? existing.slide_number,
             rec.data?.description ?? existing.description ?? null,
             rec.data?.dilution_id ?? existing.dilution_id ?? null,
             typeof rec.version === 'number' ? rec.version : existing.version, now, rec.id);
    } else {
      this.create({
        sample_id: sampleId,
        name: rec.data?.name || `Slide ${rec.id}`,
        slide_number: rec.data?.slide_number ?? 1,
        description: rec.data?.description ?? null,
        dilution_id: rec.data?.dilution_id ?? null,
        version: typeof rec.version === 'number' ? rec.version : 1
      } as any);
    }
  }
}
