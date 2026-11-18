import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import EnhancedGridModal from '../components/EnhancedGridModal';
import OrganismAnnotationsPanel from '../components/OrganismAnnotationsPanel';
import MicroscopeSettingsPanel from '../components/MicroscopeSettingsPanel';

interface MediaFile {
  id: string;
  filename: string;
  filePath: string;
  fileType: 'image' | 'video';
  fileSize: number;
  timestamp: string;
  created_at?: string;
  sampleId: string;
  slideId: string;
  gridPosition: string;
  depthLevel: number;
  mediaNumber: number;
  organisms?: string[];
}

interface StorageStats {
  totalFiles: number;
  totalSize: number;
  imagesCount: number;
  videosCount: number;
  availableSpace: number;
}

const Media: React.FC = () => {
  const { theme } = useTheme();
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSample, setSelectedSample] = useState<string>('');
  const [samples, setSamples] = useState<any[]>([]);
  const [selectedSlide, setSelectedSlide] = useState<string>('');
  const [slides, setSlides] = useState<any[]>([]);
  const [showGridModal, setShowGridModal] = useState(false);
  const [expandedMedia, setExpandedMedia] = useState<Record<string, boolean>>({});

  const [settingsByMediaId, setSettingsByMediaId] = useState<Record<string, any>>({});


  // Load storage statistics and sample list after resolving identity
  useEffect(() => {
    loadStorageStats();
    (async () => {
      let userId = 'user-123';
      try {
        const result = await window.electronAPI.getAuthUserId();
        if (result?.userId) userId = result.userId;
      } catch { /* fallback */ }
      await loadSamples(userId);
    })();
  }, []);

  // Load slides when sample changes
  useEffect(() => {
    if (selectedSample) {
      loadSampleSlides(selectedSample);
    } else {
      setSlides([]);
      setSelectedSlide('');
      setMediaFiles([]);
    }
  }, [selectedSample]);

  // Load media files for the selected slide
  useEffect(() => {
    if (selectedSample && selectedSlide) {
      loadSampleMedia(selectedSample, selectedSlide);
    } else {
      setMediaFiles([]);
    }
  }, [selectedSample, selectedSlide]);

  const loadStorageStats = async () => {
    try {
      const stats = await window.electronAPI.getStorageStats();
      setStorageStats(stats);
    } catch (err) {
      console.error('Error loading storage stats:', err);
      setError('Failed to load storage statistics');
    }
  };

  const loadSamples = async (userId: string) => {
    try {
      const samplesData = await window.electronAPI.getSamples(userId);
      setSamples(samplesData);
    } catch (err) {
      console.error('Error loading samples:', err);
    }
  };

  const loadSampleSlides = async (sampleId: string) => {
    try {
      const slidesData = await window.electronAPI.getSlides(sampleId);
      setSlides(slidesData);
      // Auto-select first slide if available
      if (slidesData.length > 0) {
        setSelectedSlide(slidesData[0].id);
      }
    } catch (err) {
      console.error('Error loading slides:', err);
    }
  };

  const loadSampleMedia = async (sampleId: string, slideId: string) => {
    try {
      setLoading(true);
      const media = await window.electronAPI.getMediaForSlide(sampleId, slideId);
      setMediaFiles(media);
      // Reset expanded and metadata caches on sample change
      setExpandedMedia({});

      setSettingsByMediaId({});
    } catch (err) {
      console.error('Error loading sample media:', err);
      setError('Failed to load media files');
    } finally {
      setLoading(false);
    }
  };

  const toggleDetails = async (fileId: string) => {
    const nextExpanded = !expandedMedia[fileId];
    setExpandedMedia(prev => ({ ...prev, [fileId]: nextExpanded }));
    if (nextExpanded) {
      try {
        const sets = await window.electronAPI.getMicroscopeSettingsForMedia(fileId);
        if (sets) setSettingsByMediaId(prev => ({ ...prev, [fileId]: sets }));
      } catch (err) {
        console.warn('Failed to load media metadata:', err);
      }
    }
  };

  const handleDeleteMedia = async (mediaId: string) => {
    if (window.confirm('Are you sure you want to delete this media file?')) {
      try {
        const success = await window.electronAPI.deleteMediaFile(mediaId);
        if (success) {
          if (selectedSample && selectedSlide) {
            await loadSampleMedia(selectedSample, selectedSlide);
          }
          await loadStorageStats();
        }
      } catch (err) {
        console.error('Error deleting media file:', err);
        setError('Failed to delete media file');
      }
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString();
  };

  const exportAllMedia = async () => {
    if (!selectedSample) return;
    
    try {
      setLoading(true);
      
      // Request user to select export directory
      const result = await window.electronAPI.showOpenDialog({
        title: 'Select Export Directory',
        properties: ['openDirectory'],
        buttonLabel: 'Export Here'
      });
      
      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return;
      }
      
      const exportDir = result.filePaths[0];
      const exportResult = await window.electronAPI.exportSampleData(selectedSample, exportDir);
      if (exportResult) {
        alert(`Media exported successfully to ${exportDir}`);
      } else {
        setError('No media files were exported');
      }
      
    } catch (err) {
      console.error('Error exporting media:', err);
      setError('Failed to export media files');
    } finally {
      setLoading(false);
    }
  };

  const generateReport = async () => {
    if (!selectedSample) return;
    
    try {
      setLoading(true);
      
      // Get sample details
      const sample = samples.find(s => s.id === selectedSample);
      if (!sample) return;
      
      // Generate comprehensive report
      const reportData = {
        sample,
        mediaFiles,
        captureStats: {
          totalImages: mediaFiles.filter(m => m.fileType === 'image').length,
          totalVideos: mediaFiles.filter(m => m.fileType === 'video').length,
          totalSize: mediaFiles.reduce((sum, m) => sum + m.fileSize, 0),
          dateRange: {
            earliest: mediaFiles.reduce((earliest, m) => {
              const value = m.timestamp || m.created_at || '';
              return !earliest || value < earliest ? value : earliest;
            }, ''),
            latest: mediaFiles.reduce((latest, m) => {
              const value = m.timestamp || m.created_at || '';
              return !latest || value > latest ? value : latest;
            }, '')
          }
        },
        generatedAt: new Date().toISOString()
      };
      
      // Request user to select save location
      const result = await window.electronAPI.showSaveDialog({
        title: 'Save Sample Report',
        defaultPath: `${sample.name}_Report_${new Date().toISOString().slice(0, 10)}.json`,
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });
      
      if (result.canceled || !result.filePath) {
        return;
      }
      
      // Save report
      await window.electronAPI.writeFile(result.filePath, JSON.stringify(reportData, null, 2));
      alert(`Report saved successfully to ${result.filePath}`);
      
    } catch (err) {
      console.error('Error generating report:', err);
      setError('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="mb-8">
        <h1 
          className="text-3xl font-bold"
          style={{ color: theme.colors.text.primary }}
        >
          Media Management
        </h1>
        <p 
          className="mt-2"
          style={{ color: theme.colors.text.secondary }}
        >
          Manage captured images, videos, and storage.
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <span className="text-red-400">⚠️</span>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Storage Statistics */}
      {storageStats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div 
            className="p-6 rounded-lg shadow-sm border"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              borderColor: theme.colors.border.primary
            }}
          >
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <span className="text-2xl">📁</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                  Total Files
                </p>
                <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                  {storageStats.totalFiles}
                </p>
              </div>
            </div>
          </div>

          <div 
            className="p-6 rounded-lg shadow-sm border"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              borderColor: theme.colors.border.primary
            }}
          >
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <span className="text-2xl">📷</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                  Images
                </p>
                <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                  {storageStats.imagesCount}
                </p>
              </div>
            </div>
          </div>

          <div 
            className="p-6 rounded-lg shadow-sm border"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              borderColor: theme.colors.border.primary
            }}
          >
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <span className="text-2xl">🎬</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                  Videos
                </p>
                <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                  {storageStats.videosCount}
                </p>
              </div>
            </div>
          </div>

          <div 
            className="p-6 rounded-lg shadow-sm border"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              borderColor: theme.colors.border.primary
            }}
          >
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <span className="text-2xl">💾</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                  Total Size
                </p>
                <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                  {formatFileSize(storageStats.totalSize)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sample Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div>
          <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
            Select Sample to View Media
          </label>
          <select
            value={selectedSample}
            onChange={(e) => setSelectedSample(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              color: theme.colors.text.primary,
              borderColor: theme.colors.border.primary
            }}
          >
            <option value="" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
              Select a sample...
            </option>
            {samples.map((sample) => (
              <option 
                key={sample.id} 
                value={sample.id}
                style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                {sample.name}
              </option>
            ))}
          </select>
        </div>

        {/* Slide Selection */}
        {selectedSample && slides.length > 0 && (
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
              Select Slide
            </label>
            <select
              value={selectedSlide}
              onChange={(e) => setSelectedSlide(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              style={{ 
                backgroundColor: theme.colors.surface.primary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
            >
              <option value="" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                Select a slide...
              </option>
              {slides.map((slide) => (
                <option 
                  key={slide.id} 
                  value={slide.id}
                  style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
                >
                  {(slide as any).name || `Slide ${slide.slide_number}`} {slide.description ? `- ${slide.description}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      {selectedSample && selectedSlide && (
        <div className="mb-6">
          <div className="flex flex-wrap gap-4 mb-4">
            <button
              onClick={() => setShowGridModal(true)}
              className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition-colors flex items-center space-x-2"
            >
              <span>🖼️</span>
              <span>View Media by Grid Position</span>
            </button>
            
            <button
              onClick={exportAllMedia}
              className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
              disabled={loading || mediaFiles.length === 0}
            >
              <span>📤</span>
              <span>Export All Media</span>
            </button>
            
            <button
              onClick={generateReport}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
              disabled={loading || mediaFiles.length === 0}
            >
              <span>📄</span>
              <span>Generate Report</span>
            </button>
          </div>
          
          <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
            Browse captured media organized by grid positions (A1-E5) with depth level visualization, 
            export files, or generate detailed reports.
          </p>
        </div>
      )}

      {/* Media Files List */}
      {selectedSample && (
        <div 
          className="rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <div className="p-6 border-b" style={{ borderColor: theme.colors.border.primary }}>
            <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
              Media Files
            </h3>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {mediaFiles.length} files found
            </p>
          </div>

          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2" style={{ color: theme.colors.text.secondary }}>
                Loading media files...
              </p>
            </div>
          ) : mediaFiles.length === 0 ? (
            <div className="p-8 text-center">
              <span className="text-4xl mb-4 block">📁</span>
              <p style={{ color: theme.colors.text.secondary }}>
                No media files found for this sample
              </p>
              <p className="text-sm mt-2" style={{ color: theme.colors.text.secondary }}>
                Capture some images or videos to see them here
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: theme.colors.border.primary }}>
              {mediaFiles.map((file) => (
                <div 
                  key={file.id}
                  className="p-6 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800"
                  style={{ backgroundColor: theme.colors.surface.primary }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <span className="text-2xl">
                          {file.fileType === 'image' ? '📷' : '🎬'}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-lg font-medium" style={{ color: theme.colors.text.primary }}>
                          {file.filename}
                        </h4>
                        <div className="flex items-center space-x-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                          <span>{formatFileSize(file.fileSize)}</span>
                          <span>{formatDate(file.timestamp || file.created_at || '')}</span>
                          <span className="capitalize">{file.fileType}</span>
                        </div>
                        {/* file.metadata is not defined in the current MediaFile interface */}
                        {/* {file.metadata && (
                          <p className="text-sm mt-1" style={{ color: theme.colors.text.secondary }}>
                            {JSON.stringify(file.metadata)}
                          </p>
                        )} */}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => toggleDetails(file.id)}
                        className="px-3 py-1 text-sm bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200"
                      >
                        ℹ️ Details
                      </button>
                      <button
                        onClick={() => handleDeleteMedia(file.id)}
                        className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                  {expandedMedia[file.id] && (
                    <div className="mt-4 p-4 border rounded" style={{ borderColor: theme.colors.border.primary }}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <OrganismAnnotationsPanel
                          value={[]}
                          onChange={() => {}}
                          mediaId={file.id}
                        />
                        <MicroscopeSettingsPanel
                          value={settingsByMediaId[file.id]}
                          onChange={() => {}}
                          mediaId={file.id}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Enhanced Grid Modal */}
      <EnhancedGridModal
        isOpen={showGridModal}
        onClose={() => setShowGridModal(false)}
        slideId={selectedSlide}
        sampleId={selectedSample}
        currentGridPosition="A1"
        onGridPositionSelect={() => {}} // Not used in browse mode
        media={mediaFiles}
        mode="browse"
      />
    </div>
  );
};

export default Media; 