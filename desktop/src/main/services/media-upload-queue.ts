/**
 * Durable media upload/link queue.
 *
 * Captures write a row to `media_upload_outbox` immediately and return; the
 * drainer uploads and links when the network is available, persisting the
 * cloud media id back onto the local media row. This replaces the previous
 * fire-and-forget upload that lost failures on app quit.
 */
import type { DatabaseServiceInterface } from './database-interface.js';
import type { MediaFile, MediaUploadOutboxEntry } from './database/types.js';
import { performCloudUpload, linkUploadedMedia, detectMimeType, buildCloudMediaPath } from '../cloud-upload.js';
import { resolveMediaBucket } from '../config.js';
import * as FarmConnections from './farmConnections.js';
import { MEDIA_UPLOAD_MAX_RETRIES, nextUploadAttemptAt } from './upload-policy.js';

export interface DrainResult {
  claimed: number;
  synced: number;
  failed: number;
}

let draining = false;

export async function resolveFarmKeyForSample(
  db: DatabaseServiceInterface,
  sampleId: string | null,
): Promise<string | undefined> {
  if (!sampleId) return undefined;
  try {
    const sample = await db.getSample(sampleId);
    const farmId = (sample as any)?.farm_id as string | undefined;
    if (farmId) {
      const conn = FarmConnections.getConnectionByOwner(farmId);
      if (conn) return conn.apiKey;
    }
  } catch {
    /* best-effort */
  }
  return undefined;
}

/**
 * Persist an upload job and mark the media row queued. Safe to call repeatedly
 * for the same media file.
 */
export async function enqueueMediaUpload(
  db: DatabaseServiceInterface,
  media: MediaFile,
  opts: { bucket?: string; cloudPath: string; metadata?: unknown },
): Promise<MediaUploadOutboxEntry> {
  const bucket = opts.bucket || resolveMediaBucket();
  const metadataJson =
    opts.metadata !== undefined
      ? JSON.stringify(opts.metadata)
      : media.metadata
        ? JSON.stringify(media.metadata)
        : null;

  const entry = await db.enqueueMediaUpload({
    media_file_id: media.id,
    local_file_path: media.filePath,
    filename: media.filename,
    file_size: media.fileSize,
    bucket,
    cloud_path: opts.cloudPath,
    sample_id: media.sampleId,
    slide_id: media.slideId,
    grid_position: media.gridPosition,
    depth_level: media.depthLevel,
    media_number: media.mediaNumber,
    metadata_json: metadataJson,
  });

  await db.updateMediaCloudState(media.id, {
    cloud_bucket: bucket,
    cloud_path: opts.cloudPath,
    upload_status: 'queued',
    upload_error: null,
  });

  return entry;
}

