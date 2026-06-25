// src/main/services/camera/drivers/ToupCamDriver.ts

import * as path from 'path';
import * as fs from 'fs';
import { ICameraDriver, CameraCapabilities } from './ICameraDriver';
import { CameraDevice, FrameData } from '../../camera';

let ToupCamCamera: any = null;
let addonLoaded = false;

try {
  const isDev = process.env.NODE_ENV === 'development' || !process.resourcesPath;
  let possiblePaths: string[] = [];
  let sdkDylibDir: string | null = null;

  if (isDev) {
    possiblePaths = [
      path.resolve(__dirname, '../../../../native/toupcam-addon'),
      path.resolve(process.cwd(), 'native/toupcam-addon'),
    ];
    // In dev, the dylib is at sdk/toupcam/mac/ relative to the project root
    sdkDylibDir = path.resolve(__dirname, '../../../../sdk/toupcam/mac');
  } else {
    possiblePaths = [
      path.join(process.resourcesPath, 'native/toupcam-addon'),
      path.join(process.resourcesPath, 'app.asar.unpacked/native/toupcam-addon'),
      path.join(path.dirname(process.execPath), '..', 'Resources', 'native/toupcam-addon'),
    ];
    // In production, the dylib is in Resources/sdk/toupcam/mac/
    sdkDylibDir = path.join(process.resourcesPath, 'sdk', 'toupcam', 'mac');
  }

  // The .node links @rpath/libtoupcam.dylib where @rpath = @loader_path,
  // but the dylib lives in sdk/toupcam/mac/, not build/Release/.
  // Add the SDK dylib dir to DYLD_LIBRARY_PATH so the dynamic linker finds it.
  if (sdkDylibDir && fs.existsSync(sdkDylibDir)) {
    try {
      const existing = process.env.DYLD_LIBRARY_PATH || '';
      process.env.DYLD_LIBRARY_PATH = [sdkDylibDir, existing].filter(Boolean).join(':');
      console.log(`🔧 ToupCamDriver: DYLD_LIBRARY_PATH += ${sdkDylibDir}`);
    } catch (_) {}
  }

  for (const addonPath of possiblePaths) {
    try {
      if (fs.existsSync(addonPath)) {
        const addon = require(addonPath);
        if (addon && addon.ToupCamCamera) {
          ToupCamCamera = addon.ToupCamCamera;
          addonLoaded = true;
          console.log(`✅ Successfully loaded ToupCam addon from: ${addonPath}`);
          break;
        }
      }
    } catch (error) {
      console.log(`❌ Failed to load ToupCam addon from ${addonPath}:`, (error as Error).message);
    }
  }

  if (!addonLoaded) {
    console.error('❌ CRITICAL: ToupCam native addon could not be loaded from any path!');
  }
} catch (error) {
  console.error('❌ Error loading ToupCam addon:', error);
}

export class ToupCamDriver implements ICameraDriver {
  readonly name = 'ToupCamDriver';
  readonly manufacturer = 'ToupTek';
  readonly supportLevel = 'advanced' as const;
  readonly requiresNativeAddon = true;

  private nativeCamera: any = null;
  private lastResolution?: string;
  private latestLiveFrame: FrameData | null = null;
  private captureListeners: Array<(frame: FrameData) => void> = [];

  async detect(): Promise<CameraDevice[]> {
    if (!addonLoaded || !ToupCamCamera) {
      return [];
    }

    // Always probe the hardware — don't cache
    const testCamera = new ToupCamCamera();
    try {
      const cameraInfo = await testCamera.open();
      if (!cameraInfo || cameraInfo.success === false) {
        console.log('⚠️ ToupCamDriver: Camera probe returned success=false');
        return [];
      }
      await testCamera.stop();

      if (cameraInfo.width && cameraInfo.height) {
        this.lastResolution = `${cameraInfo.width}x${cameraInfo.height}`;
      }

      const device: CameraDevice = {
        id: 'omax-sdk',
        name: 'OMAX Microscope Camera (SDK)',
        type: 'microscope',
        manufacturer: 'OMAX',
        resolution: this.lastResolution,
        connected: false,
        driverName: this.name,
      };

      console.log(`✅ ToupCamDriver: Detected camera ${this.lastResolution || 'unknown res'}`);
      return [device];
    } catch (error) {
      console.log(`⚠️ ToupCamDriver: No camera detected (${(error as Error).message || error})`);
      return [];
    }
  }

