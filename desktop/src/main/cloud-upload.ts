/**
 * Cloud media upload and linking utilities for the Electron desktop app.
 *
 * Handles:
 *  - Building canonical cloud paths for media records
 *  - Presigned URL upload with proxy fallback
 *  - Linking uploaded media to domain entities (sample/slide/frame)
 *  - MIME type detection from file extension
 */
import { BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { resolveApiV1Base } from './config.js';


// These are injected by the main process via setCloudAuthState()
let apiKey: string | null = null;
let authToken: string | null = null;

/** Set the current auth credentials for cloud operations. Called from main process. */
export function setCloudAuthState(key: string | null, token: string | null): void {
  apiKey = key;
  authToken = token;
}

// ── Upload helpers ───────────────────────────────────────────────────────

/**
 * Build a multipart body for the server-side upload proxy.
 *
 * Node's `FormData` coerces non-Blob values to strings, so passing a
 * `fs.ReadStream` uploads the literal text "[object Object]". Always send a
 * real Blob built from the file bytes.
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

// ── MIME Detection ───────────────────────────────────────────────────────

export function detectMimeType(filePath: string): string {
  try {
    const ext = (path.extname(filePath) || '').toLowerCase();
    switch (ext) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.webp':
        return 'image/webp';
      case '.gif':
        return 'image/gif';
      case '.mp4':
        return 'video/mp4';
      case '.mov':
        return 'video/quicktime';
      case '.json':
        return 'application/json';
      default:
        return 'application/octet-stream';
    }
  } catch {
    return 'application/octet-stream';
  }
}

// ── Cloud Path Builder ───────────────────────────────────────────────────

export function buildCloudMediaPath(
  media: {
    filename: string;
    sampleId: string;
    slideId: string;
    gridPosition?: string | null;
    depthLevel?: number | null;
  },
  userId?: string | null,
): string {
  const fname = (media.filename || '').replace(/\\/g, '/').split('/').pop() || media.filename;
  const grid = media.gridPosition ? String(media.gridPosition) : 'unknown';
  const depth = media.depthLevel != null ? `d${media.depthLevel}` : 'd0';
  const userSeg = userId ? `users/${userId}` : 'users/anonymous';
  return `${userSeg}/samples/${media.sampleId}/slides/${media.slideId}/grid/${grid}/${depth}/${fname}`;
}

// ── Cloud Upload ─────────────────────────────────────────────────────────

export async function performCloudUpload(
  bucket: string,
  destPath: string,
  filePath: string,
  farmKey?: string,
): Promise<{ ok: boolean; path?: string; error?: string }> {
  try {
    const fileStat = await fs.promises.stat(filePath);
    const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
    const base = resolveApiV1Base();
    const authHeaders: Record<string, string> = {};
    // Prefer farm-specific API key for media uploads
    if (farmKey) {
      authHeaders['X-API-Key'] = farmKey;
      authHeaders['Authorization'] = `ApiKey ${farmKey}`;
    } else if (apiKey) {
      authHeaders['X-API-Key'] = apiKey;
      authHeaders['Authorization'] = `ApiKey ${apiKey}`;
    } else if (authToken) {
      authHeaders['Authorization'] = `Bearer ${authToken}`;
    }
    const presignedResp = await fetch(`${base}/storage/presigned-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        bucket,
        path: destPath,
        expected_size_bytes: expectedSizeBytes,
      }),
    });
    if (!presignedResp.ok) {
      // Broadcast lightweight diag log for visibility
      try {
        const windows = BrowserWindow.getAllWindows();
        const entry = { ts: new Date().toISOString(), message: 'storage:presigned-upload failed', data: { status: presignedResp.status } };
        windows.forEach((win) => { try { win.webContents.send('diag:log', entry); } catch { /* */ } });
      } catch { /* best-effort */ }
      const t = await presignedResp.text().catch(() => '');
      // Attempt proxy upload as fallback even if presigned failed
      try {
        const fd = await buildUploadProxyForm({ bucket, path: destPath }, filePath);
        const proxyResp = await fetch(`${base}/storage/upload`, {
          method: 'POST',
          headers: { ...authHeaders },
          body: fd,
        });
        if (!proxyResp.ok) {
          const pt = await proxyResp.text().catch(() => '');
          return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}; Proxy upload failed: ${proxyResp.status} ${pt}` };
        }
        const body = await proxyResp.json().catch(() => ({ path: destPath }));
        return { ok: true, path: body?.path || destPath };
      } catch (err) {
        return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}` };
      }
    }
    const presigned = await presignedResp.json().catch(() => null) as { url?: string; token?: string } | null;
    const token = presigned?.token || '';
    const signedUrl = presigned?.url || '';
    // Direct upload: PUT to presigned url
    if (signedUrl && token) {
      try {
        const fileBuffer = await fs.promises.readFile(filePath);
        const bodyBytes = new Uint8Array(fileBuffer);
        const contentType = detectMimeType(filePath);
        const upsert = process.env.DESKTOP_STORAGE_UPSERT === '1' || process.env.DESKTOP_STORAGE_UPSERT === 'true';
        const directResp = await fetch(signedUrl, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': contentType,
            ...(upsert ? { 'x-upsert': 'true' } : {}),
          },
          body: bodyBytes,
        });
        if (directResp.ok) {
          return { ok: true, path: destPath };
        }
      } catch (e) {
        // Fall through to proxy upload on error
      }
    }
    // Fallback proxy upload
    try {
      const fd = await buildUploadProxyForm({ bucket, path: destPath }, filePath);
      const proxyResp = await fetch(`${base}/storage/upload`, {
        method: 'POST',
        headers: { ...authHeaders },
        body: fd,
      });
      if (!proxyResp.ok) {
        const t = await proxyResp.text().catch(() => '');
        return { ok: false, error: `Proxy upload failed: ${proxyResp.status} ${t}` };
      }
      const body = await proxyResp.json().catch(() => ({ path: destPath }));
      return { ok: true, path: body?.path || destPath };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

// ── Media Linking ────────────────────────────────────────────────────────

export async function linkUploadedMedia(params: {
  bucket: string;
  path: string;
  mime?: string | null;
  size?: number | null;
  metadata?: unknown;
  entityType?: 'sample' | 'slide' | 'frame';
  entityId?: string;
  sampleId?: string | null;
  slideId?: string | null;
  gridPosition?: string | null;
  depthLevel?: number | null;
  mediaNumber?: number | null;
  farmKey?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const base = resolveApiV1Base();
    const authHeaders: Record<string, string> = {};
    if (params.farmKey) {
      authHeaders['X-API-Key'] = params.farmKey;
      authHeaders['Authorization'] = `ApiKey ${params.farmKey}`;
    } else if (apiKey) {
      authHeaders['X-API-Key'] = apiKey;
      authHeaders['Authorization'] = `ApiKey ${apiKey}`;
    } else if (authToken) {
      authHeaders['Authorization'] = `Bearer ${authToken}`;
    }
    const body = {
      bucket: params.bucket,
      path: params.path,
      mime: params.mime || null,
      size: typeof params.size === 'number' && params.size >= 0 ? params.size : null,
      metadata: params.metadata ?? null,
      entityType: params.entityType || 'slide',
      entityId: params.entityId || null,
      sampleId: params.sampleId || null,
      slideId: params.slideId || null,
      gridPosition: params.gridPosition || null,
      depthLevel: typeof params.depthLevel === 'number' ? params.depthLevel : null,
      mediaNumber: typeof params.mediaNumber === 'number' ? params.mediaNumber : null,
    };
    const resp = await fetch(`${base}/media/link`, {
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

// ── Cloud Download ───────────────────────────────────────────────────────

export async function performCloudDownload(
  bucket: string,
  objectPath: string,
  destinationPath: string,
  farmKey?: string,
): Promise<{ ok: boolean; path?: string; size?: number; error?: string }> {
  try {
    const base = resolveApiV1Base();
    const authHeaders: Record<string, string> = {};
    if (farmKey) {
      authHeaders['X-API-Key'] = farmKey;
      authHeaders['Authorization'] = `ApiKey ${farmKey}`;
    } else if (apiKey) {
      authHeaders['X-API-Key'] = apiKey;
      authHeaders['Authorization'] = `ApiKey ${apiKey}`;
    } else if (authToken) {
      authHeaders['Authorization'] = `Bearer ${authToken}`;
    }

    const signedResp = await fetch(`${base}/storage/signed-download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ bucket, path: objectPath }),
      signal: AbortSignal.timeout(30000),
    });

    if (!signedResp.ok) {
      const text = await signedResp.text().catch(() => '');
      return { ok: false, error: `Signed download request failed: ${signedResp.status} ${text}` };
    }

    const signedBody = await signedResp.json().catch(() => null) as { url?: string } | null;
    if (!signedBody?.url) {
      return { ok: false, error: 'Signed download response missing URL' };
    }

    const downloadResp = await fetch(signedBody.url, {
      signal: AbortSignal.timeout(120000),
    });
    if (!downloadResp.ok) {
      const text = await downloadResp.text().catch(() => '');
      return { ok: false, error: `Download failed: ${downloadResp.status} ${text}` };
    }

    const buffer = Buffer.from(await downloadResp.arrayBuffer());
    await fs.promises.mkdir(path.dirname(destinationPath), { recursive: true });
    const tempPath = `${destinationPath}.part-${Date.now()}`;
    await fs.promises.writeFile(tempPath, buffer);
    await fs.promises.rename(tempPath, destinationPath);

    return { ok: true, path: destinationPath, size: buffer.length };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
