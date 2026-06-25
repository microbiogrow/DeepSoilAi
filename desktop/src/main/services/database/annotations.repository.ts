import Database from 'better-sqlite3';
import { OrganismAnnotation } from './types';
import { nowISO } from './utils';

export class AnnotationsRepository {
  constructor(private db: Database.Database) {}

  create(data: {
    id?: string; media_id: string; taxon_id: string; name: string;
    confidence?: number; tags?: string[];
  }): OrganismAnnotation {
    const now = nowISO();
    const id = data.id || `org-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    this.db.prepare(`
      INSERT INTO organism_annotations (id, media_id, taxon_id, name, confidence, tags, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(id, data.media_id, data.taxon_id, data.name,
           data.confidence ?? null, data.tags ? JSON.stringify(data.tags) : null,
           now, now);

    return { id, media_id: data.media_id, taxon_id: data.taxon_id, name: data.name,
             confidence: data.confidence, tags: data.tags,
             created_at: now, updated_at: now };
  }

  getByMediaId(mediaId: string): OrganismAnnotation[] {
    const rows = this.db.prepare(
      'SELECT * FROM organism_annotations WHERE media_id = ? ORDER BY created_at DESC'
    ).all(mediaId) as any[];

    return rows.map((r) => ({
      id: r.id, media_id: r.media_id, taxon_id: r.taxon_id, name: r.name,
      confidence: r.confidence ?? undefined, tags: r.tags ? JSON.parse(r.tags) : undefined,
      created_at: r.created_at, updated_at: r.updated_at
    }));
  }
}
