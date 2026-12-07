/**
 * Cloud Sync Service
 * Handles upload and linking of media files to cloud storage
 * Shared between camera.ts and index.ts to ensure consistent upload behavior
 */

import * as fs from 'fs';
import * as crypto from 'crypto';
import * as path from 'path';

let API_BASE: string = '';
let API_KEY: string | null = null;
let AUTH_TOKEN: string | null = null;

function authModesInOrder(): Array<'apiKey' | 'bearer' | 'none'> {
  const modes: Array<'apiKey' | 'bearer' | 'none'> = [];
  if (API_KEY) modes.push('apiKey');
  if (AUTH_TOKEN) modes.push('bearer');
  if (modes.length === 0) modes.push('none');
  return modes;
}

function buildAuthHeaders(mode: 'apiKey' | 'bearer' | 'none'): Record<string, string> {
  if (mode === 'apiKey' && API_KEY) {
    return {
      'X-API-Key': API_KEY,
      Authorization: `ApiKey ${API_KEY}`,
    };
  }
  if (mode === 'bearer' && AUTH_TOKEN) {
    return {
      Authorization: `Bearer ${AUTH_TOKEN}`,
    };
  }
  return {};
}

function isAuthFailureStatus(status: number): boolean {
  return status === 401 || status === 403;
}

/**
 * Initialize cloud sync with current auth state
 */
export function initCloudSync(config: {
  apiBase: string;
  apiKey?: string | null;
  authToken?: string | null;
}) {
  API_BASE = config.apiBase.replace(/\/$/, '');
  API_KEY = config.apiKey || null;
  AUTH_TOKEN = config.authToken || null;
}

/**
 * Update auth token at runtime
 */
export function updateAuthToken(token: string | null) {
  AUTH_TOKEN = token;
}

export function updateApiKey(apiKey: string | null) {
  API_KEY = apiKey;
}

function isUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/**
 * Detect MIME type from file extension
 */
function detectMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.tiff': 'image/tiff',
    '.tif': 'image/tiff',
    '.bmp': 'image/bmp',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.webm': 'video/webm',
  };
  return mimeMap[ext] || 'application/octet-stream';
}

/**
 * Build a multipart body for the server-side upload proxy.
 * Node's `FormData` coerces non-Blob values to strings, so a `ReadStream`
 * would upload the literal text "[object Object]".
 */
async function buildUploadProxyForm(fields: Record<string, string>, filePath: string): Promise<any> {
  const FormDataCtor = (global as any).FormData;
  const BlobCtor = (global as any).Blob;
  if (!FormDataCtor || !BlobCtor) throw new Error('FormData/Blob unavailable in this runtime');
  const form = new FormDataCtor();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  const bytes = await fs.promises.readFile(filePath);
  form.append('file', new BlobCtor([bytes], { type: detectMimeType(filePath) }), path.basename(filePath));
  return form;
}

/**
 * Upload file to cloud storage
 */
