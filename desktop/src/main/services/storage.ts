import * as fs from 'fs';
import * as path from 'path';
import { app, ipcMain, dialog, shell } from 'electron';

// Storage configuration interface
export interface StorageConfiguration {
  mediaDirectory: string;
  secondaryMediaDirectory?: string; // Optional secondary storage location
  imagePath: string;
  videoPath: string;
  autoSave: boolean;
  fileFormat: {
    images: 'jpg' | 'png' | 'tiff';
    videos: 'mp4' | 'avi' | 'webm';
    quality: number; // 1-100 for JPEG
  };
  naming: {
    includeTimestamp: boolean;
    includeSampleInfo: boolean;
    includeGridPosition: boolean;
    customPrefix: string;
  };
  organization: {
    createSampleFolders: boolean;
    createSlideFolders: boolean;
    createDateFolders: boolean;
  };
  storage: {
    maxFileSize: number; // MB
    compressionLevel: number; // 0-9
    backupEnabled: boolean;
  };
}

// Storage statistics interface
export interface StorageStats {
  totalFiles: number;
  totalSize: number; // bytes
  imagesCount: number;
  videosCount: number;
  availableSpace: number; // bytes
  lastCleanup: string;
}

/**
 * Storage Service - Manages storage configuration and file operations
 * Handles media storage settings, directory management, and storage statistics
 */
class StorageService {
  private configPath: string;
  private defaultConfig: StorageConfiguration;
  private cachedConfig: StorageConfiguration | null = null;

  constructor() {
    // Set up configuration file path
    this.configPath = path.join(app.getPath('userData'), 'storage-config.json');
    
    // Default storage configuration
    const mediaDir = path.join(app.getPath('userData'), 'media');
    this.defaultConfig = {
      mediaDirectory: mediaDir,
      secondaryMediaDirectory: undefined,
      imagePath: path.join(mediaDir, 'images'),
      videoPath: path.join(mediaDir, 'videos'),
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
        maxFileSize: 100, // 100MB
        compressionLevel: 6,
        backupEnabled: false
      }
    };

