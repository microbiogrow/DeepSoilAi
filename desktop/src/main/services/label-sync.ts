/**
 * Desktop → cloud label sync.
 *
 * Local `organism_annotations` are the source of truth for what the operator
 * tagged. This service pushes them to `POST /api/v1/media/:mediaId/labels`
 * with a stable `external_ref`, so repeated saves update instead of creating
 * duplicates. If the media is not uploaded/linked yet, or the network is down,
 * annotations stay `pending` and are retried by `drainAnnotationLabelSync`.
 */
import type { DatabaseServiceInterface } from './database-interface.js';
import type { OrganismAnnotation } from './database/types.js';
import {
  buildMediaLabelPayload,
  type MediaLabelPayload,
} from './label-mapping.js';
import { buildCloudAuthHeaders } from '../cloud-upload.js';
import { resolveApiV1Base } from '../config.js';
import { resolveFarmKeyForSample, ensureMediaUploadQueued } from './media-upload-queue.js';

export interface LabelSyncResult {
  ok: boolean;
  queued?: boolean;
  skipped?: boolean;
  count: number;
  error?: string;
}

let draining = false;

async function postMediaLabels(
  mediaId: string,
  labels: MediaLabelPayload[],
  farmKey?: string,
): Promise<{ ok: boolean; error?: string }> {
  const base = resolveApiV1Base();
  const headers = {
    'Content-Type': 'application/json',
    ...buildCloudAuthHeaders(farmKey),
  };

  try {
    const resp = await fetch(`${base}/media/${encodeURIComponent(mediaId)}/labels`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ source: 'desktop_annotation', labels }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return { ok: false, error: `Label sync failed: ${resp.status} ${text.slice(0, 500)}` };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

async function listCloudLabels(
  mediaId: string,
  farmKey?: string,
): Promise<Array<{ id: string; source?: string; external_ref?: string | null }>> {
  const base = resolveApiV1Base();
  try {
    const resp = await fetch(`${base}/media/${encodeURIComponent(mediaId)}/labels`, {
      method: 'GET',
      headers: buildCloudAuthHeaders(farmKey),
      signal: AbortSignal.timeout(20_000),
    });
    if (!resp.ok) return [];
    const body = (await resp.json().catch(() => null)) as
      | { labels?: Array<{ id: string; source?: string; external_ref?: string | null }> }
      | null;
    return body?.labels ?? [];
  } catch {
    return [];
  }
}

async function deleteCloudLabel(
  mediaId: string,
  labelId: string,
  farmKey?: string,
): Promise<void> {
  const base = resolveApiV1Base();
  try {
    await fetch(
      `${base}/media/${encodeURIComponent(mediaId)}/labels/${encodeURIComponent(labelId)}`,
      {
        method: 'DELETE',
        headers: buildCloudAuthHeaders(farmKey),
        signal: AbortSignal.timeout(20_000),
      },
    );
  } catch {
    /* best-effort */
  }
}

/**
 * Remove cloud labels that originated from this device but no longer exist in
 * the local annotation set. Imported/metadata labels are left untouched.
 */
async function pruneRemovedDesktopLabels(
  mediaId: string,
  desiredRefs: Set<string>,
  farmKey?: string,
): Promise<void> {
  const cloud = await listCloudLabels(mediaId, farmKey);
  for (const label of cloud) {
    const source = label.source || '';
    if (source !== 'desktop_annotation' && source !== 'desktop_capture') continue;
    const ref = label.external_ref || '';
    if (!ref.startsWith('desktop:')) continue;
    if (!desiredRefs.has(ref)) {
      await deleteCloudLabel(mediaId, label.id, farmKey);
    }
  }
}

/**
 * Push the current annotations for one media to the cloud. Safe to call before
 * upload/link: it returns `queued` and leaves rows pending.
 */
export async function syncLabelsForMedia(
  db: DatabaseServiceInterface,
  mediaFileId: string,
): Promise<LabelSyncResult> {
  const media = await db.getMediaFile(mediaFileId);
  if (!media) return { ok: false, count: 0, error: 'media not found' };

  const annotations = await db.getOrganismsForMedia(mediaFileId);
  const labels = buildMediaLabelPayload(
    (annotations as any[]).map((a) => ({
      id: a.id,
      taxonId: a.taxon_id,
      name: a.name,
      confidence: a.confidence,
      tags: a.tags,
    })),
  );
  if (labels.length === 0) {
    if (media.cloud_media_id) {
      const farmKey = await resolveFarmKeyForSample(db, media.sampleId);
      await pruneRemovedDesktopLabels(media.cloud_media_id, new Set(), farmKey);
    }
    await db.markAnnotationsSynced(mediaFileId);
    return { ok: true, skipped: true, count: 0 };
  }

  if (!media.cloud_media_id) {
    // Queue (or re-queue) the media so the label push can follow the link.
    try {
      await ensureMediaUploadQueued(db, mediaFileId);
    } catch {
      /* best-effort; the media upload drainer also runs periodically */
    }
    await db.markAnnotationSyncError(mediaFileId, 'media not uploaded to cloud yet');
    // Not an error the user needs to act on; keep them queued.
    await db.resetAnnotationSync(mediaFileId);
    return { ok: true, queued: true, count: labels.length };
  }

  const farmKey = await resolveFarmKeyForSample(db, media.sampleId);
  const result = await postMediaLabels(media.cloud_media_id, labels, farmKey);

  if (result.ok) {
    const desiredRefs = new Set(
      labels.map((l) => l.external_ref).filter((ref): ref is string => Boolean(ref)),
    );
    await pruneRemovedDesktopLabels(media.cloud_media_id, desiredRefs, farmKey);
    await db.markAnnotationsSynced(mediaFileId);
    return { ok: true, count: labels.length };
  }

  await db.markAnnotationSyncError(mediaFileId, result.error || 'label sync failed');
  return { ok: false, count: labels.length, error: result.error };
}

/**
 * Save the full annotation set for a media and immediately attempt a cloud
 * sync. Repeated saves are idempotent: rows are upserted by id, removed rows
 * are deleted, and labels carry `desktop:<annotation id>` as external_ref.
 */
export async function saveAnnotationsForMedia(
  db: DatabaseServiceInterface,
  mediaFileId: string,
  items: Array<{
    id?: string;
    taxonId?: string;
    taxon_id?: string;
    name: string;
    confidence?: number;
    tags?: string[];
  }>,
): Promise<{ annotations: OrganismAnnotation[]; sync: LabelSyncResult }> {
  const saved = await db.replaceOrganismAnnotations(
    mediaFileId,
    items.map((item) => ({
      id: item.id,
      media_id: mediaFileId,
      taxon_id: item.taxonId || item.taxon_id || item.name,
      name: item.name,
      confidence: item.confidence,
      tags: item.tags,
    })),
  );

  const sync = await syncLabelsForMedia(db, mediaFileId);
  return { annotations: saved, sync };
}

/**
 * Retry pending/failed label pushes. Only media that already have a cloud id
 * are considered, so this stays quiet until the upload link lands.
 */
export async function drainAnnotationLabelSync(
  db: DatabaseServiceInterface,
  limit = 10,
): Promise<{ attempted: number; synced: number; failed: number; queued: number }> {
  const summary = { attempted: 0, synced: 0, failed: 0, queued: 0 };
  if (draining) return summary;
  draining = true;

  try {
    const mediaIds = await db.getMediaIdsPendingLabelSync(limit);
    for (const mediaId of mediaIds) {
      summary.attempted += 1;
      const result = await syncLabelsForMedia(db, mediaId);
      if (result.queued) summary.queued += 1;
      else if (result.ok) summary.synced += 1;
      else summary.failed += 1;
    }
  } finally {
    draining = false;
  }

  return summary;
}
