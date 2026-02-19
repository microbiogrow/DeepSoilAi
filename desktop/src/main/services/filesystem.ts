import * as path from 'path';
import { app } from 'electron';
import { dialog, ipcMain } from 'electron';
import fs from 'fs/promises';

export interface MediaFile {
  id: string;
  filename: string;
  filePath: string;
  fileType: 'image' | 'video';
  fileSize: number;
  timestamp: string;
  metadata?: any;
  sampleId?: string;
  slideId?: string;
  frameX?: number;
  frameY?: number;
  depthLevel?: number;
  imageNumber?: number;
}

export interface StorageStats {
  totalFiles: number;
  totalSize: number;
  imagesCount: number;
  videosCount: number;
  availableSpace: number;
}

class FileSystemService {
  private mediaDirectory: string;
  private tempDirectory: string;

  constructor() {
    this.mediaDirectory = path.join(app.getPath('userData'), 'media');
    this.tempDirectory = path.join(app.getPath('temp'), 'deepsoilai-temp');
  }

  async init() {
    await this.ensureDirectories();
  }

  private async ensureDirectories(): Promise<void> {
    const directories = [
      this.mediaDirectory,
      path.join(this.mediaDirectory, 'images'),
      path.join(this.mediaDirectory, 'videos'),
      path.join(this.mediaDirectory, 'exports'),
      this.tempDirectory
    ];

    for (const dir of directories) {
      try {
        await fs.access(dir);
      } catch {
        await fs.mkdir(dir, { recursive: true });
      }
    }

    console.log('File system directories initialized:', this.mediaDirectory);
  }

  /**
   * Generate filename according to naming convention
   */
  generateFilename(params: {
    userId: string;
    sampleId: string;
    slideId?: string;
    frameX?: number;
    frameY?: number;
    depthLevel?: number;
    imageNumber?: number;
    fileType: 'jpg' | 'png' | 'mp4' | 'avi';
    timestamp?: string;
  }): string {
    const {
      userId,
      sampleId,
      slideId = 'slide-001',
      frameX = 0,
      frameY = 0,
      depthLevel = 0,
      imageNumber = 1,
      fileType,
      timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    } = params;

    return `${userId}_${sampleId}_${slideId}_${frameX}_${frameY}_${depthLevel}_${imageNumber}_${timestamp}.${fileType}`;
  }

  /**
   * Save captured media file
   */
  async saveMediaFile(
    sourcePath: string,
    params: {
      userId: string;
      sampleId: string;
      slideId?: string;
      frameX?: number;
      frameY?: number;
      depthLevel?: number;
      imageNumber?: number;
      fileType: 'jpg' | 'png' | 'mp4' | 'avi';
      metadata?: any;
    }
  ): Promise<MediaFile> {
    try {
      // Generate filename
      const filename = this.generateFilename(params);
      
      // Determine target directory based on file type
      const isVideo = ['mp4', 'avi'].includes(params.fileType);
      const targetDir = isVideo 
        ? path.join(this.mediaDirectory, 'videos')
        : path.join(this.mediaDirectory, 'images');
      
      const targetPath = path.join(targetDir, filename);
      
      // Copy file to target location
      await fs.copyFile(sourcePath, targetPath);
      
      // Get file stats
      const stats = await fs.stat(targetPath);
      
      // Create media file record
      const mediaFile: MediaFile = {
        id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        filename,
        filePath: targetPath,
        fileType: isVideo ? 'video' : 'image',
        fileSize: stats.size,
        timestamp: new Date().toISOString(),
        metadata: params.metadata,
        sampleId: params.sampleId,
        slideId: params.slideId,
        frameX: params.frameX,
        frameY: params.frameY,
        depthLevel: params.depthLevel,
        imageNumber: params.imageNumber
      };

      console.log('Media file saved:', mediaFile);
      return mediaFile;
      
    } catch (error) {
      console.error('Error saving media file:', error);
      throw error;
    }
  }

