import { ipcMain, dialog } from 'electron';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { StorageService } from './storage';

/**
 * Media file interface
 */
interface MediaFile {
  id: string;
  filename: string;
  filepath: string;
  type: 'image' | 'video';
  format: string;
  size: number;
  width: number;
  height: number;
  capturedAt: Date;
  metadata: {
    exposure?: number;
    gain?: number;
    resolution: string;
    cameraModel: string;
    microscopyType?: string;
    sampleInfo?: string;
  };
}

/**
 * Capture options interface
 */
interface CaptureOptions {
  type: 'image' | 'video';
  format?: 'jpg' | 'png' | 'tiff' | 'mp4' | 'webm';
  quality?: number; // 1-100 for images, bitrate for videos
  resolution?: 'live' | 'maximum';
  duration?: number; // for videos in seconds
  metadata?: {
    sampleInfo?: string;
    microscopyType?: string;
    notes?: string;
  };
}

/**
 * Service for handling media capture, processing, and storage
 */
export class MediaCaptureService {
  private storageService: StorageService;

  constructor(storageService: StorageService) {
    this.storageService = storageService;
    this.setupIpcHandlers();
    console.log('🎬 MediaCaptureService initialized');
  }

  /**
   * Set up IPC handlers for media capture operations
   */
  private setupIpcHandlers(): void {
    // Image capture handlers
    ipcMain.handle('media:capture-image', 
      (event, options: CaptureOptions) => this.captureImage(options));
    
    // Video capture handlers  
    ipcMain.handle('media:capture-video', 
      (event, options: CaptureOptions) => this.captureVideo(options));
    
    // File management handlers
    ipcMain.handle('media:get-recent-files', 
      (event, limit?: number) => this.getRecentFiles(limit));
    
    ipcMain.handle('media:delete-file', 
      (event, fileId: string) => this.deleteFile(fileId));
    
    ipcMain.handle('media:export-file', 
      (event, fileId: string, format?: string) => this.exportFile(fileId, format));
    
    ipcMain.handle('media:get-storage-stats', 
      () => this.getStorageStats());

    console.log('✅ Media capture IPC handlers registered');
  }

  /**
   * Capture a high-resolution image
   */
  async captureImage(options: CaptureOptions): Promise<MediaFile> {
    try {
      console.log('📸 Starting image capture with options:', options);
      
      // Get storage configuration
      const storageConfig = await this.storageService.getStorageSettings();
      
      // Generate filename with timestamp
      const timestamp = new Date();
      const filename = this.generateFilename('image', options.format || 'jpg', timestamp, options.metadata);
      const filepath = path.join(storageConfig.imagePath, filename);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(filepath), { recursive: true });
      
      // For now, we'll save a placeholder since we need to integrate with the camera service
      // This will be replaced with actual camera capture data
      const rawImageData = await this.getRawImageFromCamera(options);
      
      // Convert raw data to specified format
      const processedImage = await this.processImageData(rawImageData, options);
      
      // Save to file
      await fs.writeFile(filepath, processedImage);
      
      // Get file stats
      const stats = await fs.stat(filepath);
      
      // Create media file record
      const mediaFile: MediaFile = {
        id: this.generateUniqueId(),
        filename,
        filepath,
        type: 'image',
        format: options.format || 'jpg',
        size: stats.size,
        width: rawImageData.width,
        height: rawImageData.height,
        capturedAt: timestamp,
        metadata: {
          resolution: `${rawImageData.width}x${rawImageData.height}`,
          cameraModel: 'OMAX Microscope Camera',
          ...options.metadata
        }
      };
      
      // Save to database (if database service is available)
      await this.saveMediaRecord(mediaFile);
      
      console.log('✅ Image captured successfully:', filepath);
      return mediaFile;
      
    } catch (error) {
      console.error('❌ Failed to capture image:', error);
      throw error;
    }
  }

  /**
   * Capture a video recording
   */
  async captureVideo(options: CaptureOptions): Promise<MediaFile> {
    try {
      console.log('🎥 Starting video capture with options:', options);
      
      // Get storage configuration
      const storageConfig = await this.storageService.getStorageSettings();
      
      // Generate filename with timestamp
      const timestamp = new Date();
      const filename = this.generateFilename('video', options.format || 'mp4', timestamp, options.metadata);
      const filepath = path.join(storageConfig.videoPath, filename);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(filepath), { recursive: true });
      
      // Record video frames
      const videoData = await this.recordVideoFrames(options);
      
      // Process and encode video
      const processedVideo = await this.processVideoData(videoData, options);
      
      // Save to file
      await fs.writeFile(filepath, processedVideo);
      
      // Get file stats
      const stats = await fs.stat(filepath);
      
      // Create media file record
      const mediaFile: MediaFile = {
        id: this.generateUniqueId(),
        filename,
        filepath,
        type: 'video',
        format: options.format || 'mp4',
        size: stats.size,
        width: videoData.width,
        height: videoData.height,
        capturedAt: timestamp,
        metadata: {
          resolution: `${videoData.width}x${videoData.height}`,
          cameraModel: 'OMAX Microscope Camera',
          ...options.metadata
        }
      };
      
      // Save to database
      await this.saveMediaRecord(mediaFile);
      
      console.log('✅ Video captured successfully:', filepath);
      return mediaFile;
      
    } catch (error) {
      console.error('❌ Failed to capture video:', error);
      throw error;
    }
  }

  /**
   * Generate a unique filename with timestamp and metadata
   */
  private generateFilename(
    type: 'image' | 'video', 
    format: string, 
    timestamp: Date,
    metadata?: any
  ): string {
    // Format: DeepSoil_YYYYMMDD_HHMMSS_[type]_[sample].[ext]
    const dateStr = timestamp.toISOString().slice(0, 19).replace(/[-:T]/g, '');
    const sampleStr = metadata?.sampleInfo ? `_${metadata.sampleInfo.replace(/[^a-zA-Z0-9]/g, '')}` : '';
    
    return `DeepSoil_${dateStr}_${type}${sampleStr}.${format}`;
  }

  /**
   * Generate unique ID for media records
   */
  private generateUniqueId(): string {
    return `media_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get raw image data from camera (placeholder - needs camera service integration)
   */
  private async getRawImageFromCamera(options: CaptureOptions): Promise<{
    data: Buffer;
    width: number;
    height: number;
  }> {
    // TODO: Integrate with CameraSDKService to get actual image data
    // For now, return placeholder data
    console.log('🔄 Getting raw image from camera...');
    
    // This will be replaced with actual camera capture
    return {
      data: Buffer.alloc(3328 * 2548 * 3), // 24-bit RGB placeholder
      width: 3328,
      height: 2548
    };
  }

  /**
   * Record video frames from camera (placeholder - needs camera service integration)
   */
  private async recordVideoFrames(options: CaptureOptions): Promise<{
    frames: Buffer[];
    width: number;
    height: number;
    duration: number;
  }> {
    // TODO: Integrate with CameraSDKService to record actual video frames
    console.log('🔄 Recording video frames...');
    
    const duration = options.duration || 10; // Default 10 seconds
    const fps = 30;
    const totalFrames = duration * fps;
    const frames: Buffer[] = [];
    
    // Placeholder frame generation
    for (let i = 0; i < totalFrames; i++) {
      frames.push(Buffer.alloc(3328 * 2548 * 3)); // 24-bit RGB placeholder
    }
    
    return {
      frames,
      width: 3328,
      height: 2548,
      duration
    };
  }

  /**
   * Process raw image data into specified format
   */
  private async processImageData(
    rawData: { data: Buffer; width: number; height: number },
    options: CaptureOptions
  ): Promise<Buffer> {
    console.log(`🔄 Processing image data to ${options.format} format...`);
    
    // TODO: Implement actual image processing and format conversion
    // For now, return raw data (this will be replaced with Sharp or Canvas processing)
    
    if (options.format === 'jpg') {
      // TODO: Convert to JPEG with quality settings
      return rawData.data;
    } else if (options.format === 'png') {
      // TODO: Convert to PNG
      return rawData.data;
    } else if (options.format === 'tiff') {
      // TODO: Convert to TIFF for scientific imaging
      return rawData.data;
    }
    
    return rawData.data;
  }

  /**
   * Export all media for a specific sample
   */
  async exportSampleMedia(sampleId: string, exportDir: string): Promise<boolean> {
    try {
      console.log(`📦 Exporting sample media: ${sampleId} to ${exportDir}`);
      
      // TODO: Implement actual sample media export
      // This will involve:
      // 1. Getting all media files for the sample from database
      // 2. Copying files to export directory with proper organization
      // 3. Creating metadata file with sample information
      // 4. Creating export manifest
      
      console.log('✅ Sample media export completed (placeholder)');
      return true;
    } catch (error) {
      console.error('❌ Failed to export sample media:', error);
      return false;
    }
  }

  /**
   * Process video frames into specified format
   */
  private async processVideoData(
    videoData: { frames: Buffer[]; width: number; height: number; duration: number },
    options: CaptureOptions
  ): Promise<Buffer> {
    console.log(`🔄 Processing video data to ${options.format} format...`);
    
    // TODO: Implement actual video encoding using FFmpeg
    // For now, return concatenated frames as placeholder
    return Buffer.concat(videoData.frames);
  }

  /**
   * Save media record to database
   */
  private async saveMediaRecord(mediaFile: MediaFile): Promise<void> {
    // TODO: Integrate with DatabaseService to save media records
    console.log('💾 Saving media record to database:', mediaFile.filename);
  }

  /**
   * Get recent media files
   */
  async getRecentFiles(limit: number = 20): Promise<MediaFile[]> {
    // TODO: Implement database query for recent files
    console.log(`📋 Getting ${limit} recent media files...`);
    return [];
  }

  /**
   * Delete a media file
   */
  async deleteFile(fileId: string): Promise<boolean> {
    try {
      // TODO: Implement file deletion with database cleanup
      console.log('🗑️ Deleting media file:', fileId);
      return true;
    } catch (error) {
      console.error('❌ Failed to delete file:', error);
      return false;
    }
  }

  /**
   * Export file in different format
   */
  async exportFile(fileId: string, format?: string): Promise<string> {
    try {
      // TODO: Implement file format conversion and export
      console.log('📤 Exporting media file:', fileId, 'to format:', format);
      return '';
    } catch (error) {
      console.error('❌ Failed to export file:', error);
      throw error;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    freeSpace: number;
    usedSpace: number;
  }> {
    try {
      const storageConfig = await this.storageService.getStorageSettings();
      
      // Get directory stats
      const basePath = path.dirname(storageConfig.imagePath);
      
      // TODO: Implement proper storage statistics calculation
      return {
        totalFiles: 0,
        totalSize: 0,
        freeSpace: 0,
        usedSpace: 0
      };
    } catch (error) {
      console.error('❌ Failed to get storage stats:', error);
      throw error;
    }
  }
}
