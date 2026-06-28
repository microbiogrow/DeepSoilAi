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

// ── Outgoing messages ────────────────────────────────────────────────────

function send(msg: any): void {
  if (process.send) process.send(msg);
}

function sendFrame(frameData: any): void {
  if (!frameData) return;
  latestFrame = frameData;
  const dataStr = Buffer.isBuffer(frameData.data)
    ? frameData.data.toString('base64')
    : '';
  send({
    type: 'frame',
    data: dataStr,
    width: frameData.width,
    height: frameData.height,
    timestamp: frameData.timestamp,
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
    return cameraDriverManager.getDiagnostics();
  },

  async getStatus() {
    return { ...state };
  },

  async connectToCamera(cameraId: string) {
    if (activeDriver && state.isConnected) {
      try { await activeDriver.disconnect(); } catch { /* ok */ }
    }

    const driver = cameraDriverManager.getDriverForDevice(cameraId);
    if (!driver) throw new Error(`No driver for camera ${cameraId}`);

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

    const connected = await driver.connect(cameraId);
    if (!connected) throw new Error('Driver failed to connect');

    activeDriver = driver;
    state.isConnected = true;
    state.isPreviewActive = false;
    state.currentCamera = { ...device, connected: true };
    latestFrame = null;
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
    sendState();
    return true;
  },

  async startCameraPreview() {
    if (!activeDriver || !state.isConnected) throw new Error('Not connected');
    const started = await activeDriver.startPreview((frameData: any) => sendFrame(frameData));
    if (!started) throw new Error('Preview start failed');
    state.isPreviewActive = true;
    sendState();
    return true;
  },

  async stopCameraPreview() {
    if (!activeDriver || !state.isPreviewActive) return true;
    try { await activeDriver.stopPreview(); } catch { /* ok */ }
    state.isPreviewActive = false;
    sendState();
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
    // Video capture orchestrated by main process MediaCaptureService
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

send({ type: 'ready' });
console.log('📷 Camera utility: drivers loaded, awaiting commands');
