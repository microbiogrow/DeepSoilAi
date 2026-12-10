/**
 * camera-utility.ts — Isolated Camera Driver Process
 *
 * Hosts ALL camera drivers in a separate Node.js child process.
 * If libtoupcam.dylib or any native addon crashes, only this process dies
 * — the main Electron app stays alive and auto-recovers.
 *
 * Protocol (process.send / process.on('message')):
 *   Main → Utility:  { id: string, method: string, args?: any[] }
 *   Utility → Main:  { id: string, ok: boolean, result?: any, error?: string }
 *   Utility → Main:  { type: 'frame', data: base64, width, height, timestamp }
 *   Utility → Main:  { type: 'ready' }
 *   Utility → Main:  { type: 'state-update', state: CameraState }
 */

import { cameraDriverManager } from '../services/camera/CameraDriverManager';
import { ToupCamDriver } from '../services/camera/drivers/ToupCamDriver';
import { GenericCameraDriver } from '../services/camera/drivers/GenericCameraDriver';
import { MockCameraDriver } from '../services/camera/drivers/MockCameraDriver';

// ── Register drivers ────────────────────────────────────────────────────

cameraDriverManager.registerDriver(new ToupCamDriver());
cameraDriverManager.registerDriver(new GenericCameraDriver());
cameraDriverManager.registerDriver(new MockCameraDriver());

// ── Camera state ─────────────────────────────────────────────────────────

interface CameraState {
  isConnected: boolean;
  isPreviewActive: boolean;
  currentCamera?: any;
  settings: { exposure: number; gain: number; focus: number };
}

const state: CameraState = {
  isConnected: false,
  isPreviewActive: false,
  settings: { exposure: 150000, gain: 1.0, focus: 0.5 },
};

let activeDriver: any = null;
let latestFrame: any = null;
let previewStartPromise: Promise<boolean> | null = null;

// ── Preview frame encoding ───────────────────────────────────────────────
//
// A full OMAX frame is 3328x2548 RGB24 (~25 MB, ~34 MB as base64). Sending
// that through child-process IPC and then renderer IPC saturates both and
// stalls the UI. Preview frames are therefore downscaled and JPEG-encoded
// inside this process, throttled to a fixed rate, with latest-frame-wins
// backpressure. Full-resolution frames are still kept for still capture.

const PREVIEW_MAX_WIDTH = 1280;
const PREVIEW_MAX_FPS = 12;
const PREVIEW_JPEG_QUALITY = 80;
const PREVIEW_MIN_INTERVAL_MS = Math.floor(1000 / PREVIEW_MAX_FPS);
const PREVIEW_RAW_FALLBACK_LIMIT_BYTES = 4 * 1024 * 1024;
// When sharp is unavailable (missing native binaries), preview must still work.
// Downscale hard and lower the frame rate so raw RGB stays well under the IPC
// channel limit instead of dropping every full-resolution frame.
const PREVIEW_FALLBACK_MAX_WIDTH = 960;
const PREVIEW_FALLBACK_MAX_FPS = 5;
const PREVIEW_FALLBACK_MIN_INTERVAL_MS = Math.floor(1000 / PREVIEW_FALLBACK_MAX_FPS);

let sharpModule: any = null;
let sharpLoadError: string | null = null;
let previewStreaming = false;
let encodeInFlight = false;
let lastEncodeAt = 0;
let lastFallbackAt = 0;
let framesEncoded = 0;
let framesDropped = 0;
let lastStatsAt = Date.now();
let lastEncodeMs = 0;
let encoderMode: 'sharp' | 'raw-fallback' = 'raw-fallback';

// ── Outgoing messages ────────────────────────────────────────────────────

function send(msg: any): void {
  if (process.send) process.send(msg);
}

function getSharp(): any {
  if (sharpModule) return sharpModule;
  if (sharpLoadError) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    sharpModule = require('sharp');
    encoderMode = 'sharp';
    return sharpModule;
  } catch (err: any) {
    sharpLoadError = err?.message || String(err);
    console.error(
      `📷 Camera utility: sharp unavailable for preview encoding (${sharpLoadError}); using downscaled raw fallback`
    );
    return null;
  }
}

/**
 * Return a tightly packed RGB24 buffer. The SDK pads rows to a 4-byte
 * boundary (TDIBWIDTHBYTES), so repack when the stride is wider than width*3.
 */
