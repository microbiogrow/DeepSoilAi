import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { BIOLUMINESCENCE_COLORS } from '../utils/bioColors';
import { getAllGridPositions } from '../utils/gridUtils';
import OrganismAnnotationsPanel from './OrganismAnnotationsPanel';
import BatchOrganismTagBar from './BatchOrganismTagBar';
import MicroscopeSettingsPanel from './MicroscopeSettingsPanel';

interface MediaFile {
  id: string;
  filename: string;
  filePath: string;
  fileType: 'image' | 'video';
  fileSize: number;
  timestamp: string;
  sampleId: string;
  slideId: string;
  gridPosition: string;
  depthLevel: number;
  organisms?: string[] | string; // Allow both array and JSON string formats
}

interface GridMediaStats {
  [gridPosition: string]: {
    totalFiles: number;
    imageCount: number;
    videoCount: number;
    depthLevels: number[];
    latestCapture?: string;
  };
}

interface EnhancedGridModalProps {
  isOpen: boolean;
  onClose: () => void;
  slideId: string;
  sampleId: string;
  currentGridPosition: string;
  onGridPositionSelect: (gridPosition: string) => void;
  media: MediaFile[];
  mode?: 'navigation' | 'browse';
  onAddExtraFrame?: (gridPosition: string) => void;
}