    this.initializeService();
  }

  /**
   * Initialize storage service and set up directories
   */
  private initializeService(): void {
    console.log('🔧 Initializing Storage Service...');
    
    // Load or create configuration
    this.loadConfiguration();
    
    // Ensure media directories exist
    this.ensureDirectories();
    
    // Register IPC handlers
    this.registerIpcHandlers();
    
    console.log('✅ Storage Service initialized');
  }

  /**
   * Register IPC handlers for this service
   */
  registerIpcHandlers(): void {
    // Storage settings IPC handlers
    ipcMain.handle('storage:get-settings', () => this.getStorageSettings());
    ipcMain.handle('storage:save-settings', (_event: any, settings: StorageConfiguration) => this.saveStorageSettings(settings));
    ipcMain.handle('storage:select-secondary-directory', () => this.selectDirectory('secondary'));
    ipcMain.handle('storage:open-directory', () => this.openStorageDirectory());
    ipcMain.handle('storage:get-stats', () => this.getStorageStats());
    ipcMain.handle('storage:cleanup', () => this.cleanupStorage());
    
    console.log('✅ Storage IPC handlers registered');
  }

  /**
   * Load storage configuration from file or create default
   */
  private loadConfiguration(): StorageConfiguration {
    // Reading + parsing this file on every capture was a hot-path cost;
    // cache it until it is written again.
    if (this.cachedConfig) return this.cachedConfig;
    try {
      if (fs.existsSync(this.configPath)) {
        const configData = fs.readFileSync(this.configPath, 'utf8');
        const config = JSON.parse(configData);
        console.log('📄 Loaded storage configuration from file');
        const merged: StorageConfiguration = { ...this.defaultConfig, ...config };
        this.cachedConfig = merged;
        return merged;
      }
    } catch (error) {
      console.error('❌ Failed to load storage configuration:', error);
    }
    
    // Use default configuration and save it
    console.log('📄 Using default storage configuration');
    this.saveConfiguration(this.defaultConfig);
    return this.defaultConfig;
  }

  /**
   * Save storage configuration to file
   */
  private saveConfiguration(config: StorageConfiguration): void {
    this.cachedConfig = config;
    try {
      // Ensure config directory exists
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }
      
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
      console.log('💾 Storage configuration saved');
    } catch (error) {
      console.error('❌ Failed to save storage configuration:', error);
    }
  }

  /**
   * Get current storage configuration
   */
  getConfiguration(): StorageConfiguration {
    return this.loadConfiguration();
  }

  /**
   * Update storage configuration
   */
  updateConfiguration(newConfig: Partial<StorageConfiguration>): void {
    try {
      const currentConfig = this.loadConfiguration();
      const updatedConfig = { ...currentConfig, ...newConfig };
      this.saveConfiguration(updatedConfig);
      console.log('✅ Storage configuration updated');
    } catch (error) {
      console.error('❌ Failed to update storage configuration:', error);
      throw error;
    }
  }

  /**
   * Get storage statistics
   */
  private computeMediaStats(root: string): {
    totalFiles: number;
    totalSize: number;
    imagesCount: number;
    videosCount: number;
  } {
    let totalFiles = 0;
    let totalSize = 0;
    let imagesCount = 0;
    let videosCount = 0;

    const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp', '.bmp']);
    const videoExtensions = new Set(['.mp4', '.mov', '.avi', '.webm']);

    const walk = (dir: string): void => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          totalFiles += 1;
          try {
            totalSize += fs.statSync(fullPath).size;
          } catch {
            // ignore unreadable files
          }
          const ext = path.extname(entry.name).toLowerCase();
          if (imageExtensions.has(ext)) imagesCount += 1;
          if (videoExtensions.has(ext)) videosCount += 1;
        }
      }
    };

    walk(root);
    return { totalFiles, totalSize, imagesCount, videosCount };
  }

  getStorageStats(): any {
    try {
      const config = this.loadConfiguration();
      const counts = this.computeMediaStats(config.mediaDirectory);

      let availableSpace = 0;
      try {
        const fsStats = fs.statfsSync(config.mediaDirectory);
        availableSpace = Number(fsStats.bavail) * Number(fsStats.bsize);
      } catch {
        // statfs may not be available on all platforms/builds
      }

      return {
        ...counts,
        availableSpace,
        lastCleanup: 'Never',
        mediaDirectory: config.mediaDirectory,
        configPath: this.configPath
      };
    } catch (error) {
      console.error('❌ Failed to get storage stats:', error);
      return {};
    }
  }

  /**
   * Ensure all required directories exist
   */
  private ensureDirectories(): void {
    const config = this.loadConfiguration();
    
    const directories = [
      config.mediaDirectory,
      path.join(config.mediaDirectory, 'images'),
      path.join(config.mediaDirectory, 'videos'),
      path.join(config.mediaDirectory, 'temp')
    ];

    directories.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`📁 Created directory: ${dir}`);
      }
    });
  }

  /**
   * Get storage settings
   */
  getStorageSettings(): any {
    try {
      return this.getConfiguration();
    } catch (error) {
      console.error('❌ Failed to get storage settings:', error);
      return {};
    }
  }

  /**
   * Save storage settings
   */
  saveStorageSettings(settings: any): void {
    try {
      this.updateConfiguration(settings);
    } catch (error) {
      console.error('❌ Failed to save storage settings:', error);
      throw error;
    }
  }

  /**
   * Select directory for media storage
   */
  selectDirectory(type: 'secondary'): { filePaths: string[]; canceled: boolean } | undefined {
    try {
      console.log(`📁 Selecting ${type} media directory...`);
      
      // Use Electron's dialog API to open system directory picker
      const result = dialog.showOpenDialogSync({
        title: `Select ${type} Media Storage Directory`,
        message: 'Choose a directory to store captured images and videos',
        buttonLabel: 'Select Directory',
        properties: ['openDirectory', 'createDirectory'],
        defaultPath: this.configPath
      });
      
      if (result && result.length > 0) {
        const selectedPath = result[0];
        console.log(`✅ ${type} directory selected:`, selectedPath);
        
        // Update configuration with new directory
        const config = this.loadConfiguration();
        config.secondaryMediaDirectory = selectedPath;
        this.updateConfiguration(config);
        
        // Create media subdirectories
        this.createMediaSubdirectories(selectedPath);
        
        // Return format expected by frontend
        return {
          filePaths: [selectedPath],
          canceled: false
        };
      } else {
        console.log(`❌ No ${type} directory selected`);
        return {
          filePaths: [],
          canceled: true
        };
      }
      
    } catch (error) {
      console.error(`❌ Failed to select ${type} directory:`, error);
      return {
        filePaths: [],
        canceled: true
      };
    }
  }

  /**
   * Create media subdirectories for organized storage
   */
  private createMediaSubdirectories(basePath: string): void {
    try {
      // Create main media subdirectories
      const subdirs = ['images', 'videos', 'temp', 'backups'];
      
      subdirs.forEach(subdir => {
        const fullPath = path.join(basePath, subdir);
        if (!fs.existsSync(fullPath)) {
          fs.mkdirSync(fullPath, { recursive: true });
          console.log(`📁 Created directory: ${fullPath}`);
        }
      });
      
      console.log('✅ Media subdirectories created successfully');
    } catch (error) {
      console.error('❌ Failed to create media subdirectories:', error);
    }
  }

  /**
   * Open storage directory in system file manager
   */
  openStorageDirectory(): void {
    try {
      console.log('📂 Opening storage directory...');
      
      const config = this.loadConfiguration();
      const mediaDir = config.mediaDirectory;
      
      if (!mediaDir) {
        throw new Error('No media directory configured');
      }
      
      // Use Electron's shell API to open directory in system file manager
      shell.openPath(mediaDir);
      
      console.log('✅ Storage directory opened:', mediaDir);
      
    } catch (error) {
      console.error('❌ Failed to open storage directory:', error);
      throw error;
    }
  }

  /**
   * Clean up storage by removing old or temporary files
   */
  cleanupStorage(): void {
    try {
      console.log('🧹 Starting storage cleanup...');
      const config = this.loadConfiguration();
      const tempDir = path.join(config.mediaDirectory, 'temp');

      if (fs.existsSync(tempDir)) {
        for (const entry of fs.readdirSync(tempDir)) {
          fs.rmSync(path.join(tempDir, entry), { recursive: true, force: true });
        }
        console.log('✅ Temporary storage cleaned:', tempDir);
      } else {
        console.log('ℹ️ No temporary storage directory found');
      }
    } catch (error) {
      console.error('❌ Failed to cleanup storage:', error);
      throw error;
    }
  }





  /**
   * Generate organized file path based on configuration
   * Enhanced naming: DSAI_timestamp_sampleId_slideId_gridPosition_depth.ext
   * 
   * Example filenames:
   * - DSAI_20250115143025_sample01_slide001_A1_depth1.jpg
   * - DSAI_20250115143030_sample01_slide001_A1_depth1.mp4
   * 
   * Benefits:
   * - ✅ All data needed for online platform integration
   * - ✅ Easy to parse and sort chronologically
   * - ✅ Clear identification of sample, slide, position, and depth
   * - ✅ Simple directory structure (just organized by sample)
   * - ✅ No complex nested directories
   * - ✅ Shorter, cleaner filenames
   */
  generateFilePath(params: {
    userId?: string;
    sampleId?: string;
    slideId?: string;
    gridPosition?: string;
    depthLevel?: number;
    mediaNumber?: number;
    fileType: string;
    timestamp?: Date;
  }): string {
    const config = this.loadConfiguration();
    const { 
      sampleId = 'sample', 
      slideId = 'slide',
      gridPosition = 'A1',
      depthLevel = 1,
      mediaNumber = 1,
      fileType,
      timestamp = new Date()
    } = params;

    // Build enhanced filename with all necessary data
    const filenameComponents = [];
    
    // 1. App identifier prefix (shorter version)
    filenameComponents.push('DSAI');
    
    // 2. Timestamp (YYYYMMDDHHMMSS format for easy sorting)
    const timestampStr = timestamp.toISOString()
      .replace(/[-:T.]/g, '')
      .slice(0, 14); // YYYYMMDDHHMMSS
    filenameComponents.push(timestampStr);
    
    // 3. Sample ID
    if (sampleId) {
      filenameComponents.push(sampleId);
    }
    
    // 4. Slide ID
    if (slideId) {
      filenameComponents.push(slideId);
    }
    
    // 5. Grid position (A1, B2, etc.)
    if (gridPosition) {
      filenameComponents.push(gridPosition);
    }
    
    // 6. Depth level
    if (depthLevel) {
      filenameComponents.push(`depth${depthLevel}`);
    }
    
    // 7. Media number (if multiple captures at same position/depth)
    if (mediaNumber && mediaNumber > 1) {
      filenameComponents.push(`media${mediaNumber.toString().padStart(2, '0')}`);
    }
    
    // Build final filename
    const filename = `${filenameComponents.join('_')}.${fileType}`;
    
    // Build directory path - keep it simple
    let basePath = config.mediaDirectory;
    
    // Optional: Organize by sample for easier management
    if (config.organization.createSampleFolders && sampleId) {
      basePath = path.join(basePath, sampleId);
    }
    
    // Ensure directory exists
    if (!fs.existsSync(basePath)) {
      fs.mkdirSync(basePath, { recursive: true });
    }
    
    console.log('📁 Generated enhanced filename:', {
      filename,
      components: filenameComponents,
      fullPath: path.join(basePath, filename)
    });
    
    return path.join(basePath, filename);
  }

  /**
   * Single canonical sample-name normalization for directories and filenames.
   * Keeping one implementation avoids the trailing-punctuation mismatch that
   * made a folder named `new_test_no_gps-<id>` unfindable under the prefix
   * `new_test_no_gps_-`.
   */
  private cleanSampleName(sampleName: string | undefined): string {
    return String(sampleName || 'sample')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  /**
   * Create organized directory structure for a sample
   */
  async createSampleDirectory(sampleId: string, sampleName?: string): Promise<string> {
    try {
      console.log(`🔍 [STORAGE DEBUG] createSampleDirectory called with:`, {
        sampleId,
        sampleName,
        hasSampleName: !!sampleName,
        sampleNameTrimmed: sampleName?.trim(),
        sampleNameLength: sampleName?.length
      });
      
      let sampleDirName: string;
      if (sampleName && sampleName.trim()) {
        // Use format: SampleName_ID (clean the sample name for filename use)
        const cleanSampleName = this.cleanSampleName(sampleName);
        sampleDirName = `${cleanSampleName}-${sampleId}`;
        console.log(`🔍 [STORAGE DEBUG] Using sample name: "${sampleName}" -> "${cleanSampleName}" -> "${sampleDirName}"`);
      } else {
        // Fallback to just sample ID if no name available
        sampleDirName = `Sample_${sampleId}`;
        console.log(`🔍 [STORAGE DEBUG] No sample name available, using fallback: "${sampleDirName}"`);
      }
      
      const mediaDirectory = this.loadConfiguration().mediaDirectory;
      const safeSampleDirName = sampleDirName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const sampleDir = path.join(mediaDirectory, safeSampleDirName);
      await fs.promises.mkdir(sampleDir, { recursive: true });
      
      console.log(`📁 Created sample directory: ${sampleDir}`);
      return sampleDir;
    } catch (error) {
      console.error('❌ Failed to create sample directory:', error);
      throw error;
    }
  }

  /**
   * Create slide directory within a sample
   */
  async createSlideDirectory(sampleId: string, slideId: string, slideDescription?: string, sampleName?: string, slideNumber?: number): Promise<string> {
    try {
      const sampleDir = await this.getSampleDirectory(sampleId, sampleName);
      const safeSlideId = String(slideId || 'slide').replace(/[^a-zA-Z0-9_-]/g, '_');
      
      // Create slide directory name using slide number: SampleName-Slide XX
      let slideDirName: string;
      if (sampleName && slideNumber) {
        // Use format: SampleName-Slide XX
        const cleanSampleName = this.cleanSampleName(sampleName);
        const paddedSlideNumber = slideNumber.toString().padStart(2, '0');
        slideDirName = `${cleanSampleName}-Slide ${paddedSlideNumber}`;
      } else if (slideDescription && slideDescription.trim()) {
        // Fallback to description if no sample name or slide number
        const cleanDescription = this.cleanSampleName(slideDescription);
        slideDirName = `${cleanDescription}-${safeSlideId}`;
      } else {
        // Ultimate fallback to just slide ID
        slideDirName = `Slide_${safeSlideId}`;
      }
      
      const slideDir = path.join(sampleDir, slideDirName);
      await fs.promises.mkdir(slideDir, { recursive: true });
      
      console.log(`📁 Created slide directory: ${slideDir}`);
      return slideDir;
    } catch (error) {
      console.error('❌ Failed to create slide directory:', error);
      throw error;
    }
  }

  /**
   * Get slide directory path within a sample
   */
  async getSlideDirectory(sampleId: string, slideId: string, slideNumber: number, sampleName: string): Promise<string> {
    try {
      const sampleDir = await this.getSampleDirectory(sampleId, sampleName);
      
      // Look for existing slide directory with the correct naming format
      const slideDirs = await fs.promises.readdir(sampleDir);
      const cleanSampleName = this.cleanSampleName(sampleName);
      const paddedSlideNumber = slideNumber.toString().padStart(2, '0');
      const expectedSlideDirName = `${cleanSampleName}-Slide ${paddedSlideNumber}`;
      
      const slideDir = slideDirs.find(dir => dir === expectedSlideDirName);
      
      if (slideDir) {
        return path.join(sampleDir, slideDir);
      } else {
        throw new Error(`Slide directory not found: ${expectedSlideDirName}`);
      }
    } catch (error) {
      console.error('❌ Failed to get slide directory:', error);
      throw error;
    }
  }

  /**
   * Get sample directory path
   */
  async getSampleDirectory(sampleId: string, sampleName?: string): Promise<string> {
    try {
      const mediaDir = this.loadConfiguration().mediaDirectory;
      const sampleDirs = await fs.promises.readdir(mediaDir);
      
      // Find directory that ends with the sample ID (new format: SampleName-ID)
      const safeSampleId = String(sampleId || 'sample').replace(/[^a-zA-Z0-9_-]/g, '_');
      const sampleDir = sampleDirs.find(dir => dir.endsWith(`-${safeSampleId}`));
      
      if (sampleDir) {
        return path.join(mediaDir, sampleDir);
      } else {
        // Create if doesn't exist - pass the sample name for proper directory naming
        return await this.createSampleDirectory(sampleId, sampleName);
      }
    } catch (error) {
      console.error('❌ Failed to get sample directory:', error);
      throw error;
    }
  }

  /**
   * Generate clean media filename
   */
  generateMediaFilename(sampleId: string, gridPosition: string, depth: number, sequence: number, extension: string): string {
    return `S${sampleId}_${gridPosition}_depth${depth}_${sequence.toString().padStart(3, '0')}.${extension}`;
  }

  /**
   * Get organized media path for a sample and slide
   */
  async getOrganizedMediaPath(
    sampleId: string,
    sampleName: string, 
    slideNumber: number, 
    captureDate: string, 
    gridPosition: string, 
    depth: number, 
    imageNumber: number, 
    extension: string
  ): Promise<{ fullPath: string, filename: string }> {
    try {
      // Clean sample name for directory use
      const cleanSampleName = this.cleanSampleName(sampleName);
      
      // Pad slide number for consistent sorting
      const paddedSlideNumber = slideNumber.toString().padStart(2, '0');
      
      // Resolve the sample directory by ID (creates it when missing). Matching
      // by name prefix used to route captures into the wrong folder when two
      // samples shared a name.
      const sampleDirPath = await this.getSampleDirectory(sampleId, sampleName);
      
      // Create slide directory path: SampleName-Slide XX
      const slideDirName = `${cleanSampleName}-Slide ${paddedSlideNumber}`;
      const slideDirPath = path.join(sampleDirPath, slideDirName);
      
      // Ensure the slide directory exists
      await fs.promises.mkdir(slideDirPath, { recursive: true });
      
      // Generate filename according to our specification: SampleName_SlideXX_Grid_depth_Sequence
      const safeGrid = String(gridPosition || 'A1').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeDepth = Number.isFinite(Number(depth)) ? Number(depth) : 0;
      const safeSequence = Number.isFinite(Number(imageNumber)) ? Number(imageNumber) : 1;
      const safeExtension = String(extension || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
      const filename = `${cleanSampleName}_Slide${slideNumber}_${safeGrid}_depth${safeDepth}_${safeSequence.toString().padStart(3, '0')}.${safeExtension}`;
      const fullPath = path.join(slideDirPath, filename);
      
      console.log(`📁 Saving media to: ${fullPath}`);
      
      return { fullPath, filename };
    } catch (error) {
      console.error('❌ Failed to get organized media path:', error);
      throw error;
    }
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    console.log('🧹 Cleaning up Storage Service...');
    // No persistent resources to clean up currently
    console.log('✅ Storage Service cleaned up');
  }
}

export { StorageService };