  async connect(deviceId: string): Promise<boolean> {
    if (deviceId !== 'omax-sdk' || !addonLoaded) {
      return false;
    }

    if (this.nativeCamera) {
      await this.disconnect();
    }

    this.nativeCamera = new ToupCamCamera();
    try {
      const cameraInfo = await this.nativeCamera.open();
      if (!cameraInfo || cameraInfo.success === false) {
        this.nativeCamera = null;
        return false;
      }
      if (cameraInfo?.width && cameraInfo?.height) {
        this.lastResolution = `${cameraInfo.width}x${cameraInfo.height}`;
      }
      return true;
    } catch (error) {
      this.nativeCamera = null;
      return false;
    }
  }

  async disconnect(): Promise<boolean> {
    if (!this.nativeCamera) {
      return true;
    }
    try {
      await this.nativeCamera.stop();
      this.nativeCamera = null;
      return true;
    } catch (error) {
      console.error('Error disconnecting ToupCam:', error);
      this.nativeCamera = null;
      return false;
    }
  }

  async startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean> {
    if (!this.nativeCamera) return false;
    try {
      const started = await this.nativeCamera.startStream((frame: FrameData) => {
        this.latestLiveFrame = frame;
        if (this.captureListeners.length > 0) {
          const pending = this.captureListeners.splice(0);
          for (const listener of pending) {
            try {
              listener(frame);
            } catch (_) {}
          }
        }
        frameCallback(frame);
      });
      return !!started;
    } catch (error) {
      console.error('Error starting ToupCam preview:', error);
      return false;
    }
  }

  async stopPreview(): Promise<boolean> {
    if (!this.nativeCamera) return true;
    try {
      await this.nativeCamera.stop();
      this.latestLiveFrame = null;
      this.captureListeners = [];
      return true;
    } catch (error) {
      console.error('Error stopping ToupCam preview:', error);
      return false;
    }
  }

  async capture(): Promise<FrameData> {
    if (!this.nativeCamera) {
      throw new Error('ToupCam camera not connected for capture');
    }

    if (this.latestLiveFrame) {
      return { ...this.latestLiveFrame };
    }

    return new Promise<FrameData>((resolve, reject) => {
      let handler: ((frame: FrameData) => void) | null = null;
      const timer = setTimeout(() => {
        if (handler) {
          const idx = this.captureListeners.indexOf(handler);
          if (idx !== -1) {
            this.captureListeners.splice(idx, 1);
          }
        }
        reject(new Error('Capture timeout waiting for frame'));
      }, 5000);

      handler = (frame: FrameData) => {
        clearTimeout(timer);
        resolve({ ...frame });
      };

      this.captureListeners.push(handler);
    });
  }

  async getCapabilities(): Promise<CameraCapabilities> {
    const defaultResolution = this.lastResolution || '3328x2548';
    return {
      resolutions: [defaultResolution],
      exposure: { min: 1, max: 1000000, step: 1 },
      gain: { min: 1, max: 100, step: 1 },
      focus: { min: 0, max: 1, step: 0.01 },
      canStream: true,
      canCapture: true,
      canControlExposure: true,
      canControlGain: false, // Not implemented in original
      canControlFocus: false, // Not implemented in original
    };
  }

  async getSettings(): Promise<Partial<any>> {
    if (!this.nativeCamera) return {};
    const exposure = await this.nativeCamera.getExposure();
    return { exposure };
  }

  async updateSettings(settings: Partial<any>): Promise<boolean> {
    if (!this.nativeCamera) return false;
    if (settings.exposure !== undefined) {
      return this.nativeCamera.setExposure(settings.exposure);
    }
    return true;
  }
}
