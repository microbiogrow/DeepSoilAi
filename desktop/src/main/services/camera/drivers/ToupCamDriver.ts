// src/main/services/camera/drivers/ToupCamDriver.ts

import * as path from 'path';
import * as fs from 'fs';
import { execFileSync } from 'child_process';
import { ICameraDriver, CameraCapabilities } from './ICameraDriver';
import { CameraDevice, FrameData } from '../types';

let ToupCamCamera: any = null;
let addonLoaded = false;

function isToupCamUsbPresent(): boolean {
  if (process.platform !== 'darwin') return true;
  try {
    const output = execFileSync('/usr/sbin/ioreg', ['-p', 'IOUSB', '-l', '-w', '0'], {
      encoding: 'utf8',
      timeout: 10000,
      maxBuffer: 8 * 1024 * 1024,
    });
    // ToupTek USB vendor ID is 0x0547 (1351 decimal).
    return /"idVendor"\s*=\s*1351\b/.test(output);
  } catch {
    return false;
  }
}

try {
  const resourcesPath = process.env.DEEPSOIL_RESOURCES_PATH || process.resourcesPath;
  const isDev = process.env.NODE_ENV === 'development' || !resourcesPath;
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
      path.join(resourcesPath!, 'native/toupcam-addon'),
      path.join(resourcesPath!, 'app.asar.unpacked/native/toupcam-addon'),
      path.join(path.dirname(process.execPath), '..', 'Resources', 'native/toupcam-addon'),
    ];
    // In production, the dylib is in Resources/sdk/toupcam/mac/
    sdkDylibDir = path.join(resourcesPath!, 'sdk', 'toupcam', 'mac');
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
  private activeCamId: string | null = null;
  private lastResolution?: string;
  private latestLiveFrame: FrameData | null = null;
  private streaming = false;
  private captureListeners: Array<(frame: FrameData) => void> = [];

  async detect(): Promise<CameraDevice[]> {
    if (!addonLoaded || !ToupCamCamera) {
      return [];
    }

    // Toupcam_EnumV2 can block on some macOS/USB combinations, so first
    // check the USB inventory for the ToupTek vendor ID (0x0547 / 1351).
    if (!isToupCamUsbPresent()) {
      console.log('⚠️ ToupCamDriver: No ToupTek USB device present');
      return [];
    }

    const probeCamera = new ToupCamCamera();
    try {
      const cameraInfo = await probeCamera.open();
      if (!cameraInfo || cameraInfo.success === false) {
        console.log('⚠️ ToupCamDriver: Camera probe returned success=false');
        return [];
      }
      await probeCamera.stop();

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
        camId: this.activeCamId || undefined,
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
      const cameraInfo = await this.nativeCamera.open(this.activeCamId || undefined);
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
      this.streaming = false;
      return true;
    }
    try {
      await this.nativeCamera.stop();
      this.nativeCamera = null;
      this.streaming = false;
      return true;
    } catch (error) {
      console.error('Error disconnecting ToupCam:', error);
      this.nativeCamera = null;
      this.streaming = false;
      return false;
    }
  }

  async startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean> {
    if (!this.nativeCamera) return false;
    if (this.streaming) return true;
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
      this.streaming = !!started;
      return !!started;
    } catch (error) {
      console.error('Error starting ToupCam preview:', error);
      this.streaming = false;
      return false;
    }
  }

  async stopPreview(): Promise<boolean> {
    if (!this.nativeCamera) return true;
    try {
      await this.nativeCamera.stop();
      this.streaming = false;
      this.latestLiveFrame = null;
      this.captureListeners = [];
      return true;
    } catch (error) {
      this.streaming = false;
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