async function processEntry(
  db: DatabaseServiceInterface,
  entry: MediaUploadOutboxEntry,
): Promise<{ ok: boolean; cloudMediaId: string | null; error?: string }> {
  const farmKey = await resolveFarmKeyForSample(db, entry.sample_id);

  const upload = await performCloudUpload(
    entry.bucket,
    entry.cloud_path,
    entry.local_file_path,
    farmKey,
  );

  if (!upload.ok) {
    return { ok: false, cloudMediaId: null, error: upload.error || 'upload failed' };
  }

  const metadata = entry.metadata_json ? safeJson(entry.metadata_json) : undefined;
  const link = await linkUploadedMedia({
    bucket: entry.bucket,
    path: upload.path || entry.cloud_path,
    mime: detectMimeType(entry.local_file_path),
    size: entry.file_size,
    metadata,
    entityType: 'slide',
    entityId: entry.slide_id || undefined,
    sampleId: entry.sample_id,
    slideId: entry.slide_id,
    gridPosition: entry.grid_position,
    depthLevel: entry.depth_level,
    mediaNumber: entry.media_number,
    farmKey,
  });

  if (!link.ok) {
    return { ok: false, cloudMediaId: null, error: link.error || 'link failed' };
  }

  return { ok: true, cloudMediaId: link.mediaId ?? null };
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * Drain up to `limit` queued uploads. Returns counts so callers can report
 * progress; never throws for a single media failure.
 */
export async function drainMediaUploadOutbox(
  db: DatabaseServiceInterface,
  opts: { limit?: number; onLinked?: (mediaFileId: string, cloudMediaId: string | null) => void } = {},
): Promise<DrainResult> {
  const limit = opts.limit ?? 5;
  const result: DrainResult = { claimed: 0, synced: 0, failed: 0 };

  if (draining) return result;
  draining = true;

  try {
    const batch = await db.claimMediaUploadBatch(limit, MEDIA_UPLOAD_MAX_RETRIES);
    result.claimed = batch.length;

    for (const entry of batch) {
      let outcome: { ok: boolean; cloudMediaId: string | null; error?: string };
      try {
        outcome = await processEntry(db, entry);
      } catch (error) {
        outcome = { ok: false, cloudMediaId: null, error: (error as Error).message };
      }

      if (outcome.ok) {
        await db.markMediaUploadSynced(entry.id, outcome.cloudMediaId);
        await db.updateMediaCloudState(entry.media_file_id, {
          cloud_bucket: entry.bucket,
          cloud_path: entry.cloud_path,
          cloud_media_id: outcome.cloudMediaId,
          upload_status: 'linked',
          upload_error: null,
          uploaded_at: new Date().toISOString(),
        });
        result.synced += 1;
        opts.onLinked?.(entry.media_file_id, outcome.cloudMediaId);
      } else {
        await db.markMediaUploadFailure(
          entry.id,
          outcome.error || 'unknown upload error',
          MEDIA_UPLOAD_MAX_RETRIES,
          nextUploadAttemptAt(entry.retry_count),
        );
        await db.updateMediaCloudState(entry.media_file_id, {
          upload_status: entry.retry_count + 1 >= MEDIA_UPLOAD_MAX_RETRIES ? 'failed' : 'queued',
          upload_error: outcome.error || 'unknown upload error',
        });
        result.failed += 1;
      }
    }
  } finally {
    draining = false;
  }

  return result;
}

/** Force a parked/failed upload back to pending and drain immediately. */
export async function retryMediaUpload(
  db: DatabaseServiceInterface,
  mediaFileId: string,
): Promise<DrainResult> {
  const entry = await db.getMediaUploadOutbox(mediaFileId);
  if (entry) await db.resetMediaUpload(entry.id);
  return drainMediaUploadOutbox(db, { limit: 1 });
}

/**
 * Ensure a media file has an upload job. Used when annotations are saved on a
 * media that was captured before the durable queue existed. Returns false only
 * when the media row cannot be found.
 */
export async function ensureMediaUploadQueued(
  db: DatabaseServiceInterface,
  mediaFileId: string,
): Promise<boolean> {
  const media = await db.getMediaFile(mediaFileId);
  if (!media) return false;

  if (media.cloud_media_id) return true;

  const existing = await db.getMediaUploadOutbox(mediaFileId);
  if (existing && ['pending', 'uploading', 'synced'].includes(existing.status)) {
    return true;
  }

  let ownerUserId: string | null = null;
  try {
    const sample = await db.getSample(media.sampleId);
    ownerUserId = ((sample as any)?.user_id as string | undefined) ?? null;
  } catch {
    /* best-effort */
  }

  const bucket = resolveMediaBucket();
  const cloudPath = buildCloudMediaPath(
    {
      filename: media.filename,
      sampleId: media.sampleId,
      slideId: media.slideId,
      gridPosition: media.gridPosition,
      depthLevel: media.depthLevel,
    },
    ownerUserId,
  );

  await enqueueMediaUpload(db, media, { bucket, cloudPath, metadata: media.metadata });
  return true;
}

export function isUploadDrainRunning(): boolean {
  return draining;
}