function rawRgbBuffer(frameData: any): { buffer: Buffer; width: number; height: number } | null {
  const width = Number(frameData?.width || 0);
  const height = Number(frameData?.height || 0);
  const data = frameData?.data;
  if (!width || !height || !Buffer.isBuffer(data) || data.length === 0) return null;

  const expected = width * height * 3;
  if (data.length === expected) return { buffer: data, width, height };

  const stride = Math.floor(data.length / height);
  if (stride < width * 3) return null;

  const packed = Buffer.allocUnsafe(expected);
  for (let y = 0; y < height; y++) {
    data.copy(packed, y * width * 3, y * stride, y * stride + width * 3);
  }
  return { buffer: packed, width, height };
}

function sendEncodedFrame(payload: any): void {
  framesEncoded++;
  send({ type: 'frame', ...payload });
}

/**
 * Fast nearest-neighbour RGB24 downscale. This is the guaranteed preview path
 * when sharp's platform binaries are unavailable; it is intentionally crude but
 * keeps latency bounded and never drops the entire stream.
 */
function downsampleRgb(
  buffer: Buffer,
  width: number,
  height: number,
  maxWidth: number,
): { buffer: Buffer; width: number; height: number } {
  if (width <= maxWidth) return { buffer, width, height };

  const scale = maxWidth / width;
  const dstWidth = Math.max(1, Math.floor(width * scale));
  const dstHeight = Math.max(1, Math.floor(height * scale));
  const out = Buffer.allocUnsafe(dstWidth * dstHeight * 3);
  const xRatio = width / dstWidth;
  const yRatio = height / dstHeight;

  let outIdx = 0;
  for (let y = 0; y < dstHeight; y++) {
    const srcRow = Math.min(height - 1, Math.floor(y * yRatio)) * width;
    for (let x = 0; x < dstWidth; x++) {
      const srcIdx = (srcRow + Math.min(width - 1, Math.floor(x * xRatio))) * 3;
      out[outIdx++] = buffer[srcIdx];
      out[outIdx++] = buffer[srcIdx + 1];
      out[outIdx++] = buffer[srcIdx + 2];
    }
  }

  return { buffer: out, width: dstWidth, height: dstHeight };
}

function logPreviewStats(force = false): void {
  const now = Date.now();
  if (!force && now - lastStatsAt < 10000) return;
  lastStatsAt = now;
  console.log(
    `📷 Camera utility: preview ${framesEncoded} encoded, ${framesDropped} dropped, last encode ${lastEncodeMs}ms`
  );
}

function sendFrame(frameData: any): void {
  if (!frameData) return;

  // Always retain the full-resolution frame for still capture.
  latestFrame = frameData;

  if (!previewStreaming) return;

  const now = Date.now();
  const sharp = getSharp();

  // Without sharp we intentionally preview at a lower frame rate; throttle
  // before touching the 25 MB source buffer to avoid pointless CPU work.
  if (!sharp && now - lastFallbackAt < PREVIEW_FALLBACK_MIN_INTERVAL_MS) {
    framesDropped++;
    logPreviewStats();
    return;
  }

  if (encodeInFlight || now - lastEncodeAt < PREVIEW_MIN_INTERVAL_MS) {
    framesDropped++;
    logPreviewStats();
    return;
  }

  const raw = rawRgbBuffer(frameData);
  if (!raw) {
    framesDropped++;
    logPreviewStats();
    return;
  }

  lastEncodeAt = now;
  const startedAt = Date.now();

  if (!sharp) {
    // Guaranteed fallback: downscale before IPC and lower the frame rate. Never
    // silently drop every frame because the full sensor image is too large.
    lastFallbackAt = now;

    let scaled = downsampleRgb(raw.buffer, raw.width, raw.height, PREVIEW_FALLBACK_MAX_WIDTH);
    if (scaled.buffer.length > PREVIEW_RAW_FALLBACK_LIMIT_BYTES) {
      scaled = downsampleRgb(raw.buffer, raw.width, raw.height, 640);
    }
    if (scaled.buffer.length > PREVIEW_RAW_FALLBACK_LIMIT_BYTES) {
      framesDropped++;
      logPreviewStats();
      return;
    }

    lastEncodeMs = Date.now() - startedAt;
    sendEncodedFrame({
      encoding: 'rgb24',
      data: scaled.buffer.toString('base64'),
      width: scaled.width,
      height: scaled.height,
      sourceWidth: raw.width,
      sourceHeight: raw.height,
      timestamp: frameData.timestamp,
    });
    logPreviewStats();
    return;
  }

  encodeInFlight = true;
  sharp(raw.buffer, { raw: { width: raw.width, height: raw.height, channels: 3 } })
    .resize({ width: PREVIEW_MAX_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: PREVIEW_JPEG_QUALITY, chromaSubsampling: '4:2:0' })
    .toBuffer({ resolveWithObject: true })
    .then(({ data, info }: any) => {
      lastEncodeMs = Date.now() - startedAt;
      sendEncodedFrame({
        encoding: 'jpeg',
        data: data.toString('base64'),
        width: info.width,
        height: info.height,
        sourceWidth: raw.width,
        sourceHeight: raw.height,
        timestamp: frameData.timestamp,
      });
    })
    .catch((err: any) => {
      framesDropped++;
      console.error('📷 Camera utility: preview encode failed:', err?.message || err);
    })
    .finally(() => {
      encodeInFlight = false;
      logPreviewStats();
    });
}