  /**
   * Get all media files for a sample
   */
  async getSampleMedia(sampleId: string): Promise<MediaFile[]> {
    try {
      const mediaFiles: MediaFile[] = [];
      
      // Scan images directory
      const imagesDir = path.join(this.mediaDirectory, 'images');
      let imageFiles: string[] = [];
      try {
        imageFiles = await fs.readdir(imagesDir);
      } catch (error: any) {
        if (error.code !== 'ENOENT') throw error;
      }
      for (const file of imageFiles) {
        if (file.includes(sampleId)) {
          const filePath = path.join(imagesDir, file);
          const stats = await fs.stat(filePath);
          
          mediaFiles.push({
            id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            filename: file,
            filePath,
            fileType: 'image',
            fileSize: stats.size,
            timestamp: stats.mtime.toISOString(),
            sampleId
          });
        }
      }
      
      // Scan videos directory
      const videosDir = path.join(this.mediaDirectory, 'videos');
      let videoFiles: string[] = [];
      try {
        videoFiles = await fs.readdir(videosDir);
      } catch (error: any) {
        if (error.code !== 'ENOENT') throw error;
      }
      for (const file of videoFiles) {
        if (file.includes(sampleId)) {
          const filePath = path.join(videosDir, file);
          const stats = await fs.stat(filePath);
          
          mediaFiles.push({
            id: `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            filename: file,
            filePath,
            fileType: 'video',
            fileSize: stats.size,
            timestamp: stats.mtime.toISOString(),
            sampleId
          });
        }
      }
      
      return mediaFiles.sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      
    } catch (error) {
      console.error('Error getting sample media:', error);
      throw error;
    }
  }

  /**
   * Delete media file from storage
   */
  async deleteMediaFile(filePath: string): Promise<boolean> {
    try {
      console.log(`🗑️ Deleting media file: ${filePath}`);
      
      // TODO: Implement actual media file deletion
      // This will involve:
      // 1. Validating file path
      // 2. Removing file from file system
      // 3. Updating database records
      // 4. Cleaning up metadata
      
      console.log('✅ Media file deleted (placeholder)');
      return true;
      
    } catch (error) {
      console.error('❌ Failed to delete media file:', error);
      return false;
    }
  }

  /**
   * Select directory for media storage
   */
  async selectDirectory(): Promise<string | undefined> {
    try {
      console.log('📁 Selecting media directory...');
      
      // TODO: Implement actual directory selection
      // This will involve:
      // 1. Opening system directory picker
      // 2. Validating selected directory
      // 3. Updating configuration
      // 4. Creating media subdirectories
      
      console.log('✅ Directory selection completed (placeholder)');
      return undefined;
      
    } catch (error) {
      console.error('❌ Failed to select directory:', error);
      return undefined;
    }
  }

  /**
   * Open storage directory in system file manager
   */
  async openStorageDirectory(): Promise<void> {
    try {
      console.log('📂 Opening storage directory...');
      
      // TODO: Implement actual directory opening
      // This will involve:
      // 1. Getting current media directory path
      // 2. Opening in system file manager
      // 3. Error handling for invalid paths
      
      console.log('✅ Storage directory opened (placeholder)');
      
    } catch (error) {
      console.error('❌ Failed to open storage directory:', error);
      throw error;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<any> {
    try {
      console.log('📊 Getting storage statistics...');
      
      // TODO: Implement actual storage statistics
      // This will involve:
      // 1. Counting files in media directories
      // 2. Calculating total storage usage
      // 3. Getting available space
      // 4. Returning organized statistics
      
      const stats = {
        totalFiles: 0,
        totalSize: 0,
        imagesCount: 0,
        videosCount: 0,
        availableSpace: 0,
        lastCleanup: 'Never'
      };
      
      console.log('✅ Storage statistics retrieved (placeholder)');
      return stats;
      
    } catch (error) {
      console.error('❌ Failed to get storage stats:', error);
      throw error;
    }
  }

  /**
   * Export sample data to specified directory
   */
  async exportSampleData(sampleId: string, exportPath: string): Promise<boolean> {
    try {
      console.log(`📦 Exporting sample data: ${sampleId} to ${exportPath}`);
      
      // TODO: Implement actual sample data export
      // This will involve:
      // 1. Getting all media files for the sample
      // 2. Creating organized directory structure
      // 3. Copying files with proper naming
      // 4. Creating metadata and manifest files
      
      console.log('✅ Sample data export completed (placeholder)');
      return true;
      
    } catch (error) {
      console.error('❌ Failed to export sample data:', error);
      return false;
    }
  }

  /**
   * Import media files from external sources
   */
  async importMediaFiles(sourcePaths: string[], params: any): Promise<any[]> {
    try {
      console.log(`📥 Importing media files: ${sourcePaths.length} files`);
      
      const importedFiles: any[] = [];
      
      for (const sourcePath of sourcePaths) {
        try {
          // TODO: Implement actual media file import
          // This will involve:
          // 1. Validating file format and size
          // 2. Copying to appropriate media directory
          // 3. Creating database records
          // 4. Extracting metadata
          
          const importedFile = {
            sourcePath,
            status: 'imported',
            message: 'File imported successfully (placeholder)'
          };
          
          importedFiles.push(importedFile);
          
        } catch (error) {
          console.error(`❌ Failed to import file: ${sourcePath}`, error);
          importedFiles.push({
            sourcePath,
            status: 'failed',
            message: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
      
      console.log(`✅ Media import completed: ${importedFiles.filter(f => f.status === 'imported').length}/${sourcePaths.length} successful`);
      return importedFiles;
      
    } catch (error) {
      console.error('❌ Failed to import media files:', error);
      throw error;
    }
  }



  /**
   * Clean up storage by removing old or temporary files
   */
  async cleanupStorage(): Promise<void> {
    try {
      console.log('🧹 Starting storage cleanup...');
      
      // TODO: Implement actual storage cleanup
      // This will involve:
      // 1. Identifying temporary files
      // 2. Removing old backup files
      // 3. Compressing old media files
      // 4. Updating storage statistics
      // 5. Logging cleanup results
      
      console.log('✅ Storage cleanup completed (placeholder)');
      
    } catch (error) {
      console.error('❌ Failed to cleanup storage:', error);
      throw error;
    }
  }



  /**
   * Get current storage settings
   */
  async getStorageSettings(): Promise<any> {
    try {
      console.log('📋 Getting storage settings...');
      
      // TODO: Implement actual settings retrieval
      // This will involve:
      // 1. Reading configuration file
      // 2. Validating configuration data
      // 3. Returning current settings
      // 4. Fallback to defaults if needed
      
      const settings = {
        mediaDirectory: this.mediaDirectory,
        autoSave: true,
        fileFormat: {
          images: 'jpg',
          videos: 'mp4',
          quality: 95
        },
        naming: {
          includeTimestamp: true,
          includeSampleInfo: true,
          includeGridPosition: true,
          customPrefix: ''
        },
        organization: {
          createSampleFolders: true,
          createSlideFolders: true,
          createDateFolders: false
        },
        storage: {
          maxFileSize: 100,
          compressionLevel: 6,
          backupEnabled: false
        }
      };
      
      console.log('✅ Storage settings retrieved (placeholder)');
      return settings;
      
    } catch (error) {
      console.error('❌ Failed to get storage settings:', error);
      throw error;
    }
  }

  /**
   * Save storage settings to configuration file
   */
  async saveStorageSettings(settings: any): Promise<void> {
    try {
      console.log('💾 Saving storage settings...');
      
      // TODO: Implement actual settings saving
      // This will involve:
      // 1. Validating settings data
      // 2. Updating configuration object
      // 3. Writing to configuration file
      // 4. Applying new settings
      
      console.log('✅ Storage settings saved (placeholder)');
      
    } catch (error) {
      console.error('❌ Failed to save storage settings:', error);
      throw error;
    }
  }
}

export const fileSystemService = new FileSystemService();
// Call fileSystemService.init() in an async context, e.g., in main index.ts async function

ipcMain.handle('dialog:open', async (event, options) => {
  return dialog.showOpenDialog(options);
});

ipcMain.handle('dialog:save', async (event, options) => {
  return dialog.showSaveDialog(options);
});

ipcMain.handle('fs:writeFile', async (event, { path, content }) => {
  await fs.writeFile(path, content, 'utf8');
}); 