export async function uploadMediaToCloud(params: {
  bucket: string;
  destPath: string;
  filePath: string;
}): Promise<{ ok: boolean; path?: string; error?: string }> {
  const { bucket, destPath, filePath } = params;

  try {
    const fileStat = await fs.promises.stat(filePath);
    const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
    let lastError = 'Upload failed: no valid auth mode';

    for (const mode of authModesInOrder()) {
      const authHeaders = buildAuthHeaders(mode);

      const presignedResp = await fetch(`${API_BASE}/storage/presigned-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          bucket,
          path: destPath,
          expected_size_bytes: expectedSizeBytes,
        }),
      });

      if (!presignedResp.ok) {
        if (isAuthFailureStatus(presignedResp.status) && mode !== authModesInOrder().slice(-1)[0]) {
          const text = await presignedResp.text().catch(() => '');
          lastError = `Presigned auth failed (${mode}): ${presignedResp.status} ${text}`;
          continue;
        }

        // Fallback to proxy upload for non-auth failures or last auth mode
        try {
          const fd = await buildUploadProxyForm({ bucket, path: destPath }, filePath);

          const proxyResp = await fetch(`${API_BASE}/storage/upload`, {
            method: 'POST',
            headers: authHeaders,
            body: fd,
          });

          if (!proxyResp.ok) {
            const pt = await proxyResp.text().catch(() => '');
            lastError = `Proxy upload failed (${mode}): ${proxyResp.status} ${pt}`;
            if (isAuthFailureStatus(proxyResp.status) && mode !== authModesInOrder().slice(-1)[0]) {
              continue;
            }
            return { ok: false, error: lastError };
          }

          const body = await proxyResp.json().catch(() => ({ path: destPath }));
          return { ok: true, path: body?.path || destPath };
        } catch (err) {
          lastError = `Upload failed (${mode}): ${(err as Error).message}`;
          if (mode !== authModesInOrder().slice(-1)[0]) {
            continue;
          }
          return { ok: false, error: lastError };
        }
      }

      const presigned = (await presignedResp.json().catch(() => null)) as
        | { url?: string; token?: string }
        | null;
      const token = presigned?.token || '';
      const signedUrl = presigned?.url || '';

      if (signedUrl && token) {
        const fileBuffer = await fs.promises.readFile(filePath);
        const bodyBytes = new Uint8Array(fileBuffer);
        const contentType = detectMimeType(filePath);

        const directResp = await fetch(signedUrl, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': contentType,
          },
          body: bodyBytes,
        });

        if (directResp.ok) {
          return { ok: true, path: destPath };
        }

        const text = await directResp.text().catch(() => '');
        lastError = `Direct upload failed (${mode}): ${directResp.status} ${text}`;
      } else {
        lastError = `Upload failed (${mode}): no valid presigned URL/token`;
      }
    }

    return { ok: false, error: lastError };
  } catch (err) {
    return { ok: false, error: `Upload error: ${(err as Error).message}` };
  }
}

/**
 * Link uploaded media to backend entity (sample/slide/frame)
 */
export async function linkMediaToFrame(params: {
  bucket: string;
  path: string;
  mime?: string | null;
  size?: number | null;
  checksum?: string | null;
  metadata?: unknown;
  sampleId?: string | null;
  slideId?: string | null;
  gridPosition?: string | null;
  depthLevel?: number | null;
  mediaNumber?: number | null;
}): Promise<{ ok: boolean; error?: string; bridge?: unknown }> {
  try {
    const normalizedSlideId = isUuid(params.slideId) ? params.slideId : undefined;
    const normalizedSampleId = isUuid(params.sampleId) ? params.sampleId : undefined;

    const entityType: 'slide' | 'sample' = normalizedSlideId ? 'slide' : 'sample';
    const entityId = normalizedSlideId || normalizedSampleId;
    if (!entityId) {
      return {
        ok: false,
        error: 'Link failed: missing valid UUID for slideId/sampleId in capture metadata',
      };
    }

    const body = {
      bucket: params.bucket,
      path: params.path,
      mime: params.mime || null,
      size: typeof params.size === 'number' && params.size >= 0 ? params.size : null,
      checksum: params.checksum || null,
      metadata: params.metadata ?? null,
      entityType,
      entityId,
      sampleId: normalizedSampleId,
      slideId: normalizedSlideId,
      gridPosition: params.gridPosition || null,
      depthLevel: typeof params.depthLevel === 'number' ? params.depthLevel : null,
      mediaNumber: typeof params.mediaNumber === 'number' ? params.mediaNumber : null,
    };

    let lastError = 'Link failed: no valid auth mode';
    for (const mode of authModesInOrder()) {
      const authHeaders = buildAuthHeaders(mode);
      const resp = await fetch(`${API_BASE}/media/link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify(body),
      });

      if (resp.ok) {
        const responseBody = await resp.json().catch(() => ({}));
        const bridge = (responseBody as any)?._bridge ?? null;
        if (bridge) {
          const insertOk = bridge.insertOk === true;
          const existingFound = bridge.existingRowFound === true;
          if (insertOk) {
            console.log('[cloudSync] ✅ sample_frame_media row created. frameId:', bridge.frameResolved, 'via:', bridge.frameSource);
          } else if (existingFound) {
            console.log('[cloudSync] ℹ️ sample_frame_media row already exists for this path. frameId:', bridge.frameResolved);
          } else {
            console.error('[cloudSync] ❌ sample_frame_media INSERT FAILED. Bridge diagnostics:', JSON.stringify(bridge, null, 2));
          }
        }
        return { ok: true, bridge };
      }

      const t = await resp.text().catch(() => '');
      lastError = `Link failed (${mode}): ${resp.status} ${t}`;
      if (isAuthFailureStatus(resp.status)) {
        continue;
      }
      return { ok: false, error: lastError };
    }
    return { ok: false, error: lastError };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Complete upload and link workflow.
 * Computes SHA-256 checksum before upload for integrity verification.
 */
export async function uploadAndLinkMedia(params: {
  filePath: string;
  filename: string;
  fileSize: number;
  bucket: string;
  cloudPath: string;
  sampleId: string;
  slideId: string;
  gridPosition: string;
  depthLevel: number;
  mediaNumber: number;
  metadata?: unknown;
}): Promise<{ ok: boolean; error?: string; checksum?: string }> {
  // Step 0: Compute local checksum before upload
  let checksum: string | undefined;
  try {
    const fileBuffer = await fs.promises.readFile(params.filePath);
    checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    console.log('[cloudSync] 🔐 Local SHA-256:', checksum.slice(0, 12) + '...');
  } catch (checksumErr) {
    console.warn('[cloudSync] ⚠️ Could not compute checksum:', checksumErr);
    // Continue without checksum — not fatal
  }

  // Step 1: Upload to storage
  const uploadResult = await uploadMediaToCloud({
    bucket: params.bucket,
    destPath: params.cloudPath,
    filePath: params.filePath,
  });

  if (!uploadResult.ok) {
    console.error('[cloudSync] Upload failed:', uploadResult.error);
    return { ok: false, error: uploadResult.error, checksum };
  }

  console.log('[cloudSync] ✅ Upload successful:', uploadResult.path);

  // Step 2: Link to backend (with checksum for idempotency)
  const linkResult = await linkMediaToFrame({
    bucket: params.bucket,
    path: uploadResult.path || params.cloudPath,
    mime: detectMimeType(params.filePath),
    size: params.fileSize,
    checksum: checksum || null,
    metadata: params.metadata,
    sampleId: params.sampleId,
    slideId: params.slideId,
    gridPosition: params.gridPosition,
    depthLevel: params.depthLevel,
    mediaNumber: params.mediaNumber,
  });

  if (!linkResult.ok) {
    console.error('[cloudSync] Link failed:', linkResult.error);
    return { ok: false, error: linkResult.error, checksum };
  }

  console.log('[cloudSync] ✅ Media linked to backend');
  if (linkResult.bridge) {
    const b = linkResult.bridge as any;
    if (!b.insertOk && !b.existingRowFound) {
      console.error('[cloudSync] ⚠️ Media row bridge FAILED — cloud will not show image. Bridge:', JSON.stringify(b, null, 2));
    }
  }
  return { ok: true, checksum };
}
