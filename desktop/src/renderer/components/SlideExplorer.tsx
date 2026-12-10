import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { getAllGridPositions } from '../utils/gridUtils';
import { getOrganismColor, summarizeOrganismDetail } from '../utils/bioColors';
import OrganismAnnotationsPanel from './OrganismAnnotationsPanel';
import MicroscopeSettingsPanel from './MicroscopeSettingsPanel';

interface MediaItem {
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
  organisms?: string[] | string;
  organismDetails?: Record<string, unknown> | string;
  metadata?: Record<string, unknown> | string;
}

interface GridMediaStats {
  [gridPosition: string]: {
    totalFiles: number;
    imageCount: number;
    videoCount: number;
  };
}

interface SlideExplorerProps {
  isOpen: boolean;
  onClose: () => void;
  sampleId: string;
  slideId: string;
}

const SlideExplorer: React.FC<SlideExplorerProps> = ({ isOpen, onClose, sampleId, slideId }) => {
  const { theme } = useTheme();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [slide, setSlide] = useState<any>(null);
  const [stats, setStats] = useState<GridMediaStats>({});
  const [selectedPositions, setSelectedPositions] = useState<string[]>([]);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [leftWidth, setLeftWidth] = useState<number>(352); // ~22rem initial
  const [dragging, setDragging] = useState<boolean>(false);
  const [isDraggingPositions, setIsDraggingPositions] = useState<boolean>(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  // Sequence of previewable images (respects position filter)
  const imageSequence = useMemo(() => {
    const base = selectedPositions.length > 0 
      ? media.filter(m => selectedPositions.includes(m.gridPosition)) 
      : media;
    return base.filter(m => m.fileType === 'image' && /\.(png|jpg|jpeg|gif|webp|tiff)$/i.test(m.filename));
  }, [media, selectedPositions]);

  const movePreview = (direction: 'prev' | 'next') => {
    if (!previewId) return;
    const idx = imageSequence.findIndex(m => m.id === previewId);
    if (idx === -1) return;
    const nextIdx = direction === 'next' ? (idx + 1) % imageSequence.length : (idx - 1 + imageSequence.length) % imageSequence.length;
    setPreviewId(imageSequence[nextIdx]?.id || null);
  };

  // Keyboard shortcuts while fullscreen preview is open
  useEffect(() => {
    if (!previewId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPreviewId(null); }
      if (e.key === 'ArrowRight') { e.preventDefault(); movePreview('next'); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); movePreview('prev'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewId, imageSequence]);

  // Stop position dragging on mouseup anywhere
  useEffect(() => {
    const handleMouseUp = () => {
      setIsDraggingPositions(false);
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!isOpen) return;
      try {
        setLoading(true);
        // Fetch slide data to get the name
        const slideData = await window.electronAPI.getSlide(slideId);
        setSlide(slideData);
        
        const items = await window.electronAPI.getMediaForSlide(sampleId, slideId);
        setMedia(items || []);
        const s: GridMediaStats = {};
        for (const m of items || []) {
          if (!s[m.gridPosition]) {
            s[m.gridPosition] = { totalFiles: 0, imageCount: 0, videoCount: 0 };
          }
          s[m.gridPosition].totalFiles++;
          if (m.fileType === 'image') s[m.gridPosition].imageCount++;
          else s[m.gridPosition].videoCount++;
        }
        setStats(s);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isOpen, sampleId, slideId]);

  const filtered = selectedPositions.length > 0 
    ? media.filter(m => selectedPositions.includes(m.gridPosition)) 
    : media;

  const selectPosition = (pos: string) => {
    // Single click selects only this position
    setSelectedPositions([pos]);
  };

  const addToSelection = (pos: string) => {
    // Drag adds to selection if not already selected
    setSelectedPositions(prev => 
      prev.includes(pos) ? prev : [...prev, pos]
    );
  };

  const showAllFrames = () => {
    setSelectedPositions([]);
  };

  const getFileUrl = (filePath: string) => {
    const normalized = String(filePath || '').replace(/\\/g, '/');
    // The storage root is configurable (often outside userData/media), so send
    // the absolute path to the protocol handler and let it validate roots.
    if (normalized.startsWith('/')) {
      return `media://file?path=${encodeURIComponent(normalized)}`;
    }
    const marker = '/media/';
    const idx = normalized.indexOf(marker);
    const rel = idx >= 0 ? normalized.substring(idx + marker.length) : normalized;
    return `media://file?path=${encodeURIComponent(rel)}`;
  };

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const formatTimestamp = (timestamp: string): string => new Date(timestamp).toLocaleString();

  const parseMediaMetadata = (value: unknown): Record<string, unknown> | null => {
    if (!value) return null;
    if (typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
    return null;
  };

  const getOrganisms = (item: MediaItem): string[] => {
    if (Array.isArray(item.organisms)) return item.organisms;
    if (typeof item.organisms === 'string') {
      try {
        const parsed = JSON.parse(item.organisms);
        return Array.isArray(parsed) ? parsed.filter((o): o is string => typeof o === 'string') : [];
      } catch {
        return [];
      }
    }

    const metadata = parseMediaMetadata(item.metadata);
    const metadataOrganisms = metadata?.organisms;
    if (Array.isArray(metadataOrganisms)) {
      return metadataOrganisms.filter((o): o is string => typeof o === 'string');
    }
    return [];
  };

  const getOrganismDetailMap = (item: MediaItem): Record<string, unknown> => {
    const directDetails = parseMediaMetadata(item.organismDetails);
    if (directDetails) return directDetails;
    const metadata = parseMediaMetadata(item.metadata);
    const metadataDetails = parseMediaMetadata(metadata?.organismDetails);
    return metadataDetails || {};
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="w-full max-w-7xl h-[90vh] bg-white rounded-lg shadow-lg overflow-hidden flex flex-col" style={{ backgroundColor: theme.colors.surface.primary }}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: theme.colors.border.primary }}>
          <div>
            <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>
              Slide Explorer — {slide?.name || `Slide ${slide?.slide_number || ''}`}
            </h2>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
              {Object.keys(stats).length} positions • {media.filter(m => m.fileType === 'image').length} images • {media.filter(m => m.fileType === 'video').length} videos
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-3 py-1 rounded bg-gray-200 text-gray-700 hover:bg-gray-300">Close</button>
          </div>
        </div>

        {/* Body: 2-column layout with stacked positions + details on left */}
        <div className="flex flex-1 overflow-hidden relative">
          {/* Left Column: Positions (top) + Details (bottom) */}
          <aside className="border-r flex flex-col overflow-hidden" style={{ borderColor: theme.colors.border.primary, width: leftWidth }}>
            {/* Positions */}
            <div className="p-3 border-b" style={{ borderColor: theme.colors.border.primary }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: theme.colors.text.secondary }}>
                  Positions {selectedPositions.length > 0 && `(${selectedPositions.length} selected)`}
                </span>
                <div className="flex gap-2">
                  <button 
                    className="text-xs px-2 py-0.5 rounded transition-colors"
                    style={{ 
                      backgroundColor: selectedPositions.length === 0 ? theme.colors.primary : theme.colors.surface.secondary,
                      color: selectedPositions.length === 0 ? '#fff' : theme.colors.text.primary
                    }}
                    onClick={showAllFrames}
                  >
                    All Frames
                  </button>
                  {selectedPositions.length > 0 && (
                    <button className="text-xs text-blue-600" onClick={showAllFrames}>Clear</button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {getAllGridPositions().map((pos, i) => {
                  const s = stats[pos];
                  const has = s && s.totalFiles > 0;
                  const sel = selectedPositions.includes(pos);
                  return (
                    <button
                      key={`${pos}-${i}`}
                      className={`aspect-square border rounded text-[11px] flex items-center justify-center transition hover:ring-1 hover:ring-[var(--color-primary)]`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setIsDraggingPositions(true);
                        selectPosition(pos);
                      }}
                      onMouseEnter={() => {
                        if (isDraggingPositions) {
                          addToSelection(pos);
                        }
                      }}
                      onMouseUp={() => {
                        setIsDraggingPositions(false);
                      }}
                      title={`${pos}${has ? ` • ${s.totalFiles}` : ''}`}
                      style={{
                        borderColor: sel ? theme.colors.primary : has ? theme.colors.border.secondary : theme.colors.border.primary,
                        backgroundColor: sel ? theme.colors.surface.secondary : has ? theme.colors.surface.primary : 'transparent',
                        color: sel ? theme.colors.text.primary : theme.colors.text.secondary,
                      }}
                    >
                      <div className={`font-semibold`}>{pos}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Details */}
            <div className="p-3 overflow-y-auto flex-1">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>Details</h3>
                {selectedMediaId && (
                  <button className="text-xs text-gray-600" onClick={() => setSelectedMediaId(null)}>Clear</button>
                )}
              </div>
              {selectedMediaId ? (
                <div className="grid grid-cols-1 gap-3">
                  <div className="border rounded-xl p-3 transition-all" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
                    <OrganismAnnotationsPanel mediaId={selectedMediaId} compact={leftWidth < 360} />
                  </div>
                  <div className="border rounded-xl p-3 transition-all" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
                    <MicroscopeSettingsPanel value={undefined} onChange={() => {}} mediaId={selectedMediaId} slideId={slideId} compact={leftWidth < 360} />
                  </div>
                </div>
              ) : (
                <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Select a media card to view and edit annotations & settings.</p>
              )}
            </div>
          </aside>

          {/* Resizer */}
          <div
            className="absolute top-0 bottom-0"
            style={{ left: leftWidth - 3, width: 6, cursor: 'col-resize' }}
            onMouseDown={(e) => {
              e.preventDefault();
              setDragging(true);
              const startX = e.clientX;
              const startWidth = leftWidth;
              const onMove = (ev: MouseEvent) => {
                const dx = ev.clientX - startX;
                const next = Math.min(600, Math.max(240, startWidth + dx)); // clamp between ~15rem and ~37rem
                setLeftWidth(next);
              };
              const onUp = () => {
                setDragging(false);
                window.removeEventListener('mousemove', onMove as any);
                window.removeEventListener('mouseup', onUp as any);
              };
              window.addEventListener('mousemove', onMove as any);
              window.addEventListener('mouseup', onUp as any);
            }}
          >
            <div className="h-full" style={{ borderLeft: `2px solid ${dragging ? '#60a5fa' : theme.colors.border.primary}` }} />
          </div>

          {/* Right Column: Gallery */}
          <main className="flex-1 p-3 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="h-full flex items-center justify-center" style={{ color: theme.colors.text.secondary }}>No media</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((m) => (
                  <div 
                    key={m.id}
                    className="border rounded-xl p-3 transition-all hover:ring-1 hover:ring-[var(--color-primary)] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:shadow-lg focus-visible:outline-none"
                    style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedMediaId(m.id);
                      }
                    }}
                  >
                    <div 
                      className="aspect-video bg-gray-200 rounded mb-2 overflow-hidden flex items-center justify-center cursor-zoom-in"
                      onClick={() => {
                        if (m.fileType === 'image' && /\.(png|jpg|jpeg|gif|webp|tiff)$/i.test(m.filename)) {
                          setPreviewId(m.id);
                        }
                      }}
                    >
                      {/* Only preview common image formats; fallback for non-previewable files */}
                      {m.fileType === 'image' && /\.(png|jpg|jpeg|gif|webp|tiff)$/i.test(m.filename) ? (
                        <img src={getFileUrl(m.filePath)} alt={m.filename} className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-gray-600 text-xs flex flex-col items-center justify-center w-full h-full">
                          <span className="text-base">{m.fileType === 'video' ? '🎥 Video' : '📄'}</span>
                          <span className="mt-1">Preview not available</span>
                        </div>
                      )}
                    </div>
                    <div className="text-xs" style={{ color: theme.colors.text.secondary }}>
                      <div className="font-medium media-title" style={{ color: theme.colors.text.primary }}>{m.filename}</div>
                      <div>Grid {m.gridPosition} • Depth {m.depthLevel} • {formatFileSize(m.fileSize)}</div>
                      <div>{formatTimestamp(m.timestamp)}</div>
                    </div>
                    {/* Organisms badges */}
                    {(() => {
                      const orgs = getOrganisms(m);
                      const details = getOrganismDetailMap(m);

                      if (orgs.length === 0) return null;

                      return (
                        <div className="mt-2 grid grid-cols-1 gap-1.5">
                          {orgs.map((o, idx) => {
                            const color = getOrganismColor(o);
                            const summary = summarizeOrganismDetail(details[o]);
                            return (
                              <div
                                key={`${o}-${idx}`}
                                className="rounded-md px-2 py-1"
                                style={{
                                  backgroundColor: color.bg,
                                  color: color.text,
                                  boxShadow: `0 0 6px ${color.glow}`,
                                  border: `1px solid ${color.glow}`,
                                }}
                              >
                                <div className="text-[11px] font-semibold">{o}</div>
                                {summary && <div className="text-[10px] opacity-85 leading-snug">{summary}</div>}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    <div className="mt-2 flex gap-2">
                      <button 
                        className="px-2.5 py-1.5 text-xs rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                        onClick={() => setSelectedMediaId(m.id)}
                      >
                        Details
                      </button>
                      <button 
                        className="px-2.5 py-1.5 text-xs rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                        onClick={() => console.log('Export', m.filename)}
                      >
                        Export
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
      {/* Full-screen Preview Overlay */}
      <SlideExplorerPreview 
        sequence={imageSequence}
        previewId={previewId}
        onClose={() => setPreviewId(null)}
        getFileUrl={getFileUrl}
        onPrev={() => movePreview('prev')}
        onNext={() => movePreview('next')}
      />
    </div>
  );
};

// Full-screen image preview overlay
// Rendered as a sibling to the explorer content using current component state
// Note: Keep inside the component export file for simplicity
const SlideExplorerPreview: React.FC<{
  sequence: MediaItem[];
  previewId: string | null;
  onClose: () => void;
  getFileUrl: (p: string) => string;
  onPrev: () => void;
  onNext: () => void;
}> = ({ sequence, previewId, onClose, getFileUrl, onPrev, onNext }) => {
  if (!previewId) return null;
  const item = sequence.find((m) => m.id === previewId);
  if (!item || item.fileType !== 'image') return null;
  const isSupported = /\.(png|jpg|jpeg|gif|webp|tiff)$/i.test(item.filename);
  if (!isSupported) return null;
  const url = getFileUrl(item.filePath);
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center" onClick={onClose}>
      <div className="relative w-[92vw] h-[92vh]" onClick={(e) => e.stopPropagation()}>
        <img src={url} alt={item.filename} className="w-full h-full object-contain rounded-xl" />
        <button
          className="absolute top-4 right-4 px-3 py-1.5 rounded-md border hover:ring-1 hover:ring-[var(--color-primary)] text-sm"
          onClick={onClose}
        >
          Close
        </button>
        {/* Prev/Next controls */}
        <button
          className="absolute left-4 top-1/2 -translate-y-1/2 px-3 py-2 rounded-md border hover:ring-1 hover:ring-[var(--color-primary)]"
          onClick={onPrev}
        >
          ←
        </button>
        <button
          className="absolute right-4 top-1/2 -translate-y-1/2 px-3 py-2 rounded-md border hover:ring-1 hover:ring-[var(--color-primary)]"
          onClick={onNext}
        >
          →
        </button>
      </div>
    </div>
  );
};

export default SlideExplorer;