const EnhancedGridModal: React.FC<EnhancedGridModalProps> = ({
  isOpen,
  onClose,
  slideId,
  sampleId: _sampleId,
  currentGridPosition,
  onGridPositionSelect,
  media,
  mode = 'navigation',
  onAddExtraFrame
}) => {
  const { theme } = useTheme();
  const [gridMediaStats, setGridMediaStats] = useState<GridMediaStats>({});
  const [selectedGridPosition, setSelectedGridPosition] = useState<string | null>(null);
  const [selectedGridMedia, setSelectedGridMedia] = useState<MediaFile[]>([]);
  const [isLoadingMedia] = useState(false);
  // Default to gallery view for browse mode; keep grid for navigation mode
  const [viewMode, setViewMode] = useState<'grid' | 'gallery'>(mode === 'browse' ? 'gallery' : 'grid');
  const [fullScreenMedia, setFullScreenMedia] = useState<MediaFile | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([]);

  // Generate a secure URL for the media file using our custom protocol
  const getFileUrl = (filePath: string) => {
    const normalized = String(filePath || '').replace(/\\/g, '/');
    // Storage can live outside userData/media; send the absolute path and let
    // the protocol handler validate it against the configured root.
    if (normalized.startsWith('/')) {
      return `media://file?path=${encodeURIComponent(normalized)}`;
    }
    const marker = '/media/';
    const idx = normalized.indexOf(marker);
    const rel = idx >= 0 ? normalized.substring(idx + marker.length) : normalized;
    return `media://file?path=${encodeURIComponent(rel)}`;
  };

  // Load media statistics for all grid positions
  useEffect(() => {
    if (isOpen && slideId) {
      const stats: GridMediaStats = {};
      for (const m of media) {
        if (!stats[m.gridPosition]) {
          stats[m.gridPosition] = {
            totalFiles: 0,
            imageCount: 0,
            videoCount: 0,
            depthLevels: [],
          };
        }
        stats[m.gridPosition].totalFiles++;
        if (m.fileType === 'image') {
          stats[m.gridPosition].imageCount++;
        } else {
          stats[m.gridPosition].videoCount++;
        }
        if (!stats[m.gridPosition].depthLevels.includes(m.depthLevel)) {
          stats[m.gridPosition].depthLevels.push(m.depthLevel);
        }
      }
      setGridMediaStats(stats);
    }
  }, [isOpen, slideId, media]);

  const handleGridPositionClick = (gridPosition: string) => {
    if (mode === 'navigation') {
      onGridPositionSelect(gridPosition);
      onClose();
    } else {
      setSelectedGridPosition(gridPosition);
      setSelectedGridMedia(media.filter(m => m.gridPosition === gridPosition));
      setViewMode('gallery');
    }
  };

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const exportMedia = async (mediaItem: MediaFile) => {
    try {
      const result = await window.electronAPI.showSaveDialog({
        title: 'Export Media',
        defaultPath: mediaItem.filename,
        filters: [
          { name: 'All Files', extensions: ['*'] },
        ],
      });

      if (result.canceled || !result.filePath) return;

      const success = await window.electronAPI.copyFile(mediaItem.filePath, result.filePath);
      if (success) {
        alert(`Media exported to ${result.filePath}`);
      } else {
        alert('Failed to export media');
      }
    } catch (error) {
      console.error('Failed to export media:', error);
      alert('Failed to export media');
    }
  };

  const formatTimestamp = (timestamp: string): string => {
    return new Date(timestamp).toLocaleDateString();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div 
        className="bg-white rounded-lg p-6 w-full max-w-6xl mx-4 max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <div>
              <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
                {mode === 'navigation' ? 'Frame Grid Navigation' : 'Media Browser'} - Slide {slideId}
              </h2>
              {mode === 'browse' && (
                <div className="flex items-center space-x-4 mt-1 text-sm" style={{ color: theme.colors.text.secondary }}>
                  <span>📊 {Object.keys(gridMediaStats).length} positions with media</span>
                  <span>📷 {Object.values(gridMediaStats).reduce((sum, stats) => sum + stats.imageCount, 0)} images</span>
                  <span>🎥 {Object.values(gridMediaStats).reduce((sum, stats) => sum + stats.videoCount, 0)} videos</span>
                </div>
              )}
            </div>
            
            {/* In browse mode, emphasize gallery; provide link to full grid */}
            {mode === 'browse' && (
              <button
                onClick={() => setViewMode('grid')}
                className="px-3 py-1 rounded text-sm bg-gray-200 text-gray-700 hover:bg-gray-300"
                title="Open Full Grid"
              >
                Full Grid
              </button>
            )}
          </div>
          
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-gray-800 text-2xl transition-colors"
            style={{ color: theme.colors.text.secondary }}
          >
            ✕
          </button>
        </div>

        {/* Grid View */}
        {viewMode === 'grid' && (
          <>
            <div className="grid grid-cols-5 gap-4 mb-6">
              {getAllGridPositions().map((gridPosition, index) => {
                const isCurrentFrame = currentGridPosition === gridPosition;
                const stats = gridMediaStats[gridPosition];
                const hasMedia = stats && stats.totalFiles > 0;
                
                return (
                  <div
                    key={index}
                    className={`relative aspect-square border-2 rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 ${
                      isCurrentFrame 
                        ? 'border-blue-500 bg-blue-50 shadow-lg' 
                        : hasMedia 
                          ? 'border-green-500 bg-green-50 hover:bg-green-100' 
                          : 'border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50'
                    }`}
                    onClick={() => handleGridPositionClick(gridPosition)}
                  >
                    {/* Extra frame '+' button */}
                    {onAddExtraFrame && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onAddExtraFrame(gridPosition); }}
                        className="absolute top-2 right-2 w-6 h-6 rounded-full border bg-white text-gray-700 text-sm flex items-center justify-center hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary }}
                        title={`Add extra frame at ${gridPosition}`}
                      >
                        +
                      </button>
                    )}
                    <div className="text-center p-2">
                      <div className={`text-lg font-bold ${
                        isCurrentFrame ? 'text-blue-600' : hasMedia ? 'text-green-600' : 'text-gray-600'
                      }`}>
                        {gridPosition}
                      </div>
                      
                      {hasMedia && stats ? (
                        <div className="text-xs mt-1 space-y-1">
                          <div className="text-green-600 font-medium">
                            {stats.totalFiles} file{stats.totalFiles > 1 ? 's' : ''}
                          </div>
                          <div className="text-gray-500 flex space-x-2">
                            {stats.imageCount > 0 && (
                              <span>📷 {stats.imageCount}</span>
                            )}
                            {stats.videoCount > 0 && (
                              <span>🎥 {stats.videoCount}</span>
                            )}
                          </div>
                          <div className="text-gray-400">
                            Depths: {stats.depthLevels.join(', ')}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-gray-400 mt-1">
                          {isCurrentFrame ? 'Current' : 'Empty'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="text-sm space-y-1" style={{ color: theme.colors.text.secondary }}>
              <p>• {mode === 'navigation' ? 'Click any frame to navigate to that position' : 'Click any frame to view its media files'}</p>
              <p>• Green frames contain captured media (📷 images, 🎥 videos)</p>
              <p>• Blue frame shows current position</p>
              <p>• Numbers show depth levels captured at each position</p>
            </div>
          </>
        )}

        {/* Gallery View */}
        {viewMode === 'gallery' && (
          <>
            {/* Filter bar for browse mode */}
            {mode === 'browse' && (
              <div className="mb-4">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-sm" style={{ color: theme.colors.text.secondary }}>Filter by position:</span>
                  {Object.entries(gridMediaStats).map(([pos, stats]) => (
                    <button
                      key={pos}
                      onClick={() => {
                        setSelectedGridPosition(pos);
                        setSelectedGridMedia(media.filter(m => m.gridPosition === pos));
                      }}
                      className={`px-2 py-1 text-xs rounded ${selectedGridPosition === pos ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                    >
                      {pos} ({stats.totalFiles})
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setSelectedGridPosition(null);
                      setSelectedGridMedia(media);
                    }}
                    className="ml-2 px-2 py-1 text-xs rounded bg-gray-100 text-gray-700 hover:bg-gray-200"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}

            {/* Mini Grid Overview to preserve frame mapping */}
            {mode === 'browse' && (
              <div className="mb-4">
                    <div className="grid grid-cols-5 gap-2">
                  {getAllGridPositions().map((gridPosition, index) => {
                    const stats = gridMediaStats[gridPosition];
                    const hasMedia = stats && stats.totalFiles > 0;
                    const isSelected = selectedGridPosition === gridPosition;
                    return (
                      <button
                        type="button"
                        key={`mini-${gridPosition}-${index}`}
                        onClick={() => {
                          setSelectedGridPosition(gridPosition);
                          setSelectedGridMedia(media.filter(m => m.gridPosition === gridPosition));
                        }}
                        className={`aspect-square border rounded flex items-center justify-center text-[12px] transition-all ${
                          isSelected ? 'border-blue-500 bg-blue-50' : hasMedia ? 'border-green-500 bg-green-50 hover:bg-green-100' : 'border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50'
                        }`}
                        title={`Position ${gridPosition}${hasMedia ? ` • ${stats.totalFiles} file(s)` : ''}`}
                      >
                        <div className="text-center">
                          <div className={`font-semibold ${isSelected ? 'text-blue-600' : hasMedia ? 'text-green-600' : 'text-gray-600'}`}>{gridPosition}</div>
                          {hasMedia && stats ? (
                            <div className="text-[10px] mt-0.5 text-gray-500">
                              📷 {stats.imageCount} {stats.videoCount > 0 ? `• 🎥 ${stats.videoCount}` : ''}
                            </div>
                          ) : (
                            <div className="text-[10px] mt-0.5 text-gray-400">Empty</div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mb-4">
              {mode === 'browse' ? (
                <>
                  {selectedGridPosition ? (
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => {
                          setSelectedGridPosition(null);
                          setSelectedGridMedia(media);
                        }}
                        className="flex items-center space-x-2 text-blue-600 hover:text-blue-800"
                      >
                        <span>←</span>
                        <span>All Positions</span>
                      </button>
                      <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                        Media Files for Position {selectedGridPosition}
                      </h3>
                    </div>
                  ) : (
                    <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                      Media Files (All Positions)
                    </h3>
                  )}
                </>
              ) : selectedGridPosition ? (
                <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                  Media Files for Position {selectedGridPosition}
                </h3>
              ) : null}
            </div>

            {isLoadingMedia ? (
              <div className="flex justify-center items-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
            ) : (selectedGridPosition ? selectedGridMedia : media).length > 0 ? (
              <>
              {(() => {
                const viewMedia = selectedGridPosition ? selectedGridMedia : media;
                const allSelected = viewMedia.length > 0 && viewMedia.every((m) => selectedMediaIds.includes(m.id));
                return (
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                    <span style={{ color: theme.colors.text.secondary }}>
                      {selectedMediaIds.length} selected
                    </span>
                    <button
                      className="rounded px-2 py-0.5"
                      style={{
                        border: `1px solid ${theme.colors.border.primary}`,
                        color: theme.colors.text.primary,
                      }}
                      onClick={() =>
                        setSelectedMediaIds(allSelected ? [] : viewMedia.map((m) => m.id))
                      }
                    >
                      {allSelected ? 'Clear selection' : 'Select all'}
                    </button>
                  </div>
                );
              })()}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(selectedGridPosition ? selectedGridMedia : media).map((mediaItem) => (
                  <div
                    key={mediaItem.id}
                    className="border rounded-lg p-4 hover:shadow-lg transition-shadow"
                    style={{ 
                      borderColor: theme.colors.border.primary,
                      backgroundColor: theme.colors.surface.secondary
                    }}
                  >
                    {/* Media Preview */}
                    <div className="relative aspect-video bg-gray-200 rounded mb-3 flex items-center justify-center overflow-hidden">
                      {mediaItem.fileType === 'image' && /\.(png|jpg|jpeg|gif|webp|tiff)$/i.test(mediaItem.filename) ? (
                        <img 
                          src={getFileUrl(mediaItem.filePath)} 
                          alt={mediaItem.filename}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-gray-600 text-xs w-full h-full justify-center">
                          <span className="text-4xl">{mediaItem.fileType === 'video' ? '🎥' : '📄'}</span>
                          <span className="mt-2">Preview not available</span>
                        </div>
                      )}
                      <button
                        type="button"
                        aria-label={
                          selectedMediaIds.includes(mediaItem.id)
                            ? `Deselect ${mediaItem.filename}`
                            : `Select ${mediaItem.filename} for batch tagging`
                        }
                        aria-pressed={selectedMediaIds.includes(mediaItem.id)}
                        className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded border text-xs"
                        style={{
                          borderColor: selectedMediaIds.includes(mediaItem.id)
                            ? BIOLUMINESCENCE_COLORS.green
                            : '#94a3b8',
                          backgroundColor: selectedMediaIds.includes(mediaItem.id)
                            ? BIOLUMINESCENCE_COLORS.green
                            : 'rgba(15, 23, 42, 0.55)',
                          color: selectedMediaIds.includes(mediaItem.id) ? '#0f172a' : '#e2e8f0',
                        }}
                        onClick={() =>
                          setSelectedMediaIds((prev) =>
                            prev.includes(mediaItem.id)
                              ? prev.filter((id) => id !== mediaItem.id)
                              : [...prev, mediaItem.id],
                          )
                        }
                      >
                        {selectedMediaIds.includes(mediaItem.id) ? '✓' : ''}
                      </button>
                    </div>
                    {/* Media Info */}
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm" style={{ color: theme.colors.text.primary }}>
                        {mediaItem.filename}
                      </h4>
                      <div className="text-xs space-y-1" style={{ color: theme.colors.text.secondary }}>
                        <div>Type: {mediaItem.fileType.toUpperCase()}</div>
                        <div>Size: {formatFileSize(mediaItem.fileSize)}</div>
                        <div>Grid: {mediaItem.gridPosition}</div>
                        <div>Depth Level: {mediaItem.depthLevel}</div>
                        <div>Captured: {formatTimestamp(mediaItem.timestamp)}</div>
                      </div>
                      {/* Organisms Display */}
                      {(() => {
                        let organisms: string[] = [];
                        try {
                          if (mediaItem.organisms) {
                            if (typeof mediaItem.organisms === 'string') {
                              organisms = JSON.parse(mediaItem.organisms);
                            } else if (Array.isArray(mediaItem.organisms)) {
                              organisms = mediaItem.organisms;
                            }
                          }
                        } catch (error) {
                          console.warn('Failed to parse organisms data:', mediaItem.organisms, error);
                          organisms = [];
                        }
                        return organisms && organisms.length > 0 && (
                          <div className="pt-2 mt-2 border-t border-gray-200">
                            <h5 className="text-xs font-bold mb-1" style={{ color: theme.colors.text.primary }}>
                              Tagged Organisms:
                            </h5>
                            <div className="flex flex-wrap gap-1">
                              {organisms.map((org, index) => (
                                <span
                                  key={`${org}-${index}`}
                                  className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800"
                                >
                                  {org}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                      <div className="flex space-x-2 mt-3">
                        <button 
                          onClick={() => setFullScreenMedia(mediaItem)}
                          className="px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 transition-colors"
                        >
                          👁️ View
                        </button>
                        <button 
                          onClick={() => exportMedia(mediaItem)}
                          className="px-3 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600 transition-colors"
                        >
                          📥 Export
                        </button>
                        <button
                          onClick={() => setExpandedCards(prev => ({ ...prev, [mediaItem.id]: !prev[mediaItem.id] }))}
                          className="px-3 py-1 bg-indigo-500 text-white text-xs rounded hover:bg-indigo-600 transition-colors"
                        >
                          ℹ️ Details
                        </button>
                      </div>
                      {expandedCards[mediaItem.id] && (
                        <div className="mt-3 p-3 border rounded" style={{ borderColor: theme.colors.border.primary }}>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <OrganismAnnotationsPanel mediaId={mediaItem.id} />
                            <MicroscopeSettingsPanel
                              value={undefined}
                              onChange={() => {}}
                              mediaId={mediaItem.id}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {selectedMediaIds.length > 0 && (
                <div className="mt-3">
                  <BatchOrganismTagBar
                    mediaIds={selectedMediaIds}
                    onClearSelection={() => setSelectedMediaIds([])}
                  />
                </div>
              )}
              </>
            ) : (
              <div className="text-center py-8" style={{ color: theme.colors.text.secondary }}>
                {selectedGridPosition ? (
                  <>No media files found for position {selectedGridPosition}</>
                ) : (
                  <>No media files found for this slide</>
                )}
              </div>
            )}
          </>
        )}

        {/* Full Screen Media Viewer */}
        {fullScreenMedia && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50"
            onClick={() => setFullScreenMedia(null)}
          >
            <div className="relative max-w-4xl max-h-4xl w-full h-full p-4">
              <button
                onClick={() => setFullScreenMedia(null)}
                className="absolute top-4 right-4 text-white text-3xl z-10"
              >
                ✕
              </button>
              {fullScreenMedia.fileType === 'image' ? (
                <img 
                  src={getFileUrl(fullScreenMedia.filePath)} 
                  alt={fullScreenMedia.filename}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-white">
                  <span className="text-6xl">🎥</span>
                  <span className="mt-4 text-lg">Video playback is not yet implemented.</span>
                  <span className="text-sm mt-2">{fullScreenMedia.filename}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EnhancedGridModal;
