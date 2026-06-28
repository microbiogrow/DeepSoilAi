/**
 * UvcCameraDriver — ICameraDriver implementation using libuvc (BSD-licensed).
 *
 * Provides full UVC property control (exposure, gain, white balance) for
 * any UVC-compliant USB camera. Falls through cleanly if libuvc is not
 * installed — the Legacy GenericCameraDriver handles basic fallback.
 */

import * as path from 'path';
import * as fs from 'fs';
import { ICameraDriver, CameraCapabilities } from './ICameraDriver';
import { CameraDevice, CameraState, FrameData } from '../../camera';

// ── Dynamic addon loading (same pattern as GenericCameraDriver) ──────────────

type UvcCameraWrapper = {
  new (): UvcCameraInstance;
  detect: () => Promise<any[]>;
};

type UvcCameraInstance = {
  open: (deviceId: string) => Promise<{ success: boolean; deviceId: string }>;
  close: () => Promise<{ success: boolean }>;
  startStream: (cb: (frame: FrameData) => void) => Promise<{ success: boolean }>;
  stopStream: () => Promise<{ success: boolean }>;
  captureStill: () => Promise<FrameData>;
  getExposure: () => Promise<number>;
  setExposure: (value: number) => Promise<{ success: boolean }>;
  getGain: () => Promise<number>;
  setGain: (value: number) => Promise<{ success: boolean }>;
  getWhiteBalance: () => Promise<number>;
  setWhiteBalance: (temperature: number) => Promise<{ success: boolean }>;
  getSupportedFormats: () => Promise<any[]>;
};

let UvcCamera: UvcCameraWrapper | null = null;
let uvcAddonLoaded = false;

const tryLoadUvcAddon = () => {
  const isDev = process.env.NODE_ENV === 'development' || !process.resourcesPath;
  const candidatePaths: string[] = [];

  if (isDev) {
    candidatePaths.push(
      path.resolve(__dirname, '../../../../native/uvc-addon'),
      path.resolve(process.cwd(), 'native/uvc-addon'),
    );
  } else if (process.resourcesPath) {
    candidatePaths.push(
      path.join(process.resourcesPath, 'native/uvc-addon'),
      path.join(process.resourcesPath, 'app.asar.unpacked/native/uvc-addon'),
      path.join(path.dirname(process.execPath), '..', 'Resources', 'native/uvc-addon'),
    );
  }

  for (const candidate of candidatePaths) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const mod = require(candidate);
      if (mod && (mod.UvcCamera || mod.isUvcAvailable?.())) {
        UvcCamera = mod.UvcCamera || mod.default?.UvcCamera;
        uvcAddonLoaded = true;
        console.log(`✅ UvcCameraDriver: addon loaded from ${candidate}`);
        return;
      }
    } catch (err) {
      console.warn(`⚠️ UvcCameraDriver: failed to load addon from ${candidate}`);
    }
  }

  console.warn('⚠️ UvcCameraDriver: native addon not available. libuvc not installed?');
};

tryLoadUvcAddon();

// ── Driver Implementation ────────────────────────────────────────────────────

export class UvcCameraDriver implements ICameraDriver {
  readonly name = 'UvcCameraDriver';
  readonly manufacturer = 'UVC (libuvc)';
  readonly supportLevel = 'advanced' as const;
  readonly requiresNativeAddon = true; // false when uvcAddonLoaded is false

  get requiresNativeAddonActual(): boolean {
    return !uvcAddonLoaded;
  }

  private nativeCamera: UvcCameraInstance | null = null;
  private activeDeviceId: string | null = null;
  private lastResolution?: string;

  // ── detect ────────────────────────────────────────────────────────────────

  async detect(): Promise<CameraDevice[]> {
    if (!uvcAddonLoaded) {
      console.log('⚠️ UvcCameraDriver: addon not loaded, skipping detection');
      return [];
    }

    try {
      // Use static detect from the addon module
      const mod = require('../../../../native/uvc-addon');
      const detected = await mod.detectUvcCameras();
      if (!detected || detected.length === 0) {
        console.log('⚠️ UvcCameraDriver: no UVC devices found');
        return [];
      }

      return detected.map((d: any) => ({
        id: `uvc-${d.vid}-${d.pid}-${d.serialNumber || Date.now()}`,
        name: d.name || 'UVC Camera',
        type: 'webcam' as const,
        manufacturer: d.manufacturer || 'UVC Device',
        resolution: undefined,
        connected: false,
        driverName: this.name,
      }));
    } catch (err) {
      console.warn('⚠️ UvcCameraDriver: detection failed:', (err as Error).message);
      return [];
    }
  }

  // ── connect ───────────────────────────────────────────────────────────────

