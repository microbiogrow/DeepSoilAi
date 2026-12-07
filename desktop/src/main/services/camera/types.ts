/**
 * Shared camera domain types.
 *
 * These used to live in the monolithic `services/camera.ts` (a legacy
 * CameraSDKService). The live implementation is the isolated utility process
 * (`utility/camera-utility.ts`) plus `CameraDriverManager`; only the types
 * are shared.
 */

export interface CameraDevice {
  id: string;
  name: string;
  type: 'microscope' | 'usb' | 'webcam';
  manufacturer?: string;
  resolution?: string;
  connected: boolean;
  driverName?: string; // Identifies which driver handles this device
  camId?: string; // Native SDK camera ID where applicable
}

export interface CameraState {
  isConnected: boolean;
  isPreviewActive: boolean;
  currentCamera?: CameraDevice;
  settings: {
    exposure: number;
    gain: number;
    focus: number;
  };
}

export interface FrameData {
  data: Buffer;
  width: number;
  height: number;
  timestamp: number;
}
