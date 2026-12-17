import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import EnhancedGridModal from '../components/EnhancedGridModal';
import SlideExplorer from '../components/SlideExplorer';

/**
 * Slides Management Page
 * 
 * WORKFLOW: Sample → Slides → Camera → Frame Capture
 * 
 * This page manages slides for a specific sample. Users create slides,
 * then drill into Frames to browse media and continue analysis. Capture
 * happens from the Camera page when invoked with Sample/Slide context.
 * 
 * Camera access is properly contextualized here with sample and slide context,
 * ensuring media is properly organized and associated with the correct sample/slide.
 */

interface Sample {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  location?: string;
  collection_date: string;
  sample_type: 'soil' | 'compost_pile' | 'compost_tea_extract' | 'compost_tea_brew' | 'vermicast' | 'other';
  created_at: string;
  updated_at: string;
}

interface Slide {
  id: string;
  sample_id: string;
  name: string; // Add name field for user-friendly identification
  slide_number: number;
  description?: string;
  dilution_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface SampleDilution {
  id: string;
  sampleId: string;
  label: string;
  dilutionFactorNumerator: number;
  dilutionFactorDenominator: number;
  prepDate: string;
}

interface Frame {
  id: string;
  slide_id: string;
  frame_x: number;
  frame_y: number;
  depth_level: number;
  image_number: number;
  file_path: string;
  file_type: 'image' | 'video';
  metadata?: string;
  created_at: string;
  updated_at: string;
}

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
  mediaNumber: number;
}

type SlideSettings = {
  totalMagnification?: string;
  objective?: string;
  cameraResolution?: string;
  notes?: string;
};