function sendState(): void {
  send({ type: 'state-update', state: { ...state } });
}

// ── Method handlers ──────────────────────────────────────────────────────

const handlers: Record<string, (...args: any[]) => Promise<any>> = {

  async getAvailableCameras() {
    const [, devices] = await Promise.all([
      cameraDriverManager.probeRawUSB().catch(() => null),
      cameraDriverManager.detectCameras(),
    ]);
    return devices;
  },

  async getUSBDeviceInventory() {
    return cameraDriverManager.probeRawUSB();
  },

  async getDiagnostics() {
    // Force encoder detection so diagnostics report the real preview path.
    getSharp();
    return {
      drivers: cameraDriverManager.getDiagnostics(),
      encoder: {
        mode: encoderMode,
        sharpAvailable: Boolean(sharpModule),
        sharpError: sharpLoadError,
        fallbackMaxWidth: PREVIEW_FALLBACK_MAX_WIDTH,
        fallbackMaxFps: PREVIEW_FALLBACK_MAX_FPS,
      },
      preview: {
        streaming: previewStreaming,
        framesEncoded,
        framesDropped,
        lastEncodeMs,
      },
      state: { ...state },
    };
  },

  async getStatus() {
    return { ...state };
  },

  async connectToCamera(cameraId: string) {
    if (activeDriver && state.isConnected) {
      try { await activeDriver.disconnect(); } catch { /* ok */ }
    }

    // Detection populates the driver/device map, so always run it before
    // resolving the driver. Connecting straight from a known id (for example
    // right after launch) previously failed with "No driver for camera".
    const devices = await cameraDriverManager.detectCameras();
    let device = devices.find((d: any) => d.id === cameraId);
    if (!device && cameraId === 'omax-sdk') {
      device = {
        id: 'omax-sdk',
        name: 'OMAX Microscope Camera (SDK)',
        type: 'microscope' as const,
        manufacturer: 'OMAX',
        connected: false,
      };
    }
    if (!device) throw new Error(`Camera ${cameraId} not found`);

    const driver = cameraDriverManager.getDriverForDevice(cameraId)
      || cameraDriverManager.getDriverForDevice(device.id);
    if (!driver) throw new Error(`No driver for camera ${cameraId}`);

    const connected = await driver.connect(cameraId);
    if (!connected) throw new Error('Driver failed to connect');

    activeDriver = driver;
    state.isConnected = true;
    state.isPreviewActive = false;
    state.currentCamera = { ...device, connected: true };
    latestFrame = null;
    previewStreaming = false;
    framesEncoded = 0;
    framesDropped = 0;
    sendState();
    return true;
  },

  async disconnectCamera() {
    if (activeDriver && state.isConnected) {
      try { await activeDriver.disconnect(); } catch { /* ok */ }
    }
    state.isConnected = false;
    state.isPreviewActive = false;
    activeDriver = null;
    latestFrame = null;
    previewStreaming = false;
    sendState();
    return true;
  },

  async startCameraPreview() {
    if (!activeDriver || !state.isConnected) throw new Error('Not connected');
    if (state.isPreviewActive) return true;
    if (previewStartPromise) return previewStartPromise;

    previewStartPromise = (async () => {
      previewStreaming = true;
      const started = await activeDriver.startPreview((frameData: any) => sendFrame(frameData));
      if (!started) {
        previewStreaming = false;
        throw new Error('Preview start failed');
      }
      state.isPreviewActive = true;
      sendState();
      return true;
    })().finally(() => {
      previewStartPromise = null;
    });

    return previewStartPromise;
  },

  async stopCameraPreview() {
    previewStreaming = false;
    if (!activeDriver || !state.isPreviewActive) return true;
    try { await activeDriver.stopPreview(); } catch { /* ok */ }
    state.isPreviewActive = false;
    sendState();
    logPreviewStats(true);
    return true;
  },

  async captureImage() {
    if (!activeDriver) throw new Error('Camera not connected');
    const frame = await activeDriver.capture();
    const dataStr = Buffer.isBuffer(frame.data) ? frame.data.toString('base64') : '';
    return { ...frame, data: dataStr };
  },

  async captureStillImage() { return handlers.captureImage(); },

  async captureVideo() {
    // Video capture is orchestrated by the main process (see main/index.ts).
    return { ok: true, message: 'Video capture delegated to main process' };
  },

  async captureVideoMP4() {
    return { ok: true, message: 'MP4 capture delegated to main process' };
  },

  async getStillResolutions() {
    if (!activeDriver) return [{ width: 640, height: 480 }];
    const caps = await activeDriver.getCapabilities();
    return caps.resolutions.map((r: string) => {
      const [w, h] = r.split('x').map(Number);
      return { width: w, height: h };
    });
  },

  async getExposure() {
    if (!activeDriver) return state.settings.exposure;
    try {
      const s = await activeDriver.getSettings();
      return s.exposure ?? state.settings.exposure;
    } catch { return state.settings.exposure; }
  },

  async setExposure(value: number) {
    state.settings.exposure = value;
    if (activeDriver) {
      try { await activeDriver.updateSettings({ exposure: value }); } catch { /* ok */ }
    }
    return true;
  },

  async updateSettings(settings: any) {
    if (settings.exposure !== undefined) state.settings.exposure = settings.exposure;
    if (settings.gain !== undefined) state.settings.gain = settings.gain;
    if (settings.focus !== undefined) state.settings.focus = settings.focus;
    if (activeDriver) {
      try { await activeDriver.updateSettings(settings); } catch { /* ok */ }
    }
    return true;
  },

  async getCameraStream() {
    if (!activeDriver || !state.currentCamera) throw new Error('Not connected');
    const caps = await activeDriver.getCapabilities();
    return {
      type: activeDriver.name === 'ToupCamDriver' ? 'toupcam_sdk' : 'generic_camera',
      cameraId: state.currentCamera.id,
      cameraName: state.currentCamera.name,
      resolution: state.currentCamera.resolution,
      useWebAPI: !activeDriver.requiresNativeAddon,
      capabilities: {
        liveStream: caps.canStream,
        highResolution: caps.resolutions.length > 1,
        professionalControls: activeDriver.supportLevel === 'advanced',
        exposureControl: caps.canControlExposure,
      },
    };
  },

  async getLatestFrame() {
    if (!latestFrame) return null;
    const dataStr = Buffer.isBuffer(latestFrame.data) ? latestFrame.data.toString('base64') : '';
    return {
      data: dataStr,
      width: latestFrame.width,
      height: latestFrame.height,
      timestamp: latestFrame.timestamp,
    };
  },

  async getLatestCapturedImage() { return handlers.getLatestFrame(); },

  async setFrameCallbackForRenderer() { return true; },

  async setFrameSkipInterval(interval: number) { return { interval }; },

  async getFrameSkipSettings() { return { interval: 1 }; },
};

// ── Main message loop ────────────────────────────────────────────────────

process.on('message', async (msg: any) => {
  if (!msg || typeof msg.id === 'undefined') return;
  const { id, method, args } = msg;
  const handler = handlers[method];

  if (!handler) {
    send({ id, ok: false, error: `Unknown method: ${method}` });
    return;
  }

  try {
    const result = await handler(...(args || []));
    send({ id, ok: true, result });
  } catch (err: any) {
    console.error(`📷 Camera utility: ${method} failed:`, err.message);
    send({ id, ok: false, error: err.message || String(err) });
  }
});

// Crash handler — log and exit cleanly (main process will restart us)
process.on('uncaughtException', (err) => {
  console.error('📷 Camera utility CRASH:', err.message, err.stack);
  send({ type: 'crash', error: err.message });
  process.exit(1);
});

// Never outlive the parent. If the main process dies, the IPC channel is
// closed — exit so we release the camera instead of leaving an orphan that
// blocks the next launch (Toupcam_Open then fails).
process.on('disconnect', () => {
  console.log('📷 Camera utility: parent disconnected, exiting');
  process.exit(0);
});

send({ type: 'ready' });
console.log('📷 Camera utility: drivers loaded, awaiting commands');
