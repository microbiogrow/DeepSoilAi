import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { StorageService } from './storage';
import { DatabaseServiceInterface } from './database-interface';

/**
 * Mock Camera SDK Service for production builds
 * This service provides mock data instead of requiring native modules
 */
export default class MockCameraService {
  private isConnected: boolean = false;
  private isPreviewActive: boolean = false;
  private availableCameras: any[] = [];
  private selectedCamera: any = null;
  private mainWindow: BrowserWindow | undefined;

  /**
   * Create a new MockCameraService
   */
  constructor(
    private storageService: StorageService,
    private databaseService: DatabaseServiceInterface,
    mainWindow?: BrowserWindow
  ) {
    this.mainWindow = mainWindow;
    
    // Create a mock camera device
    this.availableCameras = [
      {
        id: 'mock-camera-1',
        name: 'Mock ToupCam Camera',
        model: 'MOCK-2000',
        serialNumber: 'MOCK-SN-123456',
        isConnected: false
      }
    ];
    
    console.log('✅ Mock Camera Service initialized with demo cameras');
  }

  /**
   * Get available cameras
   */
  async getAvailableCameras(): Promise<any[]> {
    console.log('📷 Mock: Getting available cameras');
    // Return correctly formatted camera objects to match the UI expectations
    return [{
      id: 'mock-camera-1',
      name: 'Mock ToupCam Camera',
      type: 'microscope',
      manufacturer: 'OMAX',
      resolution: '1920x1080',
      connected: false
    }];
  }

  /**
   * Connect to a camera
   */
  async connectCamera(cameraId: string): Promise<boolean> {
    console.log(`📷 Mock: Connecting to camera ${cameraId}`);
    const camera = this.availableCameras.find(c => c.id === cameraId);
    
    if (camera) {
      camera.isConnected = true;
      this.isConnected = true;
      
      // Format the camera info to match what the UI expects
      this.selectedCamera = {
        id: camera.id,
        name: camera.name,
        type: 'microscope',
        manufacturer: 'OMAX',
        resolution: '1920x1080',
        connected: true
      };
      
      // Send status update to renderer
      this.sendStatusUpdate();
      return true;
    }
    
    return false;
  }

  /**
   * Send status update to renderer
   */
  private sendStatusUpdate(): void {
    if (this.mainWindow) {
      this.mainWindow.webContents.send('camera:update', {
        isConnected: this.isConnected,
        isPreviewActive: this.isPreviewActive,
        currentCamera: this.selectedCamera
      });
      console.log('📷 Mock: Sent status update to renderer', {
        isConnected: this.isConnected,
        isPreviewActive: this.isPreviewActive
      });
    }
  }

  /**
   * Disconnect from the current camera
   */
  async disconnectCamera(): Promise<boolean> {
    console.log('📷 Mock: Disconnecting camera');
    if (this.selectedCamera) {
      this.selectedCamera.isConnected = false;
      this.selectedCamera = null;
    }
    
    this.isConnected = false;
    this.isPreviewActive = false;
    this.sendStatusUpdate();
    return true;
  }

  /**
   * Start camera preview
   */
  async startPreview(): Promise<boolean> {
    console.log('📷 Mock: Starting camera preview');
    this.isPreviewActive = true;
    
    // Notify the renderer that a new frame is available
    if (this.mainWindow) {
      setInterval(() => {
        if (this.isPreviewActive && this.mainWindow) {
          this.mainWindow.webContents.send('camera:frame-available', {
            timestamp: Date.now(),
            width: 1280,
            height: 720
          });
        }
      }, 100); // Send mock frame updates every 100ms

      // Send status update to the renderer
      this.mainWindow.webContents.send('camera:update', {
        isConnected: this.isConnected,
        isPreviewActive: this.isPreviewActive,
        currentCamera: this.selectedCamera
      });
    }
    
    return true;
  }

  /**
   * Stop camera preview
   */
  async stopPreview(): Promise<boolean> {
    console.log('📷 Mock: Stopping camera preview');
    this.isPreviewActive = false;
    this.sendStatusUpdate();
    return true;
  }

