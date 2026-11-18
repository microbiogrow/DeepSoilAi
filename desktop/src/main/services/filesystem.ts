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
    this.mediaDirectory = path.resolve(app.getPath('userData'), 'media');
    this.tempDirectory = path.resolve(app.getPath('temp'), 'deepsoilai-temp');
  }

  isInsideMediaDirectory(targetPath: string): boolean {
    const resolved = path.resolve(targetPath);
    const relative = path.relative(this.mediaDirectory, resolved);
    return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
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

    const safe = (value: string | number): string =>
      String(value).replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeExtension = String(fileType).replace(/[^a-zA-Z0-9]/g, '');
    return `${safe(userId)}_${safe(sampleId)}_${safe(slideId)}_${safe(frameX)}_${safe(frameY)}_${safe(depthLevel)}_${safe(imageNumber)}_${timestamp}.${safeExtension}`;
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
      const isVideo = ['mp4', 'avi', 'webm', 'mov'].includes(String(params.fileType));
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
      const safeSampleId = String(sampleId || '').trim();
      if (!safeSampleId) return [];

      const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp', '.bmp']);
      const videoExtensions = new Set(['.mp4', '.mov', '.avi', '.webm']);

      const walk = async (dir: string): Promise<void> => {
        let entries: string[] = [];
        try {
          entries = await fs.readdir(dir);
        } catch (error: any) {
          if (error.code !== 'ENOENT') throw error;
          return;
        }

        for (const file of entries) {
          const filePath = path.join(dir, file);
          let stats;
          try {
            stats = await fs.stat(filePath);
          } catch {
            continue;
          }

          if (stats.isDirectory()) {
            // Skip export/temp folders; walk real media directories recursively.
            if (file === 'exports' || file === 'temp') continue;
            await walk(filePath);
            continue;
          }

          if (!stats.isFile()) continue;
          if (!file.includes(safeSampleId)) continue;

          const ext = path.extname(file).toLowerCase();
          const fileType: 'image' | 'video' = imageExtensions.has(ext)
            ? 'image'
            : videoExtensions.has(ext)
              ? 'video'
              : 'image';

          const relativePath = path.relative(this.mediaDirectory, filePath);
          mediaFiles.push({
            id: relativePath,
            filename: file,
            filePath,
            fileType,
            fileSize: stats.size,
            timestamp: stats.mtime.toISOString(),
            sampleId
          });
        }
      };

      await walk(this.mediaDirectory);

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
      if (!this.isInsideMediaDirectory(filePath)) {
        throw new Error(`Media path is outside the media directory: ${filePath}`);
      }

      const absolutePath = path.resolve(filePath);
      try {
        await fs.unlink(absolutePath);
        console.log(`✅ Media file deleted: ${absolutePath}`);
        return true;
      } catch (error: any) {
        if (error.code === 'ENOENT') {
          console.log(`ℹ️ Media file already missing: ${absolutePath}`);
          return false;
        }
        throw error;
      }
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
   * Copy an approved media file to a user-selected destination.
   */
  async copyFile(sourcePath: string, destinationPath: string): Promise<boolean> {
    try {
      if (!this.isInsideMediaDirectory(sourcePath)) {
        throw new Error(`Source path is outside the media directory: ${sourcePath}`);
      }

      const resolvedSource = path.resolve(sourcePath);
      const resolvedDestination = path.resolve(destinationPath);
      await fs.mkdir(path.dirname(resolvedDestination), { recursive: true });
      await fs.copyFile(resolvedSource, resolvedDestination);
      return true;
    } catch (error) {
      console.error('❌ Failed to copy media file:', error);
      return false;
    }
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<any> {
    try {
      const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp', '.bmp']);
      const videoExtensions = new Set(['.mp4', '.mov', '.avi', '.webm']);

      let totalFiles = 0;
      let totalSize = 0;
      let imagesCount = 0;
      let videosCount = 0;

      const walk = async (dir: string): Promise<void> => {
        let entries: string[] = [];
        try {
          entries = await fs.readdir(dir);
        } catch (error: any) {
          if (error.code !== 'ENOENT') throw error;
          return;
        }

        for (const file of entries) {
          const filePath = path.join(dir, file);
          let stats;
          try {
            stats = await fs.stat(filePath);
          } catch {
            continue;
          }

          if (stats.isDirectory()) {
            if (file === 'exports' || file === 'temp') continue;
            await walk(filePath);
          } else if (stats.isFile()) {
            totalFiles += 1;
            totalSize += stats.size;
            const ext = path.extname(file).toLowerCase();
            if (imageExtensions.has(ext)) imagesCount += 1;
            if (videoExtensions.has(ext)) videosCount += 1;
          }
        }
      };

      await walk(this.mediaDirectory);

      let availableSpace = 0;
      try {
        const fsStats = await (fs as any).statfs(this.mediaDirectory);
        availableSpace = Number(fsStats.bavail) * Number(fsStats.bsize);
      } catch {
        // statfs is platform/build dependent
      }

      return {
        totalFiles,
        totalSize,
        imagesCount,
        videosCount,
        availableSpace,
        lastCleanup: 'Never',
        mediaDirectory: this.mediaDirectory
      };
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
      const files = await this.getSampleMedia(sampleId);
      if (files.length === 0) {
        console.warn('No media files found for sample:', sampleId);
        return false;
      }

      const targetDir = path.resolve(exportPath);
      await fs.mkdir(targetDir, { recursive: true });

      const copied: Array<{ filename: string; sourcePath: string; destinationPath: string }> = [];
      for (const file of files) {
        if (!this.isInsideMediaDirectory(file.filePath)) continue;
        const relativePath = path.relative(this.mediaDirectory, file.filePath);
        const destinationPath = path.join(targetDir, relativePath);
        await fs.mkdir(path.dirname(destinationPath), { recursive: true });
        await fs.copyFile(file.filePath, destinationPath);
        copied.push({
          filename: file.filename,
          sourcePath: file.filePath,
          destinationPath
        });
      }

      const safeSampleId = String(sampleId || 'sample').replace(/[^a-zA-Z0-9_-]/g, '_');
      const manifest = {
        sampleId,
        exportedAt: new Date().toISOString(),
        mediaDirectory: this.mediaDirectory,
        files: copied
      };
      await fs.writeFile(
        path.join(targetDir, `sample-${safeSampleId}-manifest.json`),
        JSON.stringify(manifest, null, 2),
        'utf8'
      );

      console.log(`✅ Exported ${copied.length} media file(s) for sample ${sampleId}`);
      return copied.length > 0;
    } catch (error) {
      console.error('❌ Failed to export sample data:', error);
      return false;
    }
  }

  /**
   * Import media files from external sources
   */
  async importMediaFiles(sourcePaths: string[], _params: any): Promise<any[]> {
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
  async saveStorageSettings(_settings: any): Promise<void> {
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
// fileSystemService.init() is called from the main index startup path.

let lastSaveDialogPath: string | null = null;

ipcMain.handle('dialog:open', async (event, options) => {
  return dialog.showOpenDialog(options);
});

ipcMain.handle('dialog:save', async (event, options) => {
  lastSaveDialogPath = null;
  const result = await dialog.showSaveDialog(options);
  if (!result.canceled && result.filePath) {
    lastSaveDialogPath = path.resolve(result.filePath);
  }
  return result;
});

ipcMain.handle('fs:writeFile', async (event, { path: targetPath, content }) => {
  const resolved = path.resolve(targetPath);
  const tempDir = path.resolve(app.getPath('temp'), 'deepsoilai-temp');
  const allowed =
    fileSystemService.isInsideMediaDirectory(resolved) ||
    (lastSaveDialogPath !== null && lastSaveDialogPath === resolved) ||
    resolved.startsWith(tempDir + path.sep);

  if (!allowed) {
    throw new Error(`Write path is not allowed: ${resolved}`);
  }

  if (typeof content !== 'string') {
    throw new Error('Write content must be a string');
  }

  if (Buffer.byteLength(content, 'utf8') > 20 * 1024 * 1024) {
    throw new Error('Write content exceeds 20 MB limit');
  }

  await fs.mkdir(path.dirname(resolved), { recursive: true });
  const tempPath = `${resolved}.tmp-${Date.now()}`;
  await fs.writeFile(tempPath, content, 'utf8');
  await fs.rename(tempPath, resolved);
  lastSaveDialogPath = null;
});

ipcMain.handle('filesystem:copy-file', async (event, sourcePath, destinationPath) => {
  const resolvedDestination = path.resolve(destinationPath);
  const tempDir = path.resolve(app.getPath('temp'), 'deepsoilai-temp');
  const allowed =
    fileSystemService.isInsideMediaDirectory(resolvedDestination) ||
    (lastSaveDialogPath !== null && lastSaveDialogPath === resolvedDestination) ||
    resolvedDestination.startsWith(tempDir + path.sep);

  if (!allowed) {
    throw new Error(`Copy destination is not allowed: ${resolvedDestination}`);
  }

  const copied = await fileSystemService.copyFile(sourcePath, resolvedDestination);
  lastSaveDialogPath = null;
  return copied;
}); 