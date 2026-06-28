import { ipcMain, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { cameraDriverManager } from './camera/CameraDriverManager';
import { ToupCamDriver } from './camera/drivers/ToupCamDriver';
import { UvcCameraDriver } from './camera/drivers/UvcCameraDriver';
import { GenericCameraDriver } from './camera/drivers/GenericCameraDriver';
import { MockCameraDriver } from './camera/drivers/MockCameraDriver';
import { ICameraDriver } from './camera/drivers/ICameraDriver';
import { uploadAndLinkMedia } from './cloudSync.js';

// Register drivers in priority order:
// 1. ToupCamDriver — ToupTek/OMAX proprietary (highest quality, most features)
// 2. UvcCameraDriver — libuvc (BSD) any UVC camera with full property control
// 3. GenericCameraDriver — AVFoundation/DirectShow/V4L2 basic fallback
// 4. MockCameraDriver — synthetic test patterns (always available, lowest priority)
cameraDriverManager.registerDriver(new ToupCamDriver());
cameraDriverManager.registerDriver(new UvcCameraDriver());
cameraDriverManager.registerDriver(new GenericCameraDriver());
cameraDriverManager.registerDriver(new MockCameraDriver());

// Camera device interface
export interface CameraDevice {
  id: string;
  name: string;
  type: 'microscope' | 'usb' | 'webcam';
  manufacturer?: string;
  resolution?: string;
  connected: boolean;
  driverName?: string; // Add driver name to identify which driver to use
}

// Camera state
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

// Frame data from native addon
export interface FrameData {
  data: Buffer;
  width: number;
  height: number;
  timestamp: number;
}

/**
 * Modern Camera Service using a driver-based architecture
 */
class CameraSDKService {
  private mainWindow: BrowserWindow | null = null;
  private state: CameraState = {
    isConnected: false,
    isPreviewActive: false,
    settings: {
      exposure: 150000, // Default from our tests (microseconds)
      gain: 1.0,
      focus: 0.5,
    },
  };

  private activeDriver: ICameraDriver | null = null;
  private frameCallback: ((frame: FrameData) => void) | null = null;
  private latestFrame: FrameData | null = null;
  private storageService: any; // Reference to the main storage service
  private databaseService: any; // Reference to the main database service
  private frameSkipCounter: number = 0; // Add frame skipping for performance
  private frameSkipInterval: number = 1; // Default to no skipping for reliable live preview
  private isRecording: boolean = false;
  
  // Cloud sync configuration injected from main process
  private cloudSyncConfig: {
    bucket: string;
    userId: string | null;
    buildCloudPath: (params: any, userId: string | null) => string;
  } | null = null;

  constructor(
    storageService?: any,
    databaseService?: any,
    mainWindow?: BrowserWindow | undefined
  ) {
    this.mainWindow = mainWindow || null;
    this.storageService = storageService;
    this.databaseService = databaseService;
    
    if (databaseService) {
      console.log('📊 Camera service initialized with database service type:', 
        databaseService.constructor ? databaseService.constructor.name : 'unknown');
    } else {
      console.log('📊 Camera service initialized without database service');
    }
    
    console.log('🎥 CameraSDKService initialized with driver manager');
  }

  /**
   * Inject cloud sync dependencies (called from main process after setup)
   */
  setCloudSyncConfig(config: {
    bucket: string;
    userId: string | null;
    buildCloudPath: (params: any, userId: string | null) => string;
  }) {
    this.cloudSyncConfig = config;
    console.log('☁️ Camera service cloud sync configured');
  }

  // ... (rest of the class will be refactored)


  // IPC handlers are now set up in the main process

  /**
   * Send camera status update to the renderer process
   */
  private sendStatusUpdate(): void {
    if (this.mainWindow) {
      this.mainWindow.webContents.send('camera:update', this.state);
    }
  }

  /**
   * Get current camera status
   */
  getStatus(): CameraState {
    return { ...this.state };
  }
  
  /**
   * Alias for getStatus - to match IPC handler expectations
   */
  getCameraStatus(): CameraState {
    return this.getStatus();
  }

  /**
   * Get available cameras from all registered drivers.
   * Also probes raw USB devices in parallel so diagnostics are always available.
   */
  async getAvailableCameras(): Promise<CameraDevice[]> {
    console.log('🔍 Detecting cameras via CameraDriverManager...');

    // Run USB prober in parallel with driver detection for speed
    const [, devices] = await Promise.all([
      cameraDriverManager.probeRawUSB().catch(err => {
        console.warn('⚠️ USB device probe failed (non-critical):', err);
        return null;
      }),
      cameraDriverManager.detectCameras(),
    ]);

    console.log(`✅ Found ${devices.length} camera device(s) via drivers.`);
    return devices;
  }

  /**
   * Get raw USB device inventory (independent of camera SDKs).
   * Returns devices that the OS can see, even if no driver can claim them.
   */
  async getUSBDeviceInventory() {
    return cameraDriverManager.probeRawUSB();
  }

  /**
   * Connect to a camera using the appropriate driver
   */
  async connectToCamera(cameraId: string): Promise<boolean> {
    try {
      console.log(`🔗 Connecting to camera: ${cameraId}`);

      const availableDevices = await this.getAvailableCameras();
      let deviceToConnect = availableDevices.find(d => d.id === cameraId);

      if (!deviceToConnect && cameraId === 'omax-sdk') {
        deviceToConnect = {
          id: 'omax-sdk',
          name: 'OMAX Microscope Camera (SDK)',
          type: 'microscope',
          manufacturer: 'OMAX',
          connected: false,
        };
      }

      if (!deviceToConnect) {
        throw new Error(`Camera with ID ${cameraId} not found.`);
      }

      // A real implementation would use a property on the device object to find the driver
      const driver = cameraDriverManager.getDriverForDevice(cameraId);

      if (!driver) {
        throw new Error(`No driver found for camera ID ${cameraId}`);
      }

      console.log(`🔌 Using driver: ${driver.name}`);

      if (this.activeDriver && this.state.isConnected) {
        await this.activeDriver.disconnect();
      }

      const connected = await driver.connect(cameraId);
      if (connected) {
        this.activeDriver = driver;
        this.state.isConnected = true;
        this.state.isPreviewActive = false;
        this.state.currentCamera = { ...deviceToConnect, connected: true };
        this.latestFrame = null;
        this.frameSkipCounter = 0;
        this.sendStatusUpdate();
        console.log(`✅ Successfully connected to ${deviceToConnect.name}`);
        return true;
      } else {
        throw new Error(`Driver ${driver.name} failed to connect to ${cameraId}`);
      }
    } catch (error) {
      console.error('❌ Failed to connect to camera:', error);
      this.state.isConnected = false;
      this.state.isPreviewActive = false;
      this.state.currentCamera = undefined;
      this.latestFrame = null;
      this.frameSkipCounter = 0;
      this.activeDriver = null;
      this.sendStatusUpdate();
      return false;
    }
  }

  /**
   * Disconnect from camera
   */
  async disconnectCamera(): Promise<boolean> {
    try {
      console.log('🔌 Disconnecting camera...');
      
      if (this.activeDriver && this.state.isConnected) {
        await this.activeDriver.disconnect();
      }

      // Update state
      this.state.isConnected = false;
      this.state.isPreviewActive = false;
      this.state.currentCamera = undefined;
      this.activeDriver = null;
      this.latestFrame = null;
      this.frameCallback = null;
      this.frameSkipCounter = 0;
      this.sendStatusUpdate();

      console.log('✅ Camera disconnected successfully');
      return true;
    } catch (error) {
      console.error('❌ Error disconnecting camera:', error);
      return false;
    }
  }

  /**
   * Start camera preview/streaming
   */
  async startCameraPreview(): Promise<boolean> {
    if (!this.activeDriver || !this.state.isConnected) {
      console.error('Cannot start preview, no active driver or not connected.');
      return false;
    }

    try {
      console.log('📹 Starting camera preview...');
      const previewStarted = await this.activeDriver.startPreview((frameData: FrameData) => {
        this.latestFrame = frameData;
        if (this.frameCallback) {
          this.frameCallback(frameData);
        }
      });

      if (!previewStarted) {
        console.error('❌ Driver reported preview start failure.');
        this.state.isPreviewActive = false;
        this.sendStatusUpdate();
        return false;
      }

      this.state.isPreviewActive = true;
      this.sendStatusUpdate();
      console.log('✅ Camera preview started successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to start camera preview:', error);
      this.state.isPreviewActive = false;
      this.sendStatusUpdate();
      return false;
    }
  }

  /**
   * Stop camera preview
   */
  async stopCameraPreview(): Promise<boolean> {
    if (!this.activeDriver || !this.state.isPreviewActive) {
      return true;
    }
    try {
      console.log('🛑 Stopping camera preview...');
      await this.activeDriver.stopPreview();
      this.state.isPreviewActive = false;
      this.frameCallback = null;
      this.frameSkipCounter = 0;
      this.sendStatusUpdate();
      console.log('✅ Camera preview stopped');
      return true;
    } catch (error) {
      console.error('❌ Error stopping camera preview:', error);
      return false;
    }
  }

  /**
   * Get camera stream info for renderer
   */
  async getCameraStream(): Promise<any> {
    if (!this.state.isConnected || !this.state.currentCamera || !this.activeDriver) {
      throw new Error('Camera not connected');
    }

    const capabilities = await this.activeDriver.getCapabilities();

    // Normalize driver name to stream type the renderer expects
    const driverTypeMap: Record<string, string> = {
      'ToupCamDriver': 'toupcam_sdk',
      'GenericCameraDriver': 'generic_camera',
    };
    const normalizedType = driverTypeMap[this.activeDriver.name] || this.activeDriver.name;

    return {
      type: normalizedType,
      cameraId: this.state.currentCamera.id,
      cameraName: this.state.currentCamera.name,
      resolution: this.state.currentCamera.resolution,
      useWebAPI: !this.activeDriver.requiresNativeAddon,
      captureMethod: this.activeDriver.requiresNativeAddon ? 'native_sdk' : 'os_api',
      capabilities: {
        liveStream: capabilities.canStream,
        highResolution: capabilities.resolutions.length > 1,
        professionalControls: this.activeDriver.supportLevel === 'advanced',
        exposureControl: capabilities.canControlExposure,
      }
    };
  }

  /**
   * Get current exposure setting
   */
  async getExposure(): Promise<number> {
    if (!this.activeDriver) {
      console.log('⚠️ No active driver, returning default exposure');
      return this.state.settings.exposure;
    }
    try {
      const settings = await this.activeDriver.getSettings();
      if (settings.exposure !== undefined) {
        this.state.settings.exposure = settings.exposure;
        return settings.exposure;
      }
      return this.state.settings.exposure;
    } catch (error) {
      console.log('⚠️ Exposure retrieval failed, using default exposure value:', this.state.settings.exposure);
      return this.state.settings.exposure;
    }
  }

  /**
   * Set exposure time (microseconds)
   */
  async setExposure(exposure: number): Promise<boolean> {
    if (!this.activeDriver) {
      throw new Error('No active driver to set exposure');
    }
    try {
      const success = await this.activeDriver.updateSettings({ exposure });
      if (success) {
        this.state.settings.exposure = exposure;
        console.log(`✅ Exposure set to ${exposure}μs`);
      }
      return success;
    } catch (error) {
      console.error('❌ Failed to set exposure:', error);
      return false;
    }
  }

  /**
   * Update camera settings
   */
  async updateSettings(settings: any): Promise<boolean> {
    if (!this.activeDriver) {
      return false;
    }
    try {
      console.log('⚙️ Updating camera settings:', settings);
      return await this.activeDriver.updateSettings(settings);
    } catch (error) {
      console.error('❌ Failed to update settings:', error);
      return false;
    }
  }

  /**
   * Get current camera settings
   */
  async getSettings(): Promise<any> {
    if (!this.activeDriver) {
      return { ...this.state.settings, isConnected: this.state.isConnected, isPreviewActive: this.state.isPreviewActive };
    }
    try {
      const driverSettings = await this.activeDriver.getSettings();
      return {
        ...this.state.settings,
        ...driverSettings,
        frameSkipInterval: this.frameSkipInterval,
        isConnected: this.state.isConnected,
        isPreviewActive: this.state.isPreviewActive,
        currentCamera: this.state.currentCamera,
      };
    } catch (error) {
      console.error('❌ Failed to get settings:', error);
      return {};
    }
  }

  /**
   * Set frame callback for live streaming
   */
  setFrameCallback(callback: (frame: FrameData) => void): void {
    this.frameCallback = callback;
  }

  /**
   * Set frame callback for renderer process via IPC
   */
  setFrameCallbackForRenderer(webContents: Electron.WebContents, callbackId: string): void {
    // Set up frame callback that sends data to renderer
    this.setFrameCallback((frameData: FrameData) => {
      if (webContents.isDestroyed()) {
        return;
      }
      // Frame skipping: only process every Nth frame to reduce load
      this.frameSkipCounter++;
      if (this.frameSkipCounter % this.frameSkipInterval !== 0) {
        return; // Skip this frame
      }

      // Send frame data to renderer process
      webContents.send('camera:frame-data', {
        callbackId,
        frameData: {
          data: frameData.data,
          width: frameData.width,
          height: frameData.height,
          timestamp: frameData.timestamp
        }
      });
    });
  }

  /**
   * Set frame skip interval (higher = fewer frames processed)
   */
  setFrameSkipInterval(interval: number): void {
    this.frameSkipInterval = Math.max(1, interval);
    console.log(`🔧 Frame skip interval set to: ${this.frameSkipInterval} (process every ${this.frameSkipInterval}th frame)`);
  }

  /**
   * Get current frame skip settings
   */
  getFrameSkipSettings(): { interval: number; description: string } {
    return {
      interval: this.frameSkipInterval,
      description: `Processing every ${this.frameSkipInterval}th frame`
    };
  }

  /**
   * Get the latest captured image as a base64 data URL for frontend display.
   * Used by the native capture stream to poll for new images.
   */
  getLatestCapturedImage(): string | null {
    try {
      const frame = this.getLatestFrame();
      if (!frame || !frame.data) return null;
      // Return as a base64 JPEG data URL for direct img src assignment
      const mimeType = 'image/jpeg';
      return `data:${mimeType};base64,${frame.data}`;
    } catch (error) {
      console.error('❌ Error in getLatestCapturedImage:', error);
      return null;
    }
  }

  /**
   * Get the latest captured frame for frontend display
   */
  getLatestFrame(): any {
    try {
      if (!this.latestFrame) {
        console.log('⚠️ No frame available yet');
        return null;
      }

      if (!this.latestFrame.data || !Buffer.isBuffer(this.latestFrame.data)) {
        console.error('❌ Invalid frame data format:', typeof this.latestFrame.data);
        return null;
      }

      // Convert Buffer to base64 for transfer to renderer
      const base64Data = this.latestFrame.data.toString('base64');
      
      return {
        data: base64Data,
        width: this.latestFrame.width || 0,
        height: this.latestFrame.height || 0,
        timestamp: this.latestFrame.timestamp || Date.now(),
        size: this.latestFrame.data.length
      };
    } catch (error) {
      console.error('❌ Error in getLatestFrame:', error);
      return null;
    }
  }

  /**
   * Capture image for frame capture (used by the frame capture system)
   */
  async captureImage(options?: {
    metadata?: {
      sampleId?: string;
      sampleName?: string; // Add sample name for user-friendly filenames
      slideId?: string;
      slideNumber?: number; // Add slide number for directory naming
      slideDescription?: string; // Add slide description for user-friendly directory names
      gridPosition?: string;
      depthLevel?: number;
      mediaNumber?: number;
      userId?: string;
      organisms?: string[];
    };
  }): Promise<{ filePath: string; fileSize?: string }> {
    if (this.isRecording) {
      throw new Error('Video recording is in progress. Please wait for it to finish.');
    }

    try {
      console.log('📸 [FRAME] Capturing image for frame capture...');
      console.log('📸 [FRAME] Metadata received:', JSON.stringify(options?.metadata, null, 2));
      
      // Capture the image using the existing still image capture
      // Pass the enhanced metadata to enable proper filename generation
      const captureOptions = {
        format: 'jpg' as const,
        quality: 85,
        metadata: {
          // Map the frame capture metadata to what saveImageToFile expects
          sampleId: options?.metadata?.sampleId,
          sampleName: options?.metadata?.sampleName, // Pass through sample name for filename generation
          slideId: options?.metadata?.slideId,
          slideNumber: options?.metadata?.slideNumber, // Pass through slide number for directory naming
          slideDescription: options?.metadata?.slideDescription, // Pass through slide description for directory naming
          gridPosition: options?.metadata?.gridPosition,
          depthLevel: options?.metadata?.depthLevel,
          mediaNumber: options?.metadata?.mediaNumber,
          userId: options?.metadata?.userId,
          organisms: options?.metadata?.organisms || []
        }
      };
      
      const result = await this.captureStillImage(captureOptions);
      
      // Check if capture was successful and filepath exists
      if (!result.success || !result.filepath) {
        throw new Error(result.error || 'Failed to capture image');
      }
      
      // IMPORTANT: Create database record for the captured media
      // This ensures the grid position is populated with the captured media
      if (options?.metadata?.sampleId && options?.metadata?.slideId && options?.metadata?.gridPosition) {
        try {
          if (!this.databaseService) {
            throw new Error('Database service is not available.');
          }
          
          // Create media file record in database using the shared instance
          const mediaFile = await this.databaseService.createMediaFile({
            id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            filename: path.basename(result.filepath),
            filePath: result.filepath,
            fileType: 'image',
            fileSize: 0, // Will be calculated later
            timestamp: new Date().toISOString(),
            metadata: options.metadata || {},
            sampleId: options.metadata.sampleId,
            slideId: options.metadata.slideId,
            gridPosition: options.metadata.gridPosition,
            depthLevel: options.metadata.depthLevel || 1,
            mediaNumber: options.metadata.mediaNumber || 1,
            organisms: options.metadata.organisms || [],
          });
          
          console.log('✅ Media file record created in database:', mediaFile);
          
          // Trigger background cloud upload + link immediately after DB insert
          if (this.cloudSyncConfig) {
            const cloudPath = this.cloudSyncConfig.buildCloudPath({
              filename: path.basename(result.filepath),
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel
            }, this.cloudSyncConfig.userId);
            
            // Fire and forget — don't block the capture
            uploadAndLinkMedia({
              filePath: result.filepath,
              filename: path.basename(result.filepath),
              fileSize: mediaFile.fileSize || 0,
              bucket: this.cloudSyncConfig.bucket,
              cloudPath,
              metadata: options.metadata || {},
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel || 1,
              mediaNumber: options.metadata.mediaNumber || 1
            }).then(uploadResult => {
              const statusId = String(mediaFile?.id || path.basename(result.filepath));
              if (uploadResult.ok) {
                console.log('☁️✅ Background upload+link successful for', path.basename(result.filepath));
                if (this.mainWindow) {
                  this.mainWindow.webContents.send('media:upload-status', {
                    id: statusId,
                    ok: true,
                    path: cloudPath,
                    error: null
                  });
                }
              } else {
                console.warn('☁️⚠️ Background upload+link failed:', uploadResult.error);
                if (this.mainWindow) {
                  this.mainWindow.webContents.send('media:upload-status', {
                    id: statusId,
                    ok: false,
                    path: cloudPath,
                    error: uploadResult.error || 'Upload/link failed'
                  });
                }
              }
            }).catch(err => {
              console.error('☁️❌ Background upload+link error:', err);
              if (this.mainWindow) {
                this.mainWindow.webContents.send('media:upload-status', {
                  id: String(mediaFile?.id || path.basename(result.filepath)),
                  ok: false,
                  path: cloudPath,
                  error: err instanceof Error ? err.message : String(err)
                });
              }
            });
          } else {
            console.warn('☁️⚠️ Cloud sync not configured, media will not upload automatically');
          }
        } catch (dbError) {
          console.warn('⚠️ Failed to create database record for media file:', dbError);
          // Don't fail the capture if database record creation fails
        }
      }
      
      // Return the format expected by the frame capture system
      return {
        filePath: result.filepath,
        fileSize: 'unknown' // We'll calculate this later if needed
      };
      
    } catch (error) {
      console.error('❌ Frame capture image failed:', error);
      throw error;
    }
  }

  /**
   * Capture high-resolution still image using SDK and save to file
   */
  async captureStillImage(options?: {
    resolution?: 'live' | 'maximum';
    format?: 'jpg' | 'png' | 'tiff';
    quality?: number;
    metadata?: {
      sampleInfo?: string;
      microscopyType?: string;
      notes?: string;
      // Enhanced metadata for frame capture
      sampleId?: string;
      sampleName?: string; // Add sample name for user-friendly filenames
      slideId?: string;
      slideNumber?: number; // Add slide number for directory naming
      slideDescription?: string; // Add slide description for user-friendly directory names
      gridPosition?: string;
      depthLevel?: number;
      mediaNumber?: number;
      userId?: string;
    };
  }): Promise<{
    success: boolean;
    filepath?: string;
    filename?: string;
    fileSize?: number;
    error?: string;
  }> {
    if (!this.activeDriver) {
      throw new Error('Camera not connected');
    }

    try {
      console.log('📸 Capturing high-resolution still image...');
      
      // Use the active driver to capture an image
      const imageData = await this.activeDriver.capture();
      
      // Add format property required by saveImageToFile
      const imageDataWithFormat = {
        ...imageData,
        format: 'rgb' // Default format from camera
      };
      
      // Generate filename and save
      const result = await this.saveImageToFile(imageDataWithFormat, options);
      
      let fileSize = 0;
      try {
        const stats = fs.statSync(result.filepath);
        fileSize = stats.size;
      } catch (sizeError) {
        console.warn('⚠️ Could not determine file size:', sizeError);
      }
      
      console.log('✅ Still image captured and saved:', result.filepath);
      return {
        success: true,
        filepath: result.filepath,
        filename: result.filename,
        fileSize: fileSize
      };
      
    } catch (error) {
      console.error('❌ Failed to capture image:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Video recording using frame sequence capture
   */
  async captureVideo(duration: number, options?: {
    metadata?: {
      sampleId?: string;
      sampleName?: string;
      slideId?: string;
      slideNumber?: number;
      slideDescription?: string;
      gridPosition?: string;
      depthLevel?: number;
      mediaNumber?: number;
      userId?: string;
      organisms?: string[];
      organismDetails?: Record<string, unknown>;
    };
  }): Promise<{ filePath: string; filename: string; mediaId?: string; metadataPath: string; framesDir: string }> {
    if (!this.activeDriver) {
      throw new Error('Camera not connected');
    }

    if (this.isRecording) {
      throw new Error('Video recording is already in progress');
    }

    this.isRecording = true;

    try {
      console.log(`🎥 Starting video recording for ${duration} seconds...`);
      
      const fsPromises = require('fs/promises');
      const path = require('path');
      const { app } = require('electron');
      const sharp = require('sharp');
      
      // Get storage configuration from the main storage service instance
      // This avoids creating a new StorageService which would re-register IPC handlers
      let videoDir;
      try {
              const settings = this.storageService ? 
        await this.storageService.getStorageSettings() : 
        { mediaDirectory: app.getPath('userData') + '/media' };
        videoDir = path.join(settings.mediaDirectory, 'videos');
        console.log(`📁 Using configured video path: ${videoDir}`);
      } catch (error) {
        console.warn('⚠️ Could not get storage settings for video, using default:', error);
        const mediaDir = path.join(app.getPath('userData'), 'media');
        videoDir = path.join(mediaDir, 'videos');
      }
      
      await fsPromises.mkdir(videoDir, { recursive: true });
      
      // Generate timestamp-based filename
      const timestamp = new Date();
      const dateStr = timestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const videoFilename = `DeepSoil_${dateStr}_video.webm`;
      const videoPath = path.join(videoDir, videoFilename);
      
      const frames: Buffer[] = [];
      const frameInterval = 100; // 10 FPS
      const totalFrames = Math.floor((duration * 1000) / frameInterval);
      
      console.log(`📹 Capturing ${totalFrames} frames at 10 FPS...`);
      
      for (let i = 0; i < totalFrames; i++) {
        if (!this.latestFrame) {
          console.warn(`⚠️ No frame data available for frame ${i}`);
          continue;
        }
        
        try {
          // Convert RGB24 frame to JPEG buffer for storage
          const frameJpeg = await sharp(this.latestFrame.data, {
            raw: {
              width: this.latestFrame.width,
              height: this.latestFrame.height,
              channels: 3 // RGB24 format
            }
          })
          .jpeg({ quality: 75 })
          .toBuffer();
          
          frames.push(frameJpeg);
          
          // Progress indicator every 10 frames
          if (i % 10 === 0) {
            console.log(`📹 Captured frame ${i + 1}/${totalFrames}`);
          }
          
        } catch (frameError) {
          console.warn(`⚠️ Failed to process frame ${i}:`, frameError);
        }
        
        // Wait for next frame interval
        await new Promise(resolve => setTimeout(resolve, frameInterval));
      }

      // Create video metadata file
      const videoInfo = {
        filename: videoFilename,
        frameCount: frames.length,
        duration: duration,
        fps: 10,
        resolution: {
          width: this.latestFrame?.width || 0,
          height: this.latestFrame?.height || 0
        },
        format: 'frame_sequence', // Individual JPEG frames
        capturedAt: timestamp.toISOString(),
        notes: 'Video captured as sequence of JPEG frames. Convert to MP4/WebM as needed.'
      };
      
      // Save video metadata
      const metadataPath = path.join(videoDir, `${videoFilename}.json`);
      await fsPromises.writeFile(metadataPath, JSON.stringify(videoInfo, null, 2));

      // Create a marker video file so downstream paths are valid.
      await fsPromises.writeFile(videoPath, Buffer.from(''));
      
      // Save frames as individual files for now
      // TODO: Combine into proper video format (MP4/WebM) when needed
      const framesDir = path.join(videoDir, `${dateStr}_frames`);
      await fsPromises.mkdir(framesDir, { recursive: true });
      
      for (let i = 0; i < frames.length; i++) {
        const frameFilename = `frame_${i.toString().padStart(4, '0')}.jpg`;
        const framePath = path.join(framesDir, frameFilename);
        await fsPromises.writeFile(framePath, frames[i]);
      }
      
      // Save first frame as video thumbnail
      if (frames.length > 0) {
        const thumbnailPath = path.join(videoDir, `${videoFilename}_thumb.jpg`);
        await fsPromises.writeFile(thumbnailPath, frames[0]);
      }

      console.log(`✅ Video recording completed: ${frames.length} frames captured`);
      console.log(`📁 Video frames saved to: ${framesDir}`);
      console.log(`📄 Video metadata saved to: ${metadataPath}`);

      let mediaId: string | undefined;
      if (this.databaseService && options?.metadata?.sampleId && options?.metadata?.slideId && options?.metadata?.gridPosition) {
        try {
          const mediaFile = await this.databaseService.createMediaFile({
            id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            filename: videoFilename,
            filePath: videoPath,
            fileType: 'video',
            fileSize: fs.statSync(metadataPath).size,
            timestamp: new Date().toISOString(),
            metadata: {
              ...(options.metadata || {}),
              captureType: 'video-frame-sequence',
              sourceVideoFilename: videoFilename,
              sourceVideoPath: videoPath,
              metadataPath,
              frameCount: frames.length,
              duration,
              fps: 10,
            },
            sampleId: options.metadata.sampleId,
            slideId: options.metadata.slideId,
            gridPosition: options.metadata.gridPosition,
            depthLevel: options.metadata.depthLevel || 1,
            mediaNumber: options.metadata.mediaNumber || 1,
            organisms: options.metadata.organisms || [],
          });

          mediaId = String(mediaFile?.id || '');

          // Upload thumbnail as cloud preview and link to frame with video metadata.
          const thumbnailPath = path.join(videoDir, `${videoFilename}_thumb.jpg`);
          if (this.cloudSyncConfig && fs.existsSync(thumbnailPath)) {
            const cloudFilename = path.basename(thumbnailPath);
            const cloudPath = this.cloudSyncConfig.buildCloudPath({
              filename: cloudFilename,
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel,
            }, this.cloudSyncConfig.userId);

            uploadAndLinkMedia({
              filePath: thumbnailPath,
              filename: cloudFilename,
              fileSize: fs.statSync(thumbnailPath).size,
              bucket: this.cloudSyncConfig.bucket,
              cloudPath,
              metadata: {
                ...(options.metadata || {}),
                captureType: 'video-frame-sequence',
                sourceVideoFilename: videoFilename,
                sourceVideoPath: videoPath,
                metadataPath,
                frameCount: frames.length,
                duration,
                fps: 10,
              },
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel || 1,
              mediaNumber: options.metadata.mediaNumber || 1,
            }).then(uploadResult => {
              if (uploadResult.ok) {
                console.log('☁️✅ Background video upload+link successful for', videoFilename);
              } else {
                console.warn('☁️⚠️ Background video upload+link failed:', uploadResult.error);
              }

              if (this.mainWindow) {
                this.mainWindow.webContents.send('media:upload-status', {
                  id: mediaId || videoFilename,
                  ok: uploadResult.ok,
                  path: cloudPath,
                  error: uploadResult.ok ? null : (uploadResult.error || 'Upload/link failed'),
                });
              }
            }).catch(err => {
              console.error('☁️❌ Background video upload+link error:', err);
              if (this.mainWindow) {
                this.mainWindow.webContents.send('media:upload-status', {
                  id: mediaId || videoFilename,
                  ok: false,
                  path: cloudPath,
                  error: err instanceof Error ? err.message : String(err),
                });
              }
            });
          }
        } catch (dbError) {
          console.warn('⚠️ Failed to create video media record:', dbError);
        }
      }
      
      return { filePath: videoPath, filename: videoFilename, mediaId, metadataPath, framesDir };
      
    } catch (error) {
      console.error('❌ Failed to capture video:', error);
      throw error;
    } finally {
      this.isRecording = false;
    }
  }

  /**
   * Get available still resolution options
   */
  async getStillResolutions(): Promise<Array<{width: number, height: number}>> {
    if (!this.activeDriver) {
      throw new Error('Camera not connected');
    }

    try {
      // Return default resolutions for now
      // Driver-specific resolution query would need to be implemented in ICameraDriver interface
      const resolutions = [
        { width: 1920, height: 1080 },
        { width: 1280, height: 720 },
        { width: 640, height: 480 }
      ];
      return resolutions;
    } catch (error) {
      console.error('❌ Failed to get still resolutions:', error);
      return [];
    }
  }

  /**
   * Get current image data from the latest frame
   * This is a placeholder - in production, this would get the actual captured image
   */
  private async getCurrentImageData(): Promise<{
    data: Buffer;
    width: number;
    height: number;
    format: string;
  }> {
    if (!this.latestFrame) {
      throw new Error('No frame data available');
    }

    // Use the frame data directly (it's already a Buffer)
    const frameData = this.latestFrame.data;
    
    return {
      data: frameData,
      width: this.latestFrame.width,
      height: this.latestFrame.height,
      format: 'rgb24' // ToupCam provides 24-bit RGB data
    };
  }

  /**
   * Save image data to file with proper formatting and metadata
   */
  private async saveImageToFile(
    imageData: { data: Buffer; width: number; height: number; format: string },
    options?: {
      format?: 'jpg' | 'png' | 'tiff';
      quality?: number;
      metadata?: any;
    }
  ): Promise<{ filepath: string; filename: string }> {
    // Import required modules
    const fs = require('fs/promises');
    const path = require('path');
    const { app } = require('electron');
    
    // Get storage configuration from the main storage service instance
    let storageConfig;
    let secondaryStoragePath: string | undefined;
    try {
      const settings = this.storageService ? 
        await this.storageService.getStorageSettings() : 
        { mediaDirectory: app.getPath('userData') + '/media', fileFormat: { images: 'jpg' } };
      storageConfig = {
        imagePath: path.join(settings.mediaDirectory, 'images'),
        videoPath: path.join(settings.mediaDirectory, 'videos'),
        fileFormat: settings.fileFormat
      };
      secondaryStoragePath = settings.secondaryMediaDirectory;
      console.log(`📁 Using configured storage path: ${settings.mediaDirectory}`);
      if (secondaryStoragePath) {
        console.log(`📁 Using configured secondary storage path: ${secondaryStoragePath}`);
      }
    } catch (error) {
      console.warn('⚠️ Could not get storage settings, using defaults:', error);
      // Fallback to default settings
      const mediaDir = path.join(app.getPath('userData'), 'media');
      storageConfig = {
        imagePath: path.join(mediaDir, 'images'),
        videoPath: path.join(mediaDir, 'videos'),
        fileFormat: { images: 'jpg' }
      };
    }
    
    // Generate clean filename using new directory-based system
    const format = options?.format || storageConfig.fileFormat.images;
    let filename: string = `DeepSoil_${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}.${format}`; // Default fallback
    let filepath: string;
    
    try {
      // Use new clean naming system if metadata is available
      if (options?.metadata?.sampleId && options?.metadata?.slideId && options?.metadata?.gridPosition && options?.metadata?.depthLevel) {
        console.log('🎯 Clean metadata available, generating organized filename...');
        
        // Generate clean filename: {sampleName}_{gridPosition}_depth{depth}_{sequence}.{ext}
        const sampleId = options.metadata.sampleId;
        const sampleName = options.metadata.sampleName || sampleId; // Use sample name if available, fallback to ID
        const gridPosition = options.metadata.gridPosition;
        const depth = options.metadata.depthLevel;
        const sequence = options.metadata.mediaNumber || 1;
        
        // Debug: Log what we're receiving
        console.log('🔍 [DEBUG] Sample metadata received:', {
          sampleId,
          sampleName,
          slideId: options.metadata.slideId,
          slideDescription: options.metadata.slideDescription,
          gridPosition,
          depth,
          sequence
        });
        
        // Use shared storage service to create organized directory structure
        try {
          if (this.storageService) {
            const captureDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
            
            // Get organized path and filename from storage service
            const { fullPath, filename: newFilename } = await this.storageService.getOrganizedMediaPath(
              sampleName,
              options.metadata.slideNumber,
              captureDate,
              gridPosition,
              depth,
              sequence,
              format
            );
            
            filepath = fullPath;
            filename = newFilename;
            
            console.log(`🎯 Generated clean filename: ${filename}`);
            console.log(`📁 Saving to organized path: ${filepath}`);
          } else {
            throw new Error('Shared storage service not available');
          }
        } catch (storageError) {
          console.warn('⚠️ Storage service failed, using fallback path:', storageError);
          
          // Try to use existing directories from our storage service
          try {
            if (this.storageService && options.metadata.sampleName && options.metadata.slideNumber) {
              // We have the metadata, try to find existing directories
              console.log('⚠️ [FALLBACK] Attempting to find existing directories using storage service');
              
              // Try to find existing sample and slide directories (don't create new ones)
              const sampleDir = await this.storageService.getSampleDirectory(sampleId, options.metadata.sampleName);
              const slideDir = await this.storageService.getSlideDirectory(sampleId, options.metadata.slideId, options.metadata.slideNumber, options.metadata.sampleName);
              
              filepath = path.join(slideDir, filename);
              console.log('⚠️ [FALLBACK] Successfully found existing directories');
            } else {
              throw new Error('Insufficient metadata for storage service fallback');
            }
          } catch (fallbackError) {
            // Ultimate fallback - use hardcoded names (this should rarely happen)
            console.log('⚠️ [ULTIMATE FALLBACK] Using hardcoded directory structure');
            const sampleDir = path.join(storageConfig.imagePath, '..', `Sample_${sampleId}`);
            const slideDir = path.join(sampleDir, `Slide_${options.metadata.slideId}`);
            await fs.mkdir(slideDir, { recursive: true });
            filepath = path.join(slideDir, filename);
          }
        }
        
      } else {
        // Fallback to simple timestamp-based filename if metadata is incomplete
        const timestamp = new Date();
        const dateStr = timestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
        filename = `DeepSoil_${dateStr}_fallback.${format}`;
        filepath = path.join(storageConfig.imagePath, filename);
        console.log(`⚠️ Using fallback filename (metadata incomplete): ${filename}`);
        console.log('⚠️ Missing metadata:', {
          sampleId: options?.metadata?.sampleId,
          slideId: options?.metadata?.slideId,
          gridPosition: options?.metadata?.gridPosition,
          depthLevel: options?.metadata?.depthLevel
        });
      }
    } catch (error) {
      console.warn('⚠️ Clean filename generation failed, using fallback:', error);
      // Ultimate fallback
      const timestamp = new Date();
      const dateStr = timestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
      filename = `DeepSoil_${dateStr}_error.${format}`;
      filepath = path.join(storageConfig.imagePath, filename);
      console.log(`🚨 Using error fallback filename: ${filename}`);
    }
    
    // Ensure directory exists
    await fs.mkdir(path.dirname(filepath), { recursive: true });
    
    // Convert RGB24 data to proper image format using Sharp
    console.log(`🖼️ Converting RGB24 image data: ${imageData.width}x${imageData.height} (${imageData.data.length} bytes)`);
    
    try {
      const sharp = require('sharp');
      const quality = options?.quality || 85;
      
      // Convert RGB24 data to proper image format using Sharp
      let sharpImage = sharp(imageData.data, {
        raw: {
          width: imageData.width,
          height: imageData.height,
          channels: 3 // RGB24 has 3 channels (Red, Green, Blue)
        }
      });
      
      // Apply format-specific processing
      if (format === 'jpg' || format === 'jpeg') {
        sharpImage = sharpImage.jpeg({ quality });
      } else if (format === 'png') {
        sharpImage = sharpImage.png({ 
          compressionLevel: 6,
          quality: quality
        });
      } else if (format === 'tiff') {
        sharpImage = sharpImage.tiff({
          quality: quality,
          compression: 'lzw'
        });
      }
      
      // Save the processed image
      const buffer = await sharpImage.toBuffer();
      await fs.writeFile(filepath, buffer);
      
      console.log(`✅ Image saved successfully: ${filename} (${imageData.width}x${imageData.height}, ${format.toUpperCase()})`);

      // Save a copy to the secondary storage location if it's configured
      if (secondaryStoragePath) {
        try {
          const secondaryFilepath = path.join(secondaryStoragePath, path.basename(filepath));
          await fs.mkdir(path.dirname(secondaryFilepath), { recursive: true });
          await fs.writeFile(secondaryFilepath, buffer);
          console.log(`✅ Image copy saved successfully to secondary location: ${secondaryFilepath}`);
        } catch (error) {
          console.error('❌ Failed to save image copy to secondary location:', error);
        }
      }
      
      return { filepath, filename };
      
    } catch (error) {
      console.error(`❌ Failed to convert image using Sharp:`, error);
      
      // Fallback: Save raw data (for debugging)
      const fallbackTimestamp = new Date();
      const fallbackDateStr = fallbackTimestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const fallbackFilename = `raw_${fallbackDateStr}.bin`;
      const fallbackPath = path.join(storageConfig.imagePath, fallbackFilename);
      await fs.writeFile(fallbackPath, imageData.data);
      
      console.log(`💾 Saved raw image data as fallback: ${fallbackFilename}`);
      
      return { filepath: fallbackPath, filename: fallbackFilename };
      
    } finally {
      // this.isCapturing = false; // Release capture lock
    }
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    console.log('🧹 Cleaning up Camera SDK Service...');
    
    if (this.state.isConnected) {
      await this.disconnectCamera();
    }
    
    console.log('✅ Camera SDK Service cleaned up');
  }
  /**
   * MP4 video recording using real-time H.264 encoding
   * This is a NEW method that uses the VideoEncodingService
   * and does NOT modify any existing photo or frame-based video functionality
   */
  async captureVideoMP4(duration: number, options?: {
    quality?: 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow' | 'slower' | 'veryslow';
    crf?: number;
    outputFormat?: 'mp4' | 'webm' | 'avi';
    metadata?: {
      sampleId?: string;
      sampleName?: string;
      slideId?: string;
      slideNumber?: number;
      slideDescription?: string;
      gridPosition?: string;
      depthLevel?: number;
      mediaNumber?: number;
      userId?: string;
      organisms?: string[];
      organismDetails?: Record<string, unknown>;
    };
  }): Promise<{ success: boolean; filepath?: string; filename?: string; error?: string }> {
    
    if (!this.activeDriver || !this.latestFrame) {
      return {
        success: false,
        error: 'Camera not connected or no frame data available'
      };
    }

    if (this.isRecording) {
      return {
        success: false,
        error: 'Video recording is already in progress'
      };
    }

    this.isRecording = true;

    try {
      console.log(`🎬 Starting MP4 video recording for ${duration} seconds...`);
      
      // Import video encoding service (separate from camera functionality)
      const { videoEncodingService } = await import('./video-encoding');
      const fsPromises = require('fs/promises');
      const path = require('path');
      const { app } = require('electron');
      
      // Get storage configuration (same pattern as existing methods)
      let videoDir;
      try {
        const settings = this.storageService ? 
          await this.storageService.getStorageSettings() : 
          { mediaDirectory: app.getPath('userData') + '/media' };
        videoDir = path.join(settings.mediaDirectory, 'videos');
        console.log(`📁 Using configured video path: ${videoDir}`);
      } catch (error) {
        console.warn('⚠️ Could not get storage settings for MP4 video, using default:', error);
        const mediaDir = path.join(app.getPath('userData'), 'media');
        videoDir = path.join(mediaDir, 'videos');
      }
      
      await fsPromises.mkdir(videoDir, { recursive: true });
      
      // Generate timestamp-based filename (same pattern as existing methods)
      const timestamp = new Date();
      const dateStr = timestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const videoFilename = `DeepSoil_${dateStr}_video.mp4`;
      const videoPath = path.join(videoDir, videoFilename);
      
      // Set up encoding options
      const encodingOptions = {
        width: this.latestFrame.width,
        height: this.latestFrame.height,
        framerate: 10, // Match existing frame-based recording
        quality: options?.quality || 'medium',
        crf: options?.crf || 23,
        outputFormat: (options?.outputFormat || 'mp4') as 'mp4' | 'webm' | 'avi'
      };
      
      // Start MP4 recording
      const recordingStarted = await videoEncodingService.startMP4Recording(videoPath, encodingOptions);
      
      if (!recordingStarted) {
        throw new Error('Failed to start MP4 recording');
      }
      
      // Record frames for the specified duration
      const frameInterval = 100; // 10 FPS (same as existing method)
      const totalFrames = Math.floor((duration * 1000) / frameInterval);
      
      console.log(`📹 Recording ${totalFrames} frames at 10 FPS for MP4...`);
      
      let framesCaptured = 0;
      for (let i = 0; i < totalFrames; i += 1) {
        if (this.latestFrame) {
          try {
            await videoEncodingService.addFrame(this.latestFrame.data);
            framesCaptured += 1;
            if (framesCaptured % 10 === 0) {
              console.log(`📹 MP4 frame ${framesCaptured}/${totalFrames} encoded`);
            }
          } catch (frameError) {
            console.warn(`⚠️ Failed to add frame ${framesCaptured} to MP4:`, frameError);
          }
        }
        await new Promise(resolve => setTimeout(resolve, frameInterval));
      }

      const finalized = await videoEncodingService.stopRecording();
      if (!finalized.success) {
        return {
          success: false,
          error: finalized.error || 'Failed to finalize MP4 recording',
        };
      }

      if (this.databaseService && options?.metadata?.sampleId && options?.metadata?.slideId && options?.metadata?.gridPosition) {
        try {
          const mediaFile = await this.databaseService.createMediaFile({
            id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            filename: videoFilename,
            filePath: videoPath,
            fileType: 'video',
            fileSize: finalized.fileSize || 0,
            timestamp: new Date().toISOString(),
            metadata: {
              ...(options.metadata || {}),
              captureType: 'video-mp4',
              frameCount: framesCaptured,
              duration,
              fps: 10,
            },
            sampleId: options.metadata.sampleId,
            slideId: options.metadata.slideId,
            gridPosition: options.metadata.gridPosition,
            depthLevel: options.metadata.depthLevel || 1,
            mediaNumber: options.metadata.mediaNumber || 1,
            organisms: options.metadata.organisms || [],
          });

          if (this.cloudSyncConfig) {
            const cloudPath = this.cloudSyncConfig.buildCloudPath({
              filename: videoFilename,
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel,
            }, this.cloudSyncConfig.userId);

            uploadAndLinkMedia({
              filePath: videoPath,
              filename: videoFilename,
              fileSize: finalized.fileSize || 0,
              bucket: this.cloudSyncConfig.bucket,
              cloudPath,
              metadata: {
                ...(options.metadata || {}),
                captureType: 'video-mp4',
                frameCount: framesCaptured,
                duration,
                fps: 10,
              },
              sampleId: options.metadata.sampleId,
              slideId: options.metadata.slideId,
              gridPosition: options.metadata.gridPosition,
              depthLevel: options.metadata.depthLevel || 1,
              mediaNumber: options.metadata.mediaNumber || 1,
            }).then(uploadResult => {
              if (this.mainWindow) {
                this.mainWindow.webContents.send('media:upload-status', {
                  id: String(mediaFile?.id || videoFilename),
                  ok: uploadResult.ok,
                  path: cloudPath,
                  error: uploadResult.ok ? null : (uploadResult.error || 'Upload/link failed'),
                });
              }
            }).catch(err => {
              if (this.mainWindow) {
                this.mainWindow.webContents.send('media:upload-status', {
                  id: String(mediaFile?.id || videoFilename),
                  ok: false,
                  path: cloudPath,
                  error: err instanceof Error ? err.message : String(err),
                });
              }
            });
          }
        } catch (dbError) {
          console.warn('⚠️ Failed to create MP4 media record:', dbError);
        }
      }
      
      return {
        success: true,
        filepath: videoPath,
        filename: videoFilename
      };
      
    } catch (error) {
      console.error('❌ Failed to record MP4 video:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    } finally {
      this.isRecording = false;
    }
  }
}

export { CameraSDKService };
