import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface StorageConfiguration {
  mediaDirectory: string;
  secondaryMediaDirectory?: string;
  autoSave: boolean;
  fileFormat: {
    images: 'jpg' | 'png' | 'tiff';
    videos: 'mp4' | 'avi';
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

interface StorageStats {
  totalFiles: number;
  totalSize: number; // bytes
  imagesCount: number;
  videosCount: number;
  availableSpace: number; // bytes
  lastCleanup: string;
}

const StorageSettings: React.FC = () => {
  const { theme } = useTheme();
  
  // Storage configuration state
  const [config, setConfig] = useState<StorageConfiguration>({
    mediaDirectory: '~/Library/Application Support/deepsoilai-desktop/media',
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
  });

  // Storage statistics state  
  const [stats, setStats] = useState<StorageStats>({
    totalFiles: 0,
    totalSize: 0,
    imagesCount: 0,
    videosCount: 0,
    availableSpace: 0,
    lastCleanup: 'Never'
  });

  const [isLoading, setIsLoading] = useState(false);

  // Load storage settings and stats on component mount
  useEffect(() => {
    loadStorageSettings();
    loadStorageStats();
  }, []);

  const loadStorageSettings = async () => {
    try {
      // Get current storage configuration from main process
      const settings = await window.electronAPI.getStorageSettings();
      if (settings) {
        setConfig(settings);
      }
    } catch (error) {
      console.error('Failed to load storage settings:', error);
    }
  };

  const loadStorageStats = async () => {
    try {
      // Get storage statistics from main process
      const statistics = await window.electronAPI.getStorageStats();
      if (statistics) {
        setStats(statistics);
      }
    } catch (error) {
      console.error('Failed to load storage stats:', error);
    }
  };

  const handleConfigChange = async (newConfig: StorageConfiguration) => {
    try {
      setConfig(newConfig);
      // Save configuration to main process
      await window.electronAPI.saveStorageSettings(newConfig);
      console.log('✅ Storage settings saved');
    } catch (error) {
      console.error('❌ Failed to save storage settings:', error);
    }
  };

  

  const handleSecondaryDirectoryChange = async () => {
    try {
      // Open directory picker
      const result = await window.electronAPI.selectSecondaryDirectory();
      if (result && !result.canceled && result.filePaths.length > 0) {
        const newConfig = {
          ...config,
          secondaryMediaDirectory: result.filePaths[0]
        };
        await handleConfigChange(newConfig);
      }
    } catch (error) {
      console.error('Failed to change secondary directory:', error);
    }
  };

  const handleCleanupStorage = async () => {
    if (!confirm('This will delete all media files and reset storage statistics. This action cannot be undone. Continue?')) {
      return;
    }

    try {
      setIsLoading(true);
      await window.electronAPI.cleanupStorage();
      await loadStorageStats();
      console.log('✅ Storage cleanup completed');
    } catch (error) {
      console.error('❌ Failed to cleanup storage:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 MB';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const generateSampleFilename = (): string => {
    const timestamp = config.naming.includeTimestamp ? `_${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}` : '';
    const sampleInfo = config.naming.includeSampleInfo ? 'MySample_slide1' : 'capture';
    const gridPos = config.naming.includeGridPosition ? '_A1' : '';
    const prefix = config.naming.customPrefix ? `${config.naming.customPrefix}_` : '';
    
    // Updated to reflect a more realistic and descriptive sample filename
    return `${prefix}MySoilSample_A1_depth50_001${timestamp}.${config.fileFormat.images}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
          📁 Storage & Media Settings
        </h2>
        <button
          onClick={loadStorageStats}
          className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
        >
          🔄 Refresh Stats
        </button>
      </div>

      {/* Storage Location Configuration */}
      <div 
        className="p-4 rounded-lg border"
        style={{ 
          backgroundColor: theme.colors.surface.secondary,
          borderColor: theme.colors.border.primary
        }}
      >
        <h3 className="text-lg font-medium mb-4" style={{ color: theme.colors.text.primary }}>
          📂 Storage Location
        </h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
              Secondary Media Directory (Optional)
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={config.secondaryMediaDirectory || ''}
                readOnly
                placeholder="No secondary location set"
                className="flex-1 px-3 py-2 border rounded-lg"
                style={{ 
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.secondary,
                  color: theme.colors.text.primary
                }}
              />
              <button 
                onClick={handleSecondaryDirectoryChange}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                📁 Change
              </button>
            </div>
            <p className="text-xs mt-2" style={{ color: theme.colors.text.secondary }}>
              Save a copy of all media to a second location (e.g., an external drive).
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                Auto-save captures
              </p>
              <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                Automatically save all captured media with organized naming
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.autoSave}
              onChange={(e) => handleConfigChange({
                ...config,
                autoSave: e.target.checked
              })}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
          </div>
        </div>
      </div>

      {/* File Format Settings */}
      <div 
        className="p-4 rounded-lg border"
        style={{ 
          backgroundColor: theme.colors.surface.secondary,
          borderColor: theme.colors.border.primary
        }}
      >
        <h3 className="text-lg font-medium mb-4" style={{ color: theme.colors.text.primary }}>
          🖼️ File Format Settings
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
              Image Format
            </label>
            <select
              value={config.fileFormat.images}
              onChange={(e) => handleConfigChange({
                ...config,
                fileFormat: {
                  ...config.fileFormat,
                  images: e.target.value as 'jpg' | 'png' | 'tiff'
                }
              })}
              className="w-full px-3 py-2 border rounded-lg"
              style={{ 
                borderColor: theme.colors.border.primary,
                backgroundColor: theme.colors.surface.primary,
                color: theme.colors.text.primary
              }}
            >
              <option value="jpg" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                JPEG (.jpg) - Smaller files
              </option>
              <option value="png" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                PNG (.png) - Lossless
              </option>
              <option value="tiff" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                TIFF (.tiff) - Scientific quality
              </option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
              Video Format
            </label>
            <select
              value={config.fileFormat.videos}
              onChange={(e) => handleConfigChange({
                ...config,
                fileFormat: {
                  ...config.fileFormat,
                  videos: e.target.value as 'mp4' | 'avi'
                }
              })}
              className="w-full px-3 py-2 border rounded-lg"
              style={{ 
                borderColor: theme.colors.border.primary,
                backgroundColor: theme.colors.surface.primary,
                color: theme.colors.text.primary
              }}
            >
              <option value="mp4" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                MP4 (.mp4) - Standard
              </option>
              <option value="avi" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                AVI (.avi) - Uncompressed
              </option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
              Image Quality: {config.fileFormat.quality}%
            </label>
            <input
              type="range"
              min="50"
              max="100"
              value={config.fileFormat.quality}
              onChange={(e) => handleConfigChange({
                ...config,
                fileFormat: {
                  ...config.fileFormat,
                  quality: parseInt(e.target.value)
                }
              })}
              className="w-full"
            />
            <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
              <span>Smaller files</span>
              <span>Better quality</span>
            </div>
          </div>
        </div>
      </div>

      {/* File Naming Convention */}
      <div 
        className="p-4 rounded-lg border"
        style={{ 
          backgroundColor: theme.colors.surface.secondary,
          borderColor: theme.colors.border.primary
        }}
      >
        <h3 className="text-lg font-medium mb-4" style={{ color: theme.colors.text.primary }}>
          🏷️ File Naming Convention
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={config.naming.includeTimestamp}
                onChange={(e) => handleConfigChange({
                  ...config,
                  naming: {
                    ...config.naming,
                    includeTimestamp: e.target.checked
                  }
                })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
              />
              <label style={{ color: theme.colors.text.primary }}>Include timestamp</label>
            </div>
            
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={config.naming.includeSampleInfo}
                onChange={(e) => handleConfigChange({
                  ...config,
                  naming: {
                    ...config.naming,
                    includeSampleInfo: e.target.checked
                  }
                })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
              />
              <label style={{ color: theme.colors.text.primary }}>Include sample info</label>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                checked={config.naming.includeGridPosition}
                onChange={(e) => handleConfigChange({
                  ...config,
                  naming: {
                    ...config.naming,
                    includeGridPosition: e.target.checked
                  }
                })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-2"
              />
              <label style={{ color: theme.colors.text.primary }}>Include grid position</label>
            </div>

            <div>
              <input
                type="text"
                placeholder="Custom prefix (optional)"
                value={config.naming.customPrefix}
                onChange={(e) => handleConfigChange({
                  ...config,
                  naming: {
                    ...config.naming,
                    customPrefix: e.target.value
                  }
                })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                style={{ borderColor: theme.colors.border.primary }}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Preview filename:
            </label>
            <div 
              className="px-3 py-2 rounded border text-sm font-mono"
              style={{ 
                backgroundColor: theme.colors.surface.primary,
                borderColor: theme.colors.border.primary,
                color: theme.colors.text.secondary
              }}
            >
              {generateSampleFilename()}
            </div>
          </div>
        </div>
      </div>

      {/* Storage Statistics */}
      <div 
        className="p-4 rounded-lg border"
        style={{ 
          backgroundColor: theme.colors.surface.secondary,
          borderColor: theme.colors.border.primary
        }}
      >
        <h3 className="text-lg font-medium mb-4" style={{ color: theme.colors.text.primary }}>
          📊 Storage Statistics
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-600">{stats.totalFiles}</p>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>Total Files</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">{formatFileSize(stats.totalSize)}</p>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>Storage Used</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-purple-600">{stats.imagesCount}</p>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>Images</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-orange-600">{stats.videosCount}</p>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>Videos</p>
          </div>
        </div>

        <div className="flex space-x-3">
          <button 
            onClick={() => window.electronAPI.openStorageDirectory()}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            📂 Open Storage Folder
          </button>
          <button 
            onClick={handleCleanupStorage}
            disabled={isLoading}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            {isLoading ? '🔄 Cleaning...' : '🗑️ Clear All Media'}
          </button>
        </div>
      </div>

      {/* Cloud Sync Preview */}
      <div 
        className="p-4 rounded-lg border border-dashed"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.secondary
        }}
      >
        <h3 className="text-lg font-medium mb-2" style={{ color: theme.colors.text.primary }}>
          ☁️ Cloud Sync (Coming Soon)
        </h3>
        <p className="text-sm mb-3" style={{ color: theme.colors.text.secondary }}>
          Future feature: Automatic sync with DeepSoil AI cloud platform for backup and remote access.
        </p>
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            disabled
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded opacity-50"
          />
          <label className="text-sm opacity-50" style={{ color: theme.colors.text.secondary }}>
            Enable automatic cloud backup
          </label>
        </div>
      </div>
    </div>
  );
};

export default StorageSettings;
