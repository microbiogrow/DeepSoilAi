/**
 * Dev-only IPC helpers (seed samples, enqueue existing rows, create mock media).
 * Extracted from the main-process monolith (`main/index.ts`).
 */
import { app, BrowserWindow, ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { resolveMediaBucket } from '../config.js';
import { buildCloudMediaPath, performCloudUpload, linkUploadedMedia } from '../cloud-upload.js';

export interface DevIpcContext {
  databaseService: any;
  storageService: any;
  resolveActiveUserId: () => string | null;
}

export function registerDevIpcHandlers(ctx: DevIpcContext): void {
  const { databaseService, storageService, resolveActiveUserId } = ctx;

  // Dev-only: seed default samples for quick testing
  // ── Dev Helpers ──────────────────────────────────────────────
  ipcMain.handle('dev:seed-samples', async () => {
    try {
      const DEV_USER = 'user-123';
      const existing = await databaseService.getSamples(DEV_USER);
      if (existing && existing.length > 0) {
        return { ok: true, created: 0, message: 'Samples already exist' };
      }
      const now = new Date().toISOString();
      const samplesToCreate = [
        { user_id: DEV_USER, name: 'Garden Soil A', description: 'Topsoil after spring planting', location: 'Backyard Garden, Zone 3', collection_date: now, sample_type: 'soil' as const },
        { user_id: DEV_USER, name: 'Compost Pile', description: 'Mature compost blend', location: 'Compost Bin NE', collection_date: now, sample_type: 'compost_pile' as const }
      ];
      const createdSamples: any[] = [];
      let enqueued = 0;
      for (const s of samplesToCreate) {
        const created = await databaseService.createSample(s as any);
        createdSamples.push(created);
        try { await storageService.createSampleDirectory(created.id, created.name); } catch {}
        // Enqueue outbox for sample create
        try {
          console.log('🧩 Outbox enqueue (sample):', created.id);
          await databaseService.enqueueOutbox('created', 'sample', created.id, {
            name: created.name,
            description: created.description,
            location: created.location,
            collection_date: created.collection_date,
            sample_type: created.sample_type,
            user_id: created.user_id
          }, 1, created.updated_at);
        } catch {
          // ignore
        }
        enqueued += 1;
        // Create two basic slides per sample
        const slides = [
          { sample_id: created.id, name: 'Slide 1', slide_number: 1, description: 'Initial scan' },
          { sample_id: created.id, name: 'Slide 2', slide_number: 2, description: 'Deeper layer' }
        ];
        for (const sl of slides) {
          const createdSlide = await databaseService.createSlide(sl as any);
          try { await storageService.createSlideDirectory(created.id, createdSlide.id, createdSlide.description, created.name, createdSlide.slide_number); } catch {}
          // Enqueue outbox for slide create
          try {
            console.log('🧩 Outbox enqueue (slide):', createdSlide.id);
            await databaseService.enqueueOutbox('created', 'slide', createdSlide.id, {
              sample_id: createdSlide.sample_id,
              name: createdSlide.name,
              slide_number: createdSlide.slide_number,
              description: createdSlide.description
            }, 1, createdSlide.updated_at);
          } catch {
            // ignore
          }
          enqueued += 1;
        }
      }
      return { ok: true, created: createdSamples.length, enqueued };
    } catch (error) {
      console.error('Error seeding samples:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Dev helper: enqueue existing dev samples/slides to outbox
  ipcMain.handle('dev:enqueue-existing', async () => {
    try {
      // Fetch all samples regardless of user for debugging/queueing
      const samples = await databaseService.getSamples('');
      let enqueued = 0;
      for (const s of samples) {
        // Enqueue sample
        try {
          console.log('🧩 Outbox enqueue existing (sample):', s.id);
          await databaseService.enqueueOutbox('created', 'sample', s.id, {
            name: s.name,
            description: s.description,
            location: s.location,
            collection_date: s.collection_date,
            sample_type: s.sample_type,
            user_id: s.user_id
          }, 1, s.updated_at);
        } catch {
          // ignore
        }
        enqueued += 1;
        // Enqueue slides
        const slides = await databaseService.getSlides(s.id);
        for (const sl of slides) {
          try {
            console.log('🧩 Outbox enqueue existing (slide):', sl.id);
            await databaseService.enqueueOutbox('created', 'slide', sl.id, {
              sample_id: sl.sample_id,
              name: sl.name,
              slide_number: sl.slide_number,
              description: sl.description
            }, 1, sl.updated_at);
          } catch {
            // ignore
          }
          enqueued += 1;
        }
      }
      // Return also current pending count for quick visibility
      const pendingRows = await databaseService.getOutbox('pending');
      return { ok: true, enqueued, pending: (pendingRows || []).length };
    } catch (error) {
      console.error('Error enqueueing existing dev samples:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Dev-only: create a tiny mock media file and record for quick testing
  ipcMain.handle('dev:create-media', async () => {
    try {
      // Ensure we have at least one sample and slide
      const samples = await databaseService.getSamples('');
      let sample = samples[0];
      if (!sample) {
        const now = new Date().toISOString();
        try {
          sample = await databaseService.createSample({
            user_id: 'user-123',
            name: 'Dev Sample',
            description: 'Auto-created for testing',
            location: 'Local Dev',
            collection_date: now,
            sample_type: 'soil'
          } as any);
          try { await storageService.createSampleDirectory(sample.id, sample.name); } catch {}
        } catch (createErr) {
          return { ok: false, error: 'Failed to create sample' };
        }
      }
      const slides = await databaseService.getSlides(sample.id);
      let slide = slides[0];
      if (!slide) {
        slide = await databaseService.createSlide({ sample_id: sample.id, name: 'Slide A', slide_number: 1, description: 'Auto slide' } as any);
        try { await storageService.createSlideDirectory(sample.id, slide.id, slide.description, sample.name, slide.slide_number); } catch {}
      }

      // Prepare a tiny file in userData/media/images
      const userMediaDir = path.join(app.getPath('userData'), 'media', 'images');
      await fs.promises.mkdir(userMediaDir, { recursive: true });
      const fname = `dev-${Date.now()}.jpg`;
      const filePath = path.join(userMediaDir, fname);
      // Write minimal bytes (not a real image but sufficient for upload testing)
      const minimalJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
      await fs.promises.writeFile(filePath, minimalJpeg);
      const stat = await fs.promises.stat(filePath);

      // Create media record
      const mediaRecord = {
        filename: fname,
        filePath,
        fileType: 'image/jpeg',
        fileSize: stat.size,
        timestamp: new Date().toISOString(),
        sampleId: sample.id,
        slideId: slide.id,
        gridPosition: 'A1',
        depthLevel: 1,
        mediaNumber: 1,
        organisms: null
      };
      const created = await databaseService.createMediaFile(mediaRecord as any);
      try {
        const windows = BrowserWindow.getAllWindows();
        const entry = { ts: new Date().toISOString(), message: 'dev:create-media', data: { id: created.id, filename: created.filename } };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      } catch {}

      // Schedule upload + link like the normal flow
      try {
        const bucket = resolveMediaBucket();
        const userId = resolveActiveUserId();
        const destPath = buildCloudMediaPath({ filename: created.filename, sampleId: created.sampleId, slideId: created.slideId, gridPosition: created.gridPosition, depthLevel: created.depthLevel }, userId);
        (async () => {
          const res = await performCloudUpload(bucket, destPath, created.filePath);
          const windows = BrowserWindow.getAllWindows();
          windows.forEach(win => {
            win.webContents.send('media:upload-status', { id: created.id, ok: res.ok, path: res.path || destPath, error: res.error || null });
          });
          try {
            const entry = { ts: new Date().toISOString(), message: 'media:upload-status', data: { id: created.id, ok: res.ok } };
            windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
          } catch {}
          if (res.ok) {
            const link = await linkUploadedMedia({
              bucket,
              path: res.path || destPath,
              mime: created.fileType,
              size: created.fileSize,
              metadata: created.metadata,
              entityType: 'slide',
              entityId: created.slideId,
              sampleId: created.sampleId,
              slideId: created.slideId,
              gridPosition: created.gridPosition,
              depthLevel: created.depthLevel,
              mediaNumber: created.mediaNumber
            });
            const windows2 = BrowserWindow.getAllWindows();
            windows2.forEach(win => {
              win.webContents.send('media:link-status', { id: created.id, ok: link.ok, path: res.path || destPath, error: link.error || null });
            });
            try {
              const entry2 = { ts: new Date().toISOString(), message: 'media:link-status', data: { id: created.id, ok: link.ok } };
              windows2.forEach(win => { try { win.webContents.send('diag:log', entry2); } catch {} });
            } catch {}
          }
        })();
      } catch (err) {
        console.warn('⚠️ Dev media upload scheduling failed:', err);
      }

      return { ok: true, id: created.id, filename: created.filename, created };
    } catch (error) {
      console.error('Error creating dev media:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

}