const Slides: React.FC = () => {
  const { sampleId } = useParams<{ sampleId: string }>();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [sample, setSample] = useState<Sample | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddSlideModal, setShowAddSlideModal] = useState(false);
  const [selectedSlide, setSelectedSlide] = useState<Slide | null>(null);
  const [showFrameGrid, setShowFrameGrid] = useState(false);
  const [dilutions, setDilutions] = useState<SampleDilution[]>([]);
  const [newSlide, setNewSlide] = useState({ name: '', description: '', dilutionId: '' });
  const [newSlideSettings, setNewSlideSettings] = useState({
    totalMagnification: '40x',
    objective: '40x',
    cameraResolution: '3328x2548',
    notes: ''
  });
  const [settingsMap, setSettingsMap] = useState<Record<string, SlideSettings>>({});
  const [statusMap, setStatusMap] = useState<Record<string, 'completed' | 'in_progress' | undefined>>({});
  const [settingsEditSlide, setSettingsEditSlide] = useState<Slide | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<SlideSettings>({ totalMagnification: '40x', objective: '40x', cameraResolution: '3328x2548', notes: '' });

  const parseTotalMag = (value?: string): number | undefined => {
    if (!value) return undefined;
    const parsed = parseInt(String(value).replace(/[^0-9]/g, ''), 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  };

  const normalizeDefaults = (defaults: any): SlideSettings | null => {
    if (!defaults) return null;
    return {
      totalMagnification: typeof defaults.total_mag === 'number' ? String(defaults.total_mag) : undefined,
      objective: defaults.objective ? String(defaults.objective).replace(/x/i, '×') : undefined,
      cameraResolution: defaults.camera_resolution ? String(defaults.camera_resolution) : undefined,
      notes: defaults.notes ? String(defaults.notes) : undefined,
    };
  };

  const saveSlideDefaults = async (slideId: string, settings: SlideSettings) => {
    await window.electronAPI.upsertSlideDefaults(slideId, {
      objective: settings.objective,
      total_mag: parseTotalMag(settings.totalMagnification),
      camera_resolution: settings.cameraResolution,
      notes: settings.notes,
    });
  };

  // Minimal inline icons
  const IconFrames: React.FC = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="13" height="10" rx="2" />
      <path d="M7 15l3-4 2 3 2-2 3 3" />
      <rect x="17" y="7" width="4" height="4" rx="1" />
    </svg>
  );
  const IconTrash: React.FC = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(239,68,68,0.9)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a2 2 0 012-2h2a2 2 0 012 2v2" />
    </svg>
  );
  const IconGear: React.FC = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a7.8 7.8 0 000-6l-2.1-.5a6.2 6.2 0 00-1.2-2l1-1.9a7.8 7.8 0 00-6 0l-1 1.9a6.2 6.2 0 00-2 1.2l-1.9-1a7.8 7.8 0 000 6l1.9 1a6.2 6.2 0 002 1.2l1 1.9a7.8 7.8 0 006 0l-1-1.9a6.2 6.2 0 001.2-2l2.1-.5z" />
    </svg>
  );

  // Load sample and slides on component mount
  useEffect(() => {
    if (sampleId) {
      loadSampleAndSlides();
    }
    // Listen for slide updates (created) for this sample
    const unsubscribe = window.electronAPI.onSlideUpdate((payload: any) => {
      if (payload?.action === 'created' && payload.slide?.sample_id === sampleId) {
        setSlides(prev => (prev.some(s => s.id === payload.slide.id) ? prev : [payload.slide, ...prev]));
      }
    });
    return () => {
      // Renderer lifecycle cleans up listeners automatically
    };
  }, [sampleId]);

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const slideId = queryParams.get('slideId');
    if (slideId && slides.length > 0) {
      const slide = slides.find(s => s.id === slideId);
      if (slide) {
        setSelectedSlide(slide);
        setShowFrameGrid(true);
      }
    }
  }, [location.search, slides]);

  const loadSampleAndSlides = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load sample details
      const sampleData = await window.electronAPI.getSample(sampleId!);
      setSample(sampleData);

      // Load lab-set dilutions for slide selection
      let dilutionData: SampleDilution[] = [];
      try {
        dilutionData = (await window.electronAPI.getSampleDilutions(sampleId!)) as SampleDilution[];
      } catch (dilutionErr) {
        console.warn('Failed to load sample dilutions:', dilutionErr);
      }
      setDilutions(dilutionData);
      
      // Load slides for this sample
      const slidesData = await window.electronAPI.getSlides(sampleId!);
      setSlides(slidesData);

      // Load stored settings for each slide
      const map: Record<string, SlideSettings> = {};
      const status: Record<string, 'completed' | 'in_progress' | undefined> = {};
      for (const s of slidesData) {
        try {
          const defaults = await window.electronAPI.getSlideDefaults(s.id);
          const normalized = normalizeDefaults(defaults);
          if (normalized) map[s.id] = normalized;
        } catch (defaultsErr) {
          console.warn('Failed to load slide defaults:', defaultsErr);
        }
        try {
          const st = window.localStorage.getItem(`dsai.slide.status.${s.id}`) as 'completed' | 'in_progress' | null;
          status[s.id] = st ?? undefined;
        } catch (_) {}
      }
      setSettingsMap(map);
      setStatusMap(status);

      console.log('Loaded sample:', sampleData);
      console.log('Loaded slides:', slidesData);
    } catch (err) {
      setError('Failed to load sample and slides');
      console.error('Error loading sample and slides:', err);
    } finally {
      setLoading(false);
    }
  };

  const createSlide = async () => {
    try {
      setError(null);
      
      // Auto-increment slide number
      const nextSlideNumber = slides.length > 0 ? Math.max(...slides.map(s => s.slide_number)) + 1 : 1;
      
      const slideData = {
        sample_id: sampleId!,
        name: newSlide.name || `Slide ${nextSlideNumber}`, // Fallback name
        slide_number: nextSlideNumber,
        description: newSlide.description || undefined,
        dilution_id: newSlide.dilutionId || null,
      };
      
      console.log('Creating slide with data:', slideData);
      
      const createdSlide = await window.electronAPI.createSlide(slideData);
      
      try {
        await saveSlideDefaults(createdSlide.id, newSlideSettings);
      } catch (defaultsErr) {
        console.warn('Failed to persist slide defaults:', defaultsErr);
      }
      setSettingsMap(prev => ({ ...prev, [createdSlide.id]: { ...newSlideSettings } }));

      // Add to slides list (dedupe against IPC broadcast)
      setSlides(prev => (prev.some(s => s.id === createdSlide.id) ? prev : [createdSlide, ...prev]));
      
      // Reset form and close modal
      setNewSlide({
        name: '',
        description: '',
        dilutionId: ''
      });
      setNewSlideSettings({ totalMagnification: '40x', objective: '40x', cameraResolution: '3328x2548', notes: '' });
      setShowAddSlideModal(false);
      
      console.log('Slide created:', createdSlide);
    } catch (err) {
      console.error('Error creating slide:', err);
      setError(`Failed to create slide: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const handleSlideAction = async (slide: Slide, action: string) => {
    switch (action) {
      case 'frames':
        try {
          // Fetch media for the selected slide right before showing the grid
          const mediaData = await window.electronAPI.getMediaForSlide(sampleId!, slide.id);
          setMedia(mediaData);
          setSelectedSlide(slide);
          setShowFrameGrid(true);
        } catch (err) {
          console.error('Error loading media for slide:', err);
          setError('Failed to load media for the selected slide.');
        }
        break;
      case 'camera':
        navigate(`/camera?sampleId=${sampleId}&slideId=${slide.id}`);
        break;
      case 'delete':
        // TODO: Implement slide deletion
        console.log('Delete slide:', slide.id);
        break;
      default:
        console.log('Unknown action:', action);
    }
  };

  const getSampleTypeDisplayName = (type: string): string => {
    const typeMap: Record<string, string> = {
      'soil': 'Soil Sample',
      'compost_pile': 'Compost Pile',
      'compost_tea_extract': 'Compost Tea Extract',
      'compost_tea_brew': 'Compost Tea Brew',
      'vermicast': 'Vermicast',
      'other': 'Other'
    };
    return typeMap[type] || type;
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-2 text-gray-600">Loading slides...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-600 mb-4">{error}</p>
        <button
          onClick={loadSampleAndSlides}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!sample) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-600">Sample not found</p>
        <button
          onClick={() => navigate('/samples')}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Back to Samples
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <button
            onClick={() => navigate('/samples')}
            className="mb-2 text-sm hover:underline"
            style={{ color: theme.colors.text.secondary }}
          >
            ← Back to Samples
          </button>
          <h1 className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
            Slides for {sample.name}
          </h1>
          <div className="flex items-center space-x-4 mt-2 text-sm" style={{ color: theme.colors.text.secondary }}>
            <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
              {getSampleTypeDisplayName(sample.sample_type)}
            </span>
            {sample.location && <span>📍 {sample.location}</span>}
            <span>📅 {new Date(sample.collection_date).toLocaleDateString()}</span>
          </div>
          <div className="mt-3 p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
              <strong>Workflow:</strong> Create slides, then open Frames to review media and continue analysis. Capture occurs in Camera with the current Sample/Slide context.
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowAddSlideModal(true)}
          className="px-4 py-2 rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] transition-all flex items-center space-x-2"
          style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
        >
          <span>➕</span>
          <span>Add Slide</span>
        </button>
      </div>

      {/* Sample Description */}
      {sample.description && (
        <div 
          className="p-4 rounded-lg"
          style={{ backgroundColor: theme.colors.surface.secondary }}
        >
          <p style={{ color: theme.colors.text.secondary }}>{sample.description}</p>
        </div>
      )}

      {/* Slides List */}
      <div 
        className="rounded-2xl border p-4 overflow-hidden"
        style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}
      >
        {slides.length === 0 ? (
          <div className="p-8 text-center">
            <span className="text-4xl mb-4 block">🧬</span>
            <p className="mb-2" style={{ color: theme.colors.text.secondary }}>No slides yet for this sample</p>
            <button
              onClick={() => setShowAddSlideModal(true)}
              className="hover:underline"
              style={{ color: theme.colors.text.secondary }}
            >
              Add your first slide
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {slides.map((slide, index) => (
              <div 
                key={slide.id}
                className="p-5 transition-all cursor-pointer group rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:shadow-lg focus-visible:outline-none"
                style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSlideAction(slide, 'frames');
                  }
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-1" style={{ color: theme.colors.text.primary }}>
                      {slide.name || `Slide ${slide.slide_number}`}
                    </h3>
                    {slide.description && (
                      <p className="mb-2" style={{ color: theme.colors.text.secondary }}>{slide.description}</p>
                    )}
                    <div className="flex items-center space-x-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                      <span>📅 {new Date(slide.created_at).toLocaleDateString()}</span>
                      <span>🆔 {slide.id ? slide.id.slice(0, 8) : 'N/A'}...</span>
                      {slide.dilution_id && (
                        <span className="px-2 py-1 rounded-full text-xs"
                              style={{ backgroundColor: 'rgba(93, 242, 255, 0.15)', color: '#5df2ff' }}
                        >
                          🧪 {dilutions.find((d) => d.id === slide.dilution_id)?.label || 'Dilution'}
                        </span>
                      )}
                      {/* Slide settings badges */}
                      {settingsMap[slide.id]?.totalMagnification && (
                        <span className="px-2 py-1 rounded-full border text-xs"
                              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                        >
                          Mag {settingsMap[slide.id]?.totalMagnification}
                        </span>
                      )}
                      {settingsMap[slide.id]?.objective && (
                        <span className="px-2 py-1 rounded-full border text-xs"
                              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                        >
                          Obj {settingsMap[slide.id]?.objective}
                        </span>
                      )}
                      {settingsMap[slide.id]?.cameraResolution && (
                        <span className="px-2 py-1 rounded-full border text-xs"
                              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                        >
                          Res {settingsMap[slide.id]?.cameraResolution}
                        </span>
                      )}
                      {/* Slide status badge */}
                      {statusMap[slide.id] && (
                        <span
                          className="px-2 py-1 rounded-full border text-xs"
                          style={{
                            borderColor: statusMap[slide.id] === 'completed' ? '#10B981' : '#F59E0B',
                            color: statusMap[slide.id] === 'completed' ? '#065F46' : '#92400E',
                            backgroundColor: statusMap[slide.id] === 'completed' ? '#ECFDF5' : '#FEF3C7'
                          }}
                          title={statusMap[slide.id] === 'completed' ? 'Completed' : 'In Progress'}
                        >
                          {statusMap[slide.id] === 'completed' ? 'Completed' : 'In Progress'}
                        </span>
                      )}
                    </div>
                  </div>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleSlideAction(slide, 'frames')}
                      className="px-2.5 py-1.5 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] flex items-center gap-1"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      title="Open Frames"
                    >
                      <IconFrames />
                      <span>Frames</span>
                    </button>
                        <button
                          onClick={() => {
                            setSettingsEditSlide(slide);
                            const existing = settingsMap[slide.id] || { totalMagnification: '40x', objective: '40x', cameraResolution: '3328x2548', notes: '' };
                            setSettingsDraft(existing);
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] flex items-center gap-1"
                          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                          title="Edit settings"
                        >
                          <IconGear />
                          <span>Edit Settings</span>
                        </button>
                    <button
                      onClick={() => handleSlideAction(slide, 'delete')}
                      className="px-2.5 py-1.5 text-xs rounded-md border border-red-500/40 text-red-300 hover:ring-1 hover:ring-red-400/60 transition-all flex items-center gap-1"
                      title="Delete slide"
                      style={{ backgroundColor: 'transparent' }}
                    >
                      <IconTrash />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Slide Modal */}
      {showAddSlideModal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            // Close modal only when clicking the backdrop, not the modal content
            if (e.target === e.currentTarget) {
              setShowAddSlideModal(false);
            }
          }}
        >
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
              Add New Slide
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Slide Name *
                </label>
                <input
                  type="text"
                  value={newSlide.name}
                  onChange={(e) => setNewSlide(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  style={{ 
                    backgroundColor: theme.colors.surface.secondary,
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary
                  }}
                  placeholder="e.g., Dilution 1:100"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Description (Optional)
                </label>
                <textarea
                  value={newSlide.description}
                  onChange={(e) => setNewSlide(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  style={{ 
                    backgroundColor: theme.colors.surface.secondary,
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary
                  }}
                  placeholder="Enter any notes about this slide"
                  rows={3}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Dilution (lab prep)
                </label>
                <select
                  value={newSlide.dilutionId}
                  onChange={(e) => setNewSlide(prev => ({ ...prev, dilutionId: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                >
                  <option value="">No dilution</option>
                  {dilutions.map((dilution) => (
                    <option key={dilution.id} value={dilution.id}>
                      {dilution.label} ({dilution.dilutionFactorNumerator}:{dilution.dilutionFactorDenominator})
                    </option>
                  ))}
                </select>
              </div>

              {/* Microscope / Acquisition Settings */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Total Magnification
                  </label>
                  <select
                    value={newSlideSettings.totalMagnification}
                    onChange={(e) => setNewSlideSettings(prev => ({ ...prev, totalMagnification: e.target.value }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  >
                    <option>10x</option>
                    <option>20x</option>
                    <option>40x</option>
                    <option>60x</option>
                    <option>100x</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Objective
                  </label>
                  <select
                    value={newSlideSettings.objective}
                    onChange={(e) => setNewSlideSettings(prev => ({ ...prev, objective: e.target.value }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  >
                    <option>4x</option>
                    <option>10x</option>
                    <option>20x</option>
                    <option>40x</option>
                    <option>60x</option>
                    <option>100x</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Camera Resolution
                  </label>
                  <input
                    type="text"
                    value={newSlideSettings.cameraResolution}
                    onChange={(e) => setNewSlideSettings(prev => ({ ...prev, cameraResolution: e.target.value }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                    placeholder="e.g., 3328x2548"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Acquisition Notes
                  </label>
                  <input
                    type="text"
                    value={newSlideSettings.notes}
                    onChange={(e) => setNewSlideSettings(prev => ({ ...prev, notes: e.target.value }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                    placeholder="Optional notes"
                  />
                </div>
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowAddSlideModal(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  createSlide();
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                type="button"
              >
                Create Slide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Settings Modal */}
      {settingsEditSlide && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
              Edit Settings — Slide {settingsEditSlide.slide_number}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Total Magnification</label>
                <select
                  value={settingsDraft.totalMagnification}
                  onChange={(e) => setSettingsDraft(prev => ({ ...prev, totalMagnification: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                >
                  <option>10x</option><option>20x</option><option>40x</option><option>60x</option><option>100x</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Objective</label>
                <select
                  value={settingsDraft.objective}
                  onChange={(e) => setSettingsDraft(prev => ({ ...prev, objective: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                >
                  <option>4x</option><option>10x</option><option>20x</option><option>40x</option><option>60x</option><option>100x</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Camera Resolution</label>
                <input
                  type="text"
                  value={settingsDraft.cameraResolution || ''}
                  onChange={(e) => setSettingsDraft(prev => ({ ...prev, cameraResolution: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  placeholder="e.g., 3328x2548"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Notes</label>
                <input
                  type="text"
                  value={settingsDraft.notes || ''}
                  onChange={(e) => setSettingsDraft(prev => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setSettingsEditSlide(null)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await saveSlideDefaults(settingsEditSlide.id, settingsDraft);
                    setSettingsMap(prev => ({ ...prev, [settingsEditSlide.id]: { ...settingsDraft } }));
                  } catch (defaultsErr) {
                    console.warn('Failed to save slide defaults:', defaultsErr);
                  }
                  setSettingsEditSlide(null);
                }}
                className="px-4 py-2 rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] transition-all"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide Explorer Drill-Down */}
      {showFrameGrid && selectedSlide && (
        // Replace grid modal with a richer drill-down explorer
        // eslint-disable-next-line react/jsx-no-comment-textnodes
        <SlideExplorer
          isOpen={showFrameGrid}
          onClose={() => setShowFrameGrid(false)}
          slideId={selectedSlide.id}
          sampleId={sampleId!}
        />
      )}
    </div>
  );
};

export default Slides; 