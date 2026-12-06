// src/main/services/camera/drivers/GenericCameraDriver.ts

import { ICameraDriver, CameraCapabilities } from './ICameraDriver';
import { CameraDevice, FrameData } from '../../camera';
import * as path from 'path';
import * as fs from 'fs';

type GenericCameraWrapper = {
  new (): GenericCameraInstance;
  detect: () => Promise<any[]> | any[];
};

type GenericCameraInstance = {
  open: (deviceId: string) => Promise<{ success: boolean; width?: number; height?: number; error?: string }>;
  close: () => Promise<void | boolean | { success: boolean }>;
  startStream: (cb: (frame: FrameData) => void) => Promise<boolean> | boolean;
  stopStream: () => Promise<boolean> | boolean;
  captureStillImage: () => Promise<FrameData> | FrameData;
  getExposure: () => Promise<number>;
  setExposure: (value: number) => Promise<{ success: boolean }>;
  getGain: () => Promise<number>;
  setGain: (value: number) => Promise<{ success: boolean }>;
  getWhiteBalance: () => Promise<number>;
  setWhiteBalance: (value: number) => Promise<{ success: boolean }>;
};

let GenericCamera: GenericCameraWrapper | null = null;
let genericAddonLoaded = false;

const tryLoadGenericAddon = () => {
  const resourcesPath = process.env.DEEPSOIL_RESOURCES_PATH || process.resourcesPath;
  const isDev = process.env.NODE_ENV === 'development' || !resourcesPath;
  const candidatePaths: string[] = [];

  if (isDev) {
    candidatePaths.push(
      path.resolve(__dirname, '../../../../native/generic-camera-addon'),
      path.resolve(process.cwd(), 'native/generic-camera-addon')
    );
  } else {
    candidatePaths.push(
      path.join(resourcesPath!, 'native/generic-camera-addon'),
      path.join(resourcesPath!, 'app.asar.unpacked/native/generic-camera-addon'),
      path.join(path.dirname(process.execPath), '..', 'Resources', 'native/generic-camera-addon')
    );
  }

  for (const candidate of candidatePaths) {
    try {
      if (!fs.existsSync(candidate)) {
        continue;
      }
      const genericCameraModule = require(candidate);
      if (genericCameraModule?.GenericCamera) {
        GenericCamera = genericCameraModule.GenericCamera;
        genericAddonLoaded = true;
        console.log(`✅ Generic camera addon loaded from: ${candidate}`);
        return;
      }
    } catch (err) {
      console.warn(`⚠️ Failed to load generic camera addon from ${candidate}:`, err);
    }
  }

  // Fallback attempt using original relative path for legacy setups
  try {
    const fallbackModule = require('../../../../native/generic-camera-addon');
    if (fallbackModule?.GenericCamera) {
      GenericCamera = fallbackModule.GenericCamera;
      genericAddonLoaded = true;
      console.log('✅ Generic camera addon loaded via legacy relative path.');
      return;
    }
  } catch (err) {
    console.warn('⚠️ Legacy generic camera addon path failed as well.', err);
  }

  console.warn('⚠️ Generic camera addon not yet built or failed to load from any known path.');
};

tryLoadGenericAddon();


export class GenericCameraDriver implements ICameraDriver {
  readonly name = 'GenericCameraDriver';
  readonly manufacturer = 'Generic';
  readonly supportLevel = 'advanced' as const;
  readonly requiresNativeAddon = true; // Will be true for mac/win

  private nativeCamera: GenericCameraInstance | null = null;
  private activeDeviceId: string | null = null;
  private lastResolution?: string;

  async detect(): Promise<CameraDevice[]> {
    if (process.platform === 'darwin' && genericAddonLoaded && GenericCamera) {
      try {
        const devices = await GenericCamera.detect();
        return devices.map((d: any) => ({
          id: d.id,
          name: d.name,
          type: 'webcam',
          manufacturer: d.manufacturer || 'macOS',
          connected: false,
          driverName: this.name,
        }));
      } catch (e) {
        console.error('Error detecting cameras with AVFoundation:', e);
        return [];
      }
    } else if (process.platform === 'linux') {
        try {
            const v4l2 = require('v4l2-camera');
            const cams = v4l2.discover();
            return cams.map((cam: any, index: number) => ({
                id: `v4l2-cam-${index}`,
                name: cam.name || `V4L2 Camera ${index}`,
                type: 'webcam',
                manufacturer: 'V4L2',
                resolution: `${cam.width}x${cam.height}`,
                connected: false,
                driverName: this.name,
            }));
        } catch (e) {
            console.log("v4l2-camera not installed or failed.", e);
            return [];
        }
    }
    return [];
  }

