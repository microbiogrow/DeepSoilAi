import Database from 'better-sqlite3';
import { MediaFile } from './types';
import { newId, nowISO } from './utils';

export class MediaRepository {
  constructor(private db: Database.Database) {}

  create(data: Omit<MediaFile, 'created_at' | 'updated_at'>): MediaFile {
    const now = nowISO();
    const id = (data as any).id || newId();

    this.db.prepare(`
      INSERT INTO media_files (id, filename, filePath, fileType, fileSize, timestamp, metadata,
        sampleId, slideId, gridPosition, depthLevel, mediaNumber, organisms, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(id, data.filename, data.filePath, data.fileType, data.fileSize, data.timestamp,
           data.metadata ? JSON.stringify(data.metadata) : null,
           data.sampleId, data.slideId, data.gridPosition,
           data.depthLevel, data.mediaNumber,
           data.organisms ? JSON.stringify(data.organisms) : null,
           now, now);

    return { ...data, id, created_at: now, updated_at: now } as MediaFile;
  }

  getById(id: string): MediaFile | undefined {
    return this.db.prepare('SELECT * FROM media_files WHERE id = ?').get(id) as MediaFile | undefined;
  }

  getByGridPosition(sampleId: string, slideId: string, gridPosition: string): MediaFile[] {
    return this.db.prepare(
      'SELECT * FROM media_files WHERE sampleId = ? AND slideId = ? AND gridPosition = ? ORDER BY depthLevel, mediaNumber'
    ).all(sampleId, slideId, gridPosition) as MediaFile[];
  }

  getBySlide(sampleId: string, slideId: string): MediaFile[] {
    return this.db.prepare(
      'SELECT * FROM media_files WHERE sampleId = ? AND slideId = ? ORDER BY gridPosition, depthLevel, mediaNumber'
    ).all(sampleId, slideId) as MediaFile[];
  }

  getRecent(limit: number = 10): MediaFile[] {
    return this.db.prepare(
      'SELECT * FROM media_files ORDER BY timestamp DESC, updated_at DESC LIMIT ?'
    ).all(limit) as MediaFile[];
  }

  /**
   * Persist cloud upload/link state on a local media row. Only known columns
   * are writable; unknown keys are ignored.
   */
  updateCloudState(
    id: string,
    patch: {
      cloud_bucket?: string | null;
      cloud_path?: string | null;
      cloud_media_id?: string | null;
      upload_status?: string | null;
      upload_error?: string | null;
      uploaded_at?: string | null;
    },
  ): void {
    const allowed = [
      'cloud_bucket',
      'cloud_path',
      'cloud_media_id',
      'upload_status',
      'upload_error',
      'uploaded_at',
    ] as const;

    const sets: string[] = [];
    const values: unknown[] = [];
    for (const key of allowed) {
      if (patch[key] !== undefined) {
        sets.push(`${key} = ?`);
        values.push(patch[key]);
      }
    }
    if (sets.length === 0) return;

    sets.push('updated_at = ?');
    values.push(nowISO());
    values.push(id);

    this.db.prepare(`UPDATE media_files SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  }

  deleteById(id: string): boolean {
    const result = this.db.prepare('DELETE FROM media_files WHERE id = ?').run(id);
    return result.changes > 0;
  }

  deleteByFilePath(filePath: string): number {
    const result = this.db.prepare('DELETE FROM media_files WHERE filePath = ?').run(filePath);
    return result.changes;
  }
}
