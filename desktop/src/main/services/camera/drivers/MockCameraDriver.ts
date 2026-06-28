/**
 * MockCameraDriver — ICameraDriver implementation providing synthetic
 * camera devices and test pattern frames when no hardware is available.
 *
 * Always-available, lowest priority fallback. Registered last in the
 * driver list so it only activates when no real driver claims a camera.
 */

import { ICameraDriver, CameraCapabilities } from './ICameraDriver';
import { CameraDevice, FrameData, CameraState } from '../../camera';

// Generate a colored test pattern frame (not just black)
function generateTestPattern(width = 640, height = 480): Buffer {
  const size = width * height * 3; // RGB24
  const buffer = Buffer.alloc(size);
  const now = Date.now();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 3;
      // Generate a moving color gradient pattern
      const cx = (x + (now / 50) | 0) % width;
      const cy = (y + (now / 80) | 0) % height;
      const r = ((cx / width) * 255) | 0;
      const g = ((cy / height) * 255) | 0;
      const b = (((cx + cy) / (width + height)) * 255) | 0;

      // Draw grid lines every 64px
      const drawGrid = (x % 64 < 2) || (y % 64 < 2);
      // Draw crosshair at center
      const crosshair = Math.abs(x - width / 2) < 2 || Math.abs(y - height / 2) < 2;

      buffer[offset] = drawGrid ? 128 : r;     // R
      buffer[offset + 1] = drawGrid ? 128 : g; // G
      buffer[offset + 2] = crosshair ? 255 : (drawGrid ? 128 : b); // B
    }
  }

  return buffer;
}

function generateTestPatternFrame(width = 640, height = 480): FrameData {
  return {
    data: generateTestPattern(width, height),
    width,
    height,
    timestamp: Date.now(),
  };
}

export class MockCameraDriver implements ICameraDriver {
  readonly name = 'MockCameraDriver';
  readonly manufacturer = 'Demo';
  readonly supportLevel = 'basic' as const;
  readonly requiresNativeAddon = false;

  private isConnected = false;
  private isStreaming = false;
  private streamTimer: ReturnType<typeof setInterval> | null = null;
  private frameCallback: ((frame: FrameData) => void) | null = null;
  private resolution = '640x480';
  private syntheticExposure = 15000;
  private syntheticGain = 1.0;

  async detect(): Promise<CameraDevice[]> {
    console.log('🎭 MockCameraDriver: returning synthetic camera');
    return [{
      id: 'mock-camera-1',
      name: 'Demo Camera (Test Pattern)',
      type: 'webcam',
      manufacturer: 'DeepSoilAI Demo',
      resolution: this.resolution,
      connected: false,
      driverName: this.name,
    }];
  }

  async connect(deviceId: string): Promise<boolean> {
    if (deviceId !== 'mock-camera-1') return false;
    this.isConnected = true;
    console.log('🎭 MockCameraDriver: connected');
    return true;
  }

  async disconnect(): Promise<boolean> {
    await this.stopPreview();
    this.isConnected = false;
    console.log('🎭 MockCameraDriver: disconnected');
    return true;
  }

  async startPreview(frameCallback: (frame: FrameData) => void): Promise<boolean> {
    if (!this.isConnected) return false;

    this.isStreaming = true;
    this.frameCallback = frameCallback;

    // Generate frames at ~8 FPS
    this.streamTimer = setInterval(() => {
      if (!this.isStreaming || !this.frameCallback) return;
      const frame = generateTestPatternFrame(640, 480);
      this.frameCallback(frame);
    }, 125);

    console.log('🎭 MockCameraDriver: preview started (test pattern @ ~8 FPS)');
    return true;
  }

  async stopPreview(): Promise<boolean> {
    this.isStreaming = false;
    if (this.streamTimer) {
      clearInterval(this.streamTimer);
      this.streamTimer = null;
    }
    this.frameCallback = null;
    console.log('🎭 MockCameraDriver: preview stopped');
    return true;
  }

  async capture(): Promise<FrameData> {
    if (!this.isConnected) {
      throw new Error('MockCameraDriver: not connected');
    }
    // Generate a higher-res capture than live preview
    return generateTestPatternFrame(1920, 1080);
  }

  async getCapabilities(): Promise<CameraCapabilities> {
    return {
      resolutions: ['640x480', '1280x720', '1920x1080'],
      exposure: { min: 1, max: 100000, step: 1 },
      gain: { min: 0, max: 10, step: 0.1 },
      focus: { min: 0, max: 1, step: 0.01 },
      canStream: true,
      canCapture: true,
      canControlExposure: true,
      canControlGain: true,
      canControlFocus: true,
    };
  }

  async getSettings(): Promise<Partial<CameraState['settings']>> {
    return {
      exposure: this.syntheticExposure,
      gain: this.syntheticGain,
      focus: 0.5,
    };
  }

  async updateSettings(settings: Partial<CameraState['settings']>): Promise<boolean> {
    if (settings.exposure !== undefined) this.syntheticExposure = settings.exposure;
    if (settings.gain !== undefined) this.syntheticGain = settings.gain;
    return true;
  }
}