  /**
   * Capture a still image
   */
  captureStillImage(options: any = {}): any {
    console.log('📷 Mock: Capturing still image', options);
    
    // Create a mock image path
    const timestamp = new Date().toISOString().replace(/:/g, '-');
    const filename = `capture_${timestamp}.jpg`;
    const mediaDir = path.join(app.getPath('userData'), 'media');
    
    // Ensure the media directory exists
    if (!fs.existsSync(mediaDir)) {
      fs.mkdirSync(mediaDir, { recursive: true });
      console.log(`📷 Mock: Created media directory at ${mediaDir}`);
    }
    
    const savePath = path.join(mediaDir, filename);
    
    // Use a sample image if available, otherwise create an empty file
    try {
      // Try to copy a sample image if available
      const sampleImagesDir = path.join(process.cwd(), 'captures');
      const sampleImages = fs.existsSync(sampleImagesDir) ? 
        fs.readdirSync(sampleImagesDir).filter(f => f.endsWith('.jpg')) : [];
      
      if (sampleImages.length > 0) {
        // Pick a random sample image
        const randomSample = sampleImages[Math.floor(Math.random() * sampleImages.length)];
        fs.copyFileSync(path.join(sampleImagesDir, randomSample), savePath);
      } else {
        // Create an empty file if no samples are available
        fs.writeFileSync(savePath, Buffer.from(''));
      }
      
      return {
        success: true,
        path: savePath,
        filename: filename,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error('Failed to create mock image:', error);
      return {
        success: false,
        error: 'Failed to create mock image'
      };
    }
  }

  /**
   * Get camera status
   */
  getCameraStatus(): any {
    return {
      isConnected: this.isConnected,
      isPreviewActive: this.isPreviewActive,
      selectedCamera: this.selectedCamera,
      stillResolutions: [
        { width: 1920, height: 1080 },
        { width: 1280, height: 720 },
        { width: 800, height: 600 }
      ]
    };
  }

  // ── Aliases for IPC handler compatibility ──
  // IPC handlers call getStatus/connectToCamera/startCameraPreview/stopCameraPreview,
  // but MockCameraService uses getCameraStatus/connectCamera/startPreview/stopPreview.
  // These wrappers ensure the mock works if the real driver fails and falls back.

  getStatus(): any { return this.getCameraStatus(); }
  async connectToCamera(cameraId: string): Promise<boolean> { return this.connectCamera(cameraId); }
  async startCameraPreview(): Promise<boolean> { return this.startPreview(); }
  async stopCameraPreview(): Promise<boolean> { return this.stopPreview(); }

  /**
   * Get camera settings
   * Used by the main process to get camera settings for the API
   */
  getSettings(): any {
    return {
      isConnected: this.isConnected,
      isPreviewActive: this.isPreviewActive,
      selectedCamera: this.selectedCamera,
      availableCameras: this.availableCameras,
      stillResolutions: [
        { width: 1920, height: 1080 },
        { width: 1280, height: 720 },
        { width: 800, height: 600 }
      ],
      frameRate: 30,
      exposure: 150000,
      gain: 1.0,
      whiteBalance: "auto"
    };
  }

  /**
   * Get still image resolutions supported by the camera
   */
  getStillResolutions(): any[] {
    return [
      { width: 1920, height: 1080 },
      { width: 1280, height: 720 },
      { width: 800, height: 600 }
    ];
  }
  
  /**
   * Get exposure setting
   */
  getExposure(): number {
    return 150000; // Default mock exposure in microseconds
  }
  
  /**
   * Set exposure setting
   */
  setExposure(exposure: number): boolean {
    console.log(`📷 Mock: Setting exposure to ${exposure}`);
    return true;
  }
  
  /**
   * Update camera settings
   */
  updateSettings(settings: any): boolean {
    console.log('📷 Mock: Updating camera settings', settings);
    return true;
  }
  
  /**
   * Capture a regular image
   */
  captureImage(options: any = {}): any {
    console.log('📷 Mock: Capturing image', options);
    return this.captureStillImage(options);
  }
  
  /**
   * Capture video for specified duration
   */
  captureVideo(duration: number): any {
    console.log(`📷 Mock: Capturing video for ${duration} seconds`);
    return {
      success: true,
      path: `/tmp/mock-video-${Date.now()}.avi`,
      filename: `mock-video-${Date.now()}.avi`,
      timestamp: Date.now()
    };
  }
  
  /**
   * Capture video in MP4 format
   */
  captureVideoMP4(duration: number, options: any = {}): any {
    console.log(`📷 Mock: Capturing MP4 video for ${duration} seconds`);
    return {
      success: true,
      path: `/tmp/mock-video-${Date.now()}.mp4`,
      filename: `mock-video-${Date.now()}.mp4`,
      timestamp: Date.now()
    };
  }

  /**
   * Called when the app is shutting down - clean up resources
   */
  shutdown(): void {
    this.stopPreview();
    this.disconnectCamera();
    console.log('📷 Mock: Camera service shutdown complete');
  }
}