    async connect(deviceId: string): Promise<boolean> {
    if (!genericAddonLoaded || !GenericCamera) {
      console.warn('Generic camera addon unavailable.');
      return false;
    }

    try {
      this.nativeCamera = new GenericCamera();
      const result = await this.nativeCamera.open(deviceId);

      if (result?.success) {
        this.activeDeviceId = deviceId;
        if (result.width && result.height) {
          this.lastResolution = `${result.width}x${result.height}`;
        }
        return true;
      }

      console.error('Failed to open generic camera:', result?.error || 'Unknown error');
      this.nativeCamera = null;
      return false;
    } catch (error) {
      console.error('Error connecting to generic camera:', error);
      this.nativeCamera = null;
      return false;
    }
  }

  async disconnect(): Promise<boolean> {
    if (!this.nativeCamera) {
      return true;
    }

    try {
      await this.nativeCamera.stopStream();
      await this.nativeCamera.close();
    } catch (error) {
      console.warn('Error disconnecting generic camera:', error);
    } finally {
      this.nativeCamera = null;
      this.activeDeviceId = null;
    }

    return true;
  }

  async startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean> {
    if (!this.nativeCamera) {
      console.error('Cannot start preview. Camera not connected.');
      return false;
    }

    try {
      await this.nativeCamera.startStream(frameCallback);
      return true;
    } catch (error) {
      console.error('Failed to start generic camera preview:', error);
      return false;
    }
  }

  async stopPreview(): Promise<boolean> {
    if (!this.nativeCamera) {
      return true;
    }

    try {
      await this.nativeCamera.stopStream();
    } catch (error) {
      console.warn('Error stopping generic camera preview:', error);
      return false;
    }

    return true;
  }

  async capture(): Promise<FrameData> {
    if (!this.nativeCamera) {
      throw new Error('Camera not connected');
    }

    const frame = await this.nativeCamera.captureStillImage();
    if (!frame) {
      throw new Error('Failed to capture frame');
    }
    return frame;
  }

  async getCapabilities(): Promise<CameraCapabilities> {
    const defaultResolution = this.lastResolution || '640x480';

    // Probe actual capabilities from the native device
    let canExp = false;
    let canGain = false;
    if (this.nativeCamera) {
      try { const e = await this.nativeCamera.getExposure(); if (e >= 0) canExp = true; } catch {}
      try { const g = await this.nativeCamera.getGain(); if (g >= 0) canGain = true; } catch {}
    }

    return {
      resolutions: [defaultResolution],
      exposure: canExp ? { min: 1, max: 1000000, step: 1 } : { min: 0, max: 0, step: 0 },
      gain: canGain ? { min: 1, max: 3200, step: 1 } : { min: 0, max: 0, step: 0 },
      focus: { min: 0, max: 0, step: 0 },
      canStream: true,
      canCapture: true,
      canControlExposure: canExp,
      canControlGain: canGain,
      canControlFocus: false,
    };
  }

  async getSettings(): Promise<Partial<any>> {
    if (!this.nativeCamera) return {};
    const settings: any = {};
    try { settings.exposure = await this.nativeCamera.getExposure(); } catch {}
    try { settings.gain = await this.nativeCamera.getGain(); } catch {}
    try { settings.focus = await this.nativeCamera.getWhiteBalance(); } catch {}
    return settings;
  }

  async updateSettings(settings: Partial<any>): Promise<boolean> {
    if (!this.nativeCamera) return false;
    try {
      if (settings.exposure !== undefined) await this.nativeCamera.setExposure(settings.exposure);
      if (settings.gain !== undefined) await this.nativeCamera.setGain(settings.gain);
      if (settings.focus !== undefined) await this.nativeCamera.setWhiteBalance(settings.focus);
      return true;
    } catch (err) {
      console.warn('GenericCameraDriver.updateSettings error:', err);
      return false;
    }
  }
}