  async connect(deviceId: string): Promise<boolean> {
    if (!uvcAddonLoaded) {
      console.warn('⚠️ UvcCameraDriver: cannot connect — addon not loaded');
      return false;
    }

    try {
      // Disconnect existing
      if (this.nativeCamera) {
        await this.disconnect();
      }

      this.nativeCamera = new UvcCamera!();

      // Extract the raw device ID from our enriched format
      // Our format: "uvc-VID-PID-serial"
      // libuvc format: "VID:PID:serial"
      let rawDeviceId = deviceId;
      if (deviceId.startsWith('uvc-')) {
        const parts = deviceId.substring(4).split('-');
        if (parts.length >= 3) {
          rawDeviceId = `${parts[0]}:${parts[1]}:${parts.slice(2).join('-')}`;
        }
      }

      const result = await this.nativeCamera.open(rawDeviceId);
      if (result?.success) {
        this.activeDeviceId = deviceId;
        console.log(`✅ UvcCameraDriver: connected to ${deviceId}`);
        return true;
      }

      console.error('❌ UvcCameraDriver: failed to open camera');
      this.nativeCamera = null;
      return false;
    } catch (err) {
      console.error('❌ UvcCameraDriver: connection error:', (err as Error).message);
      this.nativeCamera = null;
      return false;
    }
  }

  // ── disconnect ────────────────────────────────────────────────────────────

  async disconnect(): Promise<boolean> {
    if (!this.nativeCamera) return true;

    try {
      await this.nativeCamera.stopStream();
      await this.nativeCamera.close();
    } catch (err) {
      console.warn('⚠️ UvcCameraDriver: disconnect warning:', (err as Error).message);
    } finally {
      this.nativeCamera = null;
      this.activeDeviceId = null;
    }
    return true;
  }

  // ── startPreview ──────────────────────────────────────────────────────────

  async startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean> {
    if (!this.nativeCamera) {
      console.error('❌ UvcCameraDriver: cannot start preview — camera not connected');
      return false;
    }

    try {
      const result = await this.nativeCamera.startStream(frameCallback);
      if (result?.success) {
        console.log('✅ UvcCameraDriver: preview started');
        return true;
      }
      console.error('❌ UvcCameraDriver: startStream returned false');
      return false;
    } catch (err) {
      console.error('❌ UvcCameraDriver: start preview error:', (err as Error).message);
      return false;
    }
  }

  // ── stopPreview ───────────────────────────────────────────────────────────

  async stopPreview(): Promise<boolean> {
    if (!this.nativeCamera) return true;
    try {
      await this.nativeCamera.stopStream();
    } catch (err) {
      console.warn('⚠️ UvcCameraDriver: stop preview warning:', (err as Error).message);
    }
    return true;
  }

  // ── capture ───────────────────────────────────────────────────────────────

  async capture(): Promise<FrameData> {
    if (!this.nativeCamera) {
      throw new Error('UVC camera not connected for capture');
    }

    const frame = await this.nativeCamera.captureStill();
    if (!frame) {
      throw new Error('Failed to capture frame from UVC camera');
    }

    if (frame.width && frame.height) {
      this.lastResolution = `${frame.width}x${frame.height}`;
    }

    return frame;
  }

  // ── getCapabilities ───────────────────────────────────────────────────────

  async getCapabilities(): Promise<CameraCapabilities> {
    const defaultResolution = this.lastResolution || '640x480';

    let exposure = { min: 0, max: 0, step: 0 };
    let gain = { min: 0, max: 0, step: 0 };

    if (this.nativeCamera) {
      try {
        const expVal = await this.nativeCamera.getExposure();
        if (expVal >= 0) {
          exposure = { min: 1, max: 10000, step: 1 };
        }
      } catch { /* ignore */ }
      try {
        const gainVal = await this.nativeCamera.getGain();
        if (gainVal >= 0) {
          gain = { min: 0, max: 255, step: 1 };
        }
      } catch { /* ignore */ }
    }

    return {
      resolutions: [defaultResolution],
      exposure,
      gain,
      focus: { min: 0, max: 0, step: 0 },
      canStream: true,
      canCapture: true,
      canControlExposure: exposure.max > 0,
      canControlGain: gain.max > 0,
      canControlFocus: false,
    };
  }

  // ── getSettings ───────────────────────────────────────────────────────────

  async getSettings(): Promise<Partial<CameraState['settings']>> {
    if (!this.nativeCamera) return {};

    const settings: Partial<CameraState['settings']> = {};

    try {
      const exposure = await this.nativeCamera.getExposure();
      if (exposure >= 0) settings.exposure = exposure;
    } catch { /* ignore */ }

    try {
      const gain = await this.nativeCamera.getGain();
      if (gain >= 0) settings.gain = gain;
    } catch { /* ignore */ }

    return settings;
  }

  // ── updateSettings ────────────────────────────────────────────────────────

  async updateSettings(settings: Partial<CameraState['settings']>): Promise<boolean> {
    if (!this.nativeCamera) return false;

    try {
      if (settings.exposure !== undefined) {
        await this.nativeCamera.setExposure(settings.exposure);
      }
      if (settings.gain !== undefined) {
        await this.nativeCamera.setGain(settings.gain);
      }
      return true;
    } catch (err) {
      console.warn('⚠️ UvcCameraDriver: updateSettings error:', (err as Error).message);
      return false;
    }
  }
}
