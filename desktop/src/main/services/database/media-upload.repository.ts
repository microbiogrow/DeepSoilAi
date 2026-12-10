import Database from 'better-sqlite3';
import { MediaUploadOutboxEntry } from './types';
import { nowISO } from './utils';

export interface MediaUploadEnqueueInput {
  media_file_id: string;
  local_file_path: string;
  filename: string;
  file_size: number;
  bucket: string;
  cloud_path: string;
  sample_id?: string | null;
  slide_id?: string | null;
  grid_position?: string | null;
  depth_level?: number | null;
  media_number?: number | null;
  metadata_json?: string | null;
  checksum?: string | null;
}

/**
 * Durable queue for media uploads. Rows survive restarts; `drain` retries with
 * exponential backoff until the media is uploaded and linked (or the retry cap
 * is reached).
 */
export class MediaUploadRepository {
  constructor(private db: Database.Database) {}

  enqueue(input: MediaUploadEnqueueInput): MediaUploadOutboxEntry {
    const now = nowISO();

    this.db.prepare(`
      INSERT INTO media_upload_outbox (
        media_file_id, local_file_path, filename, file_size, checksum, bucket, cloud_path,
        sample_id, slide_id, grid_position, depth_level, media_number, metadata_json,
        status, retry_count, last_error, last_attempt_at, next_attempt_at, cloud_media_id,
        created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',0,NULL,NULL,NULL,NULL,?,?)
      ON CONFLICT(media_file_id) DO UPDATE SET
        local_file_path = excluded.local_file_path,
        filename = excluded.filename,
        file_size = excluded.file_size,
        checksum = excluded.checksum,
        bucket = excluded.bucket,
        cloud_path = excluded.cloud_path,
        sample_id = excluded.sample_id,
        slide_id = excluded.slide_id,
        grid_position = excluded.grid_position,
        depth_level = excluded.depth_level,
        media_number = excluded.media_number,
        metadata_json = excluded.metadata_json,
        status = CASE WHEN media_upload_outbox.status = 'synced' THEN 'synced' ELSE 'pending' END,
        retry_count = CASE WHEN media_upload_outbox.status = 'synced' THEN media_upload_outbox.retry_count ELSE 0 END,
        last_error = CASE WHEN media_upload_outbox.status = 'synced' THEN media_upload_outbox.last_error ELSE NULL END,
        next_attempt_at = CASE WHEN media_upload_outbox.status = 'synced' THEN media_upload_outbox.next_attempt_at ELSE NULL END,
        updated_at = excluded.updated_at
    `).run(
      input.media_file_id,
      input.local_file_path,
      input.filename,
      input.file_size,
      input.checksum ?? null,
      input.bucket,
      input.cloud_path,
      input.sample_id ?? null,
      input.slide_id ?? null,
      input.grid_position ?? null,
      input.depth_level ?? null,
      input.media_number ?? null,
      input.metadata_json ?? null,
      now,
      now,
    );

    return this.getByMediaFileId(input.media_file_id) as MediaUploadOutboxEntry;
  }

  getByMediaFileId(mediaFileId: string): MediaUploadOutboxEntry | undefined {
    return this.db
      .prepare('SELECT * FROM media_upload_outbox WHERE media_file_id = ?')
      .get(mediaFileId) as MediaUploadOutboxEntry | undefined;
  }

  list(status?: string, limit = 200): MediaUploadOutboxEntry[] {
    if (status) {
      return this.db
        .prepare('SELECT * FROM media_upload_outbox WHERE status = ? ORDER BY id ASC LIMIT ?')
        .all(status, limit) as MediaUploadOutboxEntry[];
    }
    return this.db
      .prepare('SELECT * FROM media_upload_outbox ORDER BY id ASC LIMIT ?')
      .all(limit) as MediaUploadOutboxEntry[];
  }

  /**
   * Atomically claim up to `limit` eligible rows. Rows currently uploading or
   * waiting on backoff are skipped.
   */
  claimBatch(limit: number, maxRetries: number, now = nowISO()): MediaUploadOutboxEntry[] {
    const claim = this.db.transaction(() => {
      const rows = this.db
        .prepare(`
          SELECT * FROM media_upload_outbox
          WHERE status IN ('pending','failed')
            AND retry_count < ?
            AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
          ORDER BY id ASC
          LIMIT ?
        `)
        .all(maxRetries, now, limit) as MediaUploadOutboxEntry[];

      const update = this.db.prepare(`
        UPDATE media_upload_outbox
        SET status = 'uploading', last_attempt_at = ?, updated_at = ?
        WHERE id = ? AND status IN ('pending','failed')
      `);

      const claimed: MediaUploadOutboxEntry[] = [];
      for (const row of rows) {
        const result = update.run(now, now, row.id);
        if (result.changes > 0) claimed.push({ ...row, status: 'uploading', last_attempt_at: now });
      }
      return claimed;
    });

    return claim() as MediaUploadOutboxEntry[];
  }

  markSynced(id: number, cloudMediaId: string | null): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE media_upload_outbox
        SET status = 'synced', cloud_media_id = ?, last_error = NULL,
            next_attempt_at = NULL, updated_at = ?
        WHERE id = ?
      `)
      .run(cloudMediaId, now, id);
  }

  /**
   * Record a failed attempt. The caller supplies the next backoff timestamp;
   * once the retry cap is reached the row is parked as `failed`.
   */
  markFailure(id: number, error: string, maxRetries: number, nextAttemptAt: string): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE media_upload_outbox
        SET retry_count = retry_count + 1,
            status = CASE WHEN retry_count + 1 >= ? THEN 'failed' ELSE 'pending' END,
            last_error = ?,
            next_attempt_at = CASE WHEN retry_count + 1 >= ? THEN NULL ELSE ? END,
            updated_at = ?
        WHERE id = ?
      `)
      .run(maxRetries, error.slice(0, 2000), maxRetries, nextAttemptAt, now, id);
  }

  /** Clear a parked row so it can be retried immediately. */
  reset(id: number): void {
    const now = nowISO();
    this.db
      .prepare(`
        UPDATE media_upload_outbox
        SET status = 'pending', retry_count = 0, last_error = NULL,
            next_attempt_at = NULL, updated_at = ?
        WHERE id = ?
      `)
      .run(now, id);
  }

  purgeSynced(olderThanIso: string): number {
    return this.db
      .prepare("DELETE FROM media_upload_outbox WHERE status = 'synced' AND updated_at < ?")
      .run(olderThanIso).changes;
  }
}
