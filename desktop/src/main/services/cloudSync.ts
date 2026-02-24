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
 * Upload file to cloud storage
 */
export async function uploadMediaToCloud(params: {
  bucket: string;
  destPath: string;
  filePath: string;
}): Promise<{ ok: boolean; path?: string; error?: string }> {
  const { bucket, destPath, filePath } = params;

  try {
    const authHeaders: Record<string, string> = {};
    if (API_KEY) {
      authHeaders['X-API-Key'] = API_KEY;
      authHeaders['Authorization'] = `ApiKey ${API_KEY}`;
    } else if (AUTH_TOKEN) {
      authHeaders['Authorization'] = `Bearer ${AUTH_TOKEN}`;
    }

    // Get presigned upload URL
    const presignedResp = await fetch(`${API_BASE}/storage/presigned-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ bucket, path: destPath }),
    });

    if (!presignedResp.ok) {
      // Fallback to proxy upload
      try {
        const FormData = (global as any).FormData;
        const fd = new FormData();
        fd.append('bucket', bucket);
        fd.append('path', destPath);
        fd.append('file', fs.createReadStream(filePath) as any);
        
        const proxyResp = await fetch(`${API_BASE}/storage/upload`, {
          method: 'POST',
          headers: authHeaders,
          body: fd,
        });

        if (!proxyResp.ok) {
          const pt = await proxyResp.text().catch(() => '');
          return { ok: false, error: `Proxy upload failed: ${proxyResp.status} ${pt}` };
        }

        const body = await proxyResp.json().catch(() => ({ path: destPath }));
        return { ok: true, path: body?.path || destPath };
      } catch (err) {
        return { ok: false, error: `Upload failed: ${(err as Error).message}` };
      }
    }

    const presigned = (await presignedResp.json().catch(() => null)) as
      | { url?: string; token?: string }
      | null;
    const token = presigned?.token || '';
    const signedUrl = presigned?.url || '';

    // Direct upload to presigned URL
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
    }

    return { ok: false, error: 'Upload failed: no valid presigned URL' };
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
  sampleId?: string | null;
  slideId?: string | null;
  gridPosition?: string | null;
  depthLevel?: number | null;
  mediaNumber?: number | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const authHeaders: Record<string, string> = {};
    if (API_KEY) {
      authHeaders['X-API-Key'] = API_KEY;
      authHeaders['Authorization'] = `ApiKey ${API_KEY}`;
    } else if (AUTH_TOKEN) {
      authHeaders['Authorization'] = `Bearer ${AUTH_TOKEN}`;
    }

    const normalizedSlideId = isUuid(params.slideId) ? params.slideId : undefined;
    const normalizedSampleId = isUuid(params.sampleId) ? params.sampleId : undefined;

    const body = {
      bucket: params.bucket,
      path: params.path,
      mime: params.mime || null,
      size: typeof params.size === 'number' && params.size >= 0 ? params.size : null,
      entityType: 'slide',
      entityId: normalizedSlideId || params.slideId || params.path,
      sampleId: normalizedSampleId,
      slideId: normalizedSlideId,
      gridPosition: params.gridPosition || null,
      depthLevel: typeof params.depthLevel === 'number' ? params.depthLevel : null,
      mediaNumber: typeof params.mediaNumber === 'number' ? params.mediaNumber : null,
    };

    const resp = await fetch(`${API_BASE}/media/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const t = await resp.text().catch(() => '');
      return { ok: false, error: `Link failed: ${resp.status} ${t}` };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Complete upload and link workflow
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
}): Promise<{ ok: boolean; error?: string }> {
  // Step 1: Upload to storage
  const uploadResult = await uploadMediaToCloud({
    bucket: params.bucket,
    destPath: params.cloudPath,
    filePath: params.filePath,
  });

  if (!uploadResult.ok) {
    console.error('[cloudSync] Upload failed:', uploadResult.error);
    return { ok: false, error: uploadResult.error };
  }

  console.log('[cloudSync] ✅ Upload successful:', uploadResult.path);

  // Step 2: Link to backend
  const linkResult = await linkMediaToFrame({
    bucket: params.bucket,
    path: uploadResult.path || params.cloudPath,
    mime: detectMimeType(params.filePath),
    size: params.fileSize,
    sampleId: params.sampleId,
    slideId: params.slideId,
    gridPosition: params.gridPosition,
    depthLevel: params.depthLevel,
    mediaNumber: params.mediaNumber,
  });

  if (!linkResult.ok) {
    console.error('[cloudSync] Link failed:', linkResult.error);
    return { ok: false, error: linkResult.error };
  }

  console.log('[cloudSync] ✅ Media linked to backend');
  return { ok: true };
}
