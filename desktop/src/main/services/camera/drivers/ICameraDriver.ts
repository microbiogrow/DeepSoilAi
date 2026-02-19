// src/main/services/camera/drivers/ICameraDriver.ts

import { CameraDevice, CameraState, FrameData } from '../../camera';

export interface CameraCapabilities {
  resolutions: string[];
  exposure: { min: number; max: number; step: number };
  gain: { min: number; max: number; step: number };
  focus: { min: number; max: number; step: number };
  canStream: boolean;
  canCapture: boolean;
  canControlExposure: boolean;
  canControlGain: boolean;
  canControlFocus: boolean;
}

export interface ICameraDriver {
  readonly name: string;
  readonly manufacturer: string;
  readonly supportLevel: 'basic' | 'advanced';
  readonly requiresNativeAddon: boolean;

  detect(): Promise<CameraDevice[]>;
  connect(deviceId: string): Promise<boolean>;
  disconnect(): Promise<boolean>;
  startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean>;
  stopPreview(): Promise<boolean>;
  capture(): Promise<FrameData>;
  getCapabilities(): Promise<CameraCapabilities>;
  getSettings(): Promise<Partial<CameraState['settings']>>;
  updateSettings(settings: Partial<CameraState['settings']>): Promise<boolean>;
}
