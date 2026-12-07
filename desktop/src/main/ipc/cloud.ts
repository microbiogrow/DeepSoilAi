/**
 * Cloud storage IPC handlers (upload, download, upload-by-id).
 * Extracted from the main-process monolith (`main/index.ts`).
 */
import { ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { resolveMediaBucket, buildApiUrl } from '../config.js';
import {
  buildCloudMediaPath,
  detectMimeType,
  performCloudUpload,
  performCloudDownload,
  linkUploadedMedia,
} from '../cloud-upload.js';
import * as FarmConnections from '../services/farmConnections.js';

export interface CloudIpcContext {
  databaseService: any;
  fileSystemService: { isInsideMediaDirectory(target: string): boolean };
  resolveActiveUserId: () => string | null;
  getAuthHeaders: () => Record<string, string>;
}

export function registerCloudIpcHandlers(ctx: CloudIpcContext): void {
  const { databaseService, fileSystemService, resolveActiveUserId, getAuthHeaders } = ctx;

  // Upload a specific media by id (builds path internally)
  ipcMain.handle('cloud:upload-media-by-id', async (_event, mediaId: string) => {
    try {
      if (!mediaId) return { ok: false, error: 'Missing mediaId' };
      const media = await (databaseService as any).getMediaFile?.(mediaId) || await (databaseService as any).getMedia?.(mediaId);
      if (!media) return { ok: false, error: 'Media not found' };
      const bucket = resolveMediaBucket();
      const userId = resolveActiveUserId();
      const destPath = buildCloudMediaPath({ filename: media.filename, sampleId: media.sampleId, slideId: media.slideId, gridPosition: media.gridPosition, depthLevel: media.depthLevel }, userId);
      // Resolve farm key from sample context
      let farmKey: string | undefined;
      try {
        const sample = await databaseService.getSample(media.sampleId);
        if (sample && (sample as any).farm_id) {
          const conn = FarmConnections.getConnectionByOwner((sample as any).farm_id);
          if (conn) farmKey = conn.apiKey;
        }
      } catch { /* best-effort */ }
      const res = await performCloudUpload(bucket, destPath, media.filePath, farmKey);
      if (res.ok) {
        await linkUploadedMedia({
          bucket,
          path: res.path || destPath,
          mime: media.fileType,
          size: media.fileSize,
          metadata: media.metadata,
          entityType: 'slide',
          entityId: media.slideId,
          sampleId: media.sampleId,
          slideId: media.slideId,
          gridPosition: media.gridPosition,
          depthLevel: media.depthLevel,
          mediaNumber: media.mediaNumber,
          farmKey,
        });
      }
      return res;
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

  // Cloud storage: upload a local file to bucket/path via presigned URL, fallback to proxy
  // ── Cloud Upload ─────────────────────────────────────────────
  ipcMain.handle('cloud:upload-file', async (_event, params: { bucket: string; path: string; filePath: string }) => {
    try {
      const { bucket, path: destPath, filePath } = params || ({} as any);
      if (!bucket || !destPath || !filePath) {
        return { ok: false, error: 'Missing bucket, path or filePath' };
      }
      if (!fileSystemService.isInsideMediaDirectory(filePath)) {
        return { ok: false, error: 'filePath must be inside the media directory' };
      }
      const fileStat = await fs.promises.stat(filePath);
      const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
      // First, request a presigned upload token from the API
      const authHeaders = getAuthHeaders();
      const presignedResp = await fetch(buildApiUrl('/storage/presigned-upload'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          bucket,
          path: destPath,
          expected_size_bytes: expectedSizeBytes,
        })
      });
      if (!presignedResp.ok) {
        const t = await presignedResp.text().catch(() => '');
        return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}` };
      }
      const presigned = await presignedResp.json().catch(() => null) as { url?: string; token?: string } | null;
      const token = presigned?.token || '';
      const signedUrl = presigned?.url || '';
      // Direct upload via presigned URL (Authorization: Bearer <token>)
      if (signedUrl && token) {
        try {
          const fileBuffer = await fs.promises.readFile(filePath);
          const bodyBytes = new Uint8Array(fileBuffer);
          const contentType = detectMimeType(filePath);
          const directResp = await fetch(signedUrl, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': contentType
            },
            body: bodyBytes
          });
          if (directResp.ok) {
            return { ok: true, path: destPath };
          }
        } catch (e) {
          // Fall through to proxy upload on error
        }
      }
      // Fallback: upload via server-side proxy endpoint (multipart/form-data)
      try {
        // Use undici FormData available in Node/Electron
        const fd = new (global as any).FormData();
        fd.append('bucket', bucket);
        fd.append('path', destPath);
        // FormData coerces streams to the string "[object Object]" — send a real Blob.
        const fileBytes = await fs.promises.readFile(filePath);
        const fileBlob = new (global as any).Blob([fileBytes], { type: detectMimeType(filePath) });
        fd.append('file', fileBlob, path.basename(filePath));
        const proxyResp = await fetch(buildApiUrl('/storage/upload'), {
          method: 'POST',
          headers: { ...authHeaders },
          body: fd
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
  });

  // Cloud storage: download an object via signed URL into the media directory
  ipcMain.handle('cloud:download-file', async (_event, params: { bucket: string; path: string; destinationPath: string; farmId?: string }) => {
    try {
      const { bucket, path: objectPath, destinationPath, farmId } = params || ({} as any);
      if (!bucket || !objectPath || !destinationPath) {
        return { ok: false, error: 'Missing bucket, path or destinationPath' };
      }
      if (!fileSystemService.isInsideMediaDirectory(destinationPath)) {
        return { ok: false, error: 'destinationPath must be inside the media directory' };
      }
      const farmKey = farmId ? FarmConnections.getConnection(farmId)?.apiKey || undefined : undefined;
      return await performCloudDownload(bucket, objectPath, destinationPath, farmKey);
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

}
