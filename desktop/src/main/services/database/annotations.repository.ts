import Database from 'better-sqlite3';
import { OrganismAnnotation } from './types';
import { nowISO } from './utils';

export interface AnnotationWriteInput {
  id?: string;
  media_id: string;
  taxon_id: string;
  name: string;
  confidence?: number;
  tags?: string[];
}

function rowToAnnotation(r: any): OrganismAnnotation {
  return {
    id: r.id,
    media_id: r.media_id,
    taxon_id: r.taxon_id,
    name: r.name,
    confidence: r.confidence ?? undefined,
    tags: r.tags ? JSON.parse(r.tags) : undefined,
    sync_status: r.sync_status ?? undefined,
    sync_error: r.sync_error ?? undefined,
    synced_at: r.synced_at ?? undefined,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export class AnnotationsRepository {
  constructor(private db: Database.Database) {}

  private newAnnotationId(): string {
    return `org-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Insert or update one annotation by id. Existing rows keep created_at; every
   * write is marked pending so the label syncer retries it.
   */
  upsert(data: AnnotationWriteInput): OrganismAnnotation {
    const now = nowISO();
    const id = data.id || this.newAnnotationId();

    this.db.prepare(`
      INSERT INTO organism_annotations
        (id, media_id, taxon_id, name, confidence, tags, sync_status, sync_error, synced_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,'pending',NULL,NULL,?,?)
      ON CONFLICT(id) DO UPDATE SET
        media_id = excluded.media_id,
        taxon_id = excluded.taxon_id,
        name = excluded.name,
        confidence = excluded.confidence,
        tags = excluded.tags,
        sync_status = 'pending',
        sync_error = NULL,
        updated_at = excluded.updated_at
    `).run(
      id,
      data.media_id,
      data.taxon_id,
      data.name,
      data.confidence ?? null,
      data.tags ? JSON.stringify(data.tags) : null,
      now,
      now,
    );

    return {
      id,
      media_id: data.media_id,
      taxon_id: data.taxon_id,
      name: data.name,
      confidence: data.confidence,
      tags: data.tags,
      sync_status: 'pending',
      created_at: now,
      updated_at: now,
    };
  }

  /** Back-compat name used by older callers. */
  create(data: AnnotationWriteInput): OrganismAnnotation {
    return this.upsert(data);
  }

  /**
   * Replace the full annotation set for one media. New/changed rows are
   * upserted; rows the user removed are deleted. This is what "Save All"
   * should call so repeated saves do not duplicate annotations.
   */
  replaceForMedia(mediaId: string, items: AnnotationWriteInput[]): OrganismAnnotation[] {
    const tx = this.db.transaction((rows: AnnotationWriteInput[]) => {
      const keepIds: string[] = [];

      for (const item of rows) {
        const saved = this.upsert({ ...item, media_id: mediaId });
        keepIds.push(saved.id);
      }

      if (keepIds.length === 0) {
        this.db.prepare('DELETE FROM organism_annotations WHERE media_id = ?').run(mediaId);
      } else {
        const placeholders = keepIds.map(() => '?').join(',');
        this.db
          .prepare(
            `DELETE FROM organism_annotations WHERE media_id = ? AND id NOT IN (${placeholders})`,
          )
          .run(mediaId, ...keepIds);
      }
    });

    tx(items);
    return this.getByMediaId(mediaId);
  }

  getByMediaId(mediaId: string): OrganismAnnotation[] {
    const rows = this.db
      .prepare('SELECT * FROM organism_annotations WHERE media_id = ? ORDER BY created_at ASC, id ASC')
      .all(mediaId) as any[];

    return rows.map(rowToAnnotation);
  }

  getById(id: string): OrganismAnnotation | undefined {
    const row = this.db.prepare('SELECT * FROM organism_annotations WHERE id = ?').get(id) as any;
    return row ? rowToAnnotation(row) : undefined;
  }

  /**
   * Media ids that still have annotations awaiting cloud sync. Only returns
   * media that already have a cloud id, so the caller does not retry forever
   * before upload/link completes.
   */
  getMediaIdsPendingCloudSync(limit = 25): string[] {
    const rows = this.db
      .prepare(`
        SELECT DISTINCT a.media_id
        FROM organism_annotations a
        JOIN media_files m ON m.id = a.media_id
        WHERE a.sync_status IN ('pending','failed')
          AND m.cloud_media_id IS NOT NULL
          AND m.cloud_media_id <> ''
        LIMIT ?
      `)
      .all(limit) as Array<{ media_id: string }>;

    return rows.map((r) => r.media_id);
  }

  markSyncedForMedia(mediaId: string): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE organism_annotations
        SET sync_status = 'synced', sync_error = NULL, synced_at = ?, updated_at = ?
        WHERE media_id = ?
      `)
      .run(now, now, mediaId);
  }

  markSyncErrorForMedia(mediaId: string, error: string): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE organism_annotations
        SET sync_status = 'failed', sync_error = ?, updated_at = ?
        WHERE media_id = ?
      `)
      .run(error.slice(0, 1000), now, mediaId);
  }

  resetSyncForMedia(mediaId: string): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE organism_annotations
        SET sync_status = 'pending', sync_error = NULL, updated_at = ?
        WHERE media_id = ?
      `)
      .run(now, mediaId);
  }

  deleteById(id: string): boolean {
    return this.db.prepare('DELETE FROM organism_annotations WHERE id = ?').run(id).changes > 0;
  }
}
