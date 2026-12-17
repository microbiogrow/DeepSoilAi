import React, { useState, useEffect, useId, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import SlideExplorer from '../components/SlideExplorer';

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
  name: string;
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
  parentDilutionId?: string | null;
  prepNotes?: string | null;
  waterSource?: string | null;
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

const SampleDetail: React.FC = () => {
  const { theme } = useTheme();
  const { sampleId } = useParams<{ sampleId: string }>();
  const navigate = useNavigate();

  const [sample, setSample] = useState<Sample | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [slideFrameCounts, setSlideFrameCounts] = useState<Record<string, number>>({});
  const [slideMediaStats, setSlideMediaStats] = useState<Record<string, { images: number; videos: number }>>({});
  const [preprocessedSlides, setPreprocessedSlides] = useState<Record<string, boolean>>({});
  const [selectedSlideMedia, setSelectedSlideMedia] = useState<MediaFile[]>([]);
  const [selectedSlide, setSelectedSlide] = useState<Slide | null>(null);
  const [pendingRunSlide, setPendingRunSlide] = useState<Slide | null>(null);
  const [showRunSlidePrompt, setShowRunSlidePrompt] = useState(false);
  const [showFramesModal, setShowFramesModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddSlideModal, setShowAddSlideModal] = useState(false);
  const [showEditSlideModal, setShowEditSlideModal] = useState(false);
  const [editingSlide, setEditingSlide] = useState<Slide | null>(null);
  const [editSlideData, setEditSlideData] = useState({ name: '', description: '', dilutionId: '' });
  const [dilutions, setDilutions] = useState<SampleDilution[]>([]);
  const [showDilutionModal, setShowDilutionModal] = useState(false);
  const [creatingDilution, setCreatingDilution] = useState(false);
  const [newDilution, setNewDilution] = useState({
    label: '',
    numerator: 1,
    denominator: 10,
    waterSource: '',
    notes: '',
  });
  const [newSlide, setNewSlide] = useState({
    name: '',
    description: '',
    dilutionId: '',
  });
  const [newSlideSettings, setNewSlideSettings] = useState({
    totalMagnification: '40x',
    objective: '40x',
    cameraResolution: '3328x2548',
    notes: ''
  });
  const [hoveredAction, setHoveredAction] = useState<null | 'edit' | 'delete' | 'addSlide' | 'addDilution'>(null);
  const [hoveredSlideDelete, setHoveredSlideDelete] = useState<string | null>(null);
  const [hoveredSlideEdit, setHoveredSlideEdit] = useState<string | null>(null);
  const [slidesExpanded, setSlidesExpanded] = useState(true);

  // Hook for generating unique gradient/filter IDs with bioluminescent glow
  const useGlowDefs = (color1: string, color2: string) => {
    const id = useId();
    const gradId = `grad-${id}`;
    const filterId = `filter-${id}`;
    const Defs = useMemo(
      () => (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color1} />
            <stop offset="100%" stopColor={color2} />
          </linearGradient>
          <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      ),
      [gradId, filterId, color1, color2]
    );
    return { gradId, filterId, Defs };
  };

  // Icon components with bioluminescent gradients
  const IconCamera: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#5df2ff', '#a78bfa');
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={hover ? `url(#${gradId})` : theme.colors.text.primary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={hover ? `url(#${filterId})` : undefined}>
        {hover && Defs}
        <rect x="2.5" y="6" width="19" height="14" rx="3" />
        <path d="M8 6l2-2h4l2 2" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  };

  const IconEdit: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ffd166', '#ff8ae2');
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={hover ? `url(#${gradId})` : theme.colors.text.primary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={hover ? `url(#${filterId})` : undefined}>
        {hover && Defs}
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    );
  };

  const IconTrash: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ff6b6b', '#ff8ae2');
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={hover ? `url(#${gradId})` : '#ff6b6b'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={hover ? `url(#${filterId})` : undefined}>
        {hover && Defs}
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <line x1="10" y1="11" x2="10" y2="17" />
        <line x1="14" y1="11" x2="14" y2="17" />
      </svg>
    );
  };

  const IconPlus: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#7cff85', '#5df2ff');
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={hover ? `url(#${gradId})` : theme.colors.text.primary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={hover ? `url(#${filterId})` : undefined}>
        {hover && Defs}
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    );
  };

  const IconX: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ff6b6b', '#ff8ae2');
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={hover ? `url(#${gradId})` : theme.colors.text.secondary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" filter={hover ? `url(#${filterId})` : undefined}>
        {hover && Defs}
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  };

  useEffect(() => {
    if (sampleId) {
      loadSampleData(sampleId);
    }
  }, [sampleId]);

  const isSlidePreprocessed = (slideId: string): boolean => {
    try {
      return window.localStorage.getItem(`dsai.slide.status.${slideId}`) === 'preprocessed';
    } catch (_) {
      return false;
    }
  };

  const setSlidePreprocessed = (slideId: string, isPreprocessed: boolean) => {
    try {
      const key = `dsai.slide.status.${slideId}`;
      if (isPreprocessed) {
        window.localStorage.setItem(key, 'preprocessed');
      } else {
        window.localStorage.removeItem(key);
      }
    } catch (_) {}

    setPreprocessedSlides(prev => ({
      ...prev,
      [slideId]: isPreprocessed,
    }));
  };

  const runSlide = (slide: Slide) => {
    setSlidePreprocessed(slide.id, false);
    navigate(`/camera?sampleId=${sampleId}&slideId=${slide.id}`);
  };

  const saveSlideForLater = (slide: Slide) => {
    setSlidePreprocessed(slide.id, true);
    setShowRunSlidePrompt(false);
    setPendingRunSlide(null);
  };

  const loadSampleData = async (id: string) => {
    try {
      setLoading(true);
      setError(null);

      const sampleData = await window.electronAPI.getSample(id);
      const slidesData = await window.electronAPI.getSlides(id);

      let dilutionData: SampleDilution[] = [];
      try {
        dilutionData = (await window.electronAPI.getSampleDilutions(id)) as SampleDilution[];
      } catch (dilutionErr) {
        console.warn('Failed to load sample dilutions:', dilutionErr);
      }

      setSample(sampleData);
      setSlides(slidesData);
      setDilutions(dilutionData);
      const preprocessed: Record<string, boolean> = {};
      for (const slide of slidesData) {
        preprocessed[slide.id] = isSlidePreprocessed(slide.id);
      }
      setPreprocessedSlides(preprocessed);

      // Load frame counts and media stats for each slide
      const counts: Record<string, number> = {};
      const mediaStats: Record<string, { images: number; videos: number }> = {};
      for (const slide of slidesData) {
        try {
          const media = await window.electronAPI.getMediaForSlide(id, slide.id);
          counts[slide.id] = media.length;
          
          // Count images and videos
          let images = 0;
          let videos = 0;
          for (const item of media) {
            if (item.fileType === 'image') {
              images++;
            } else if (item.fileType === 'video') {
              videos++;
            }
          }
          mediaStats[slide.id] = { images, videos };
        } catch (err) {
          console.error(`Error loading media count for slide ${slide.id}:`, err);
          counts[slide.id] = 0;
          mediaStats[slide.id] = { images: 0, videos: 0 };
        }
      }
      setSlideFrameCounts(counts);
      setSlideMediaStats(mediaStats);
    } catch (err) {
      setError('Failed to load sample data');
      console.error('Error loading sample data:', err);
    } finally {
      setLoading(false);
    }
  };

  const createSlide = async () => {
    if (!sampleId) return;

    try {
      setError(null);

      const nextSlideNumber = slides.length > 0 ? Math.max(...slides.map(s => s.slide_number)) + 1 : 1;
      const slideData = {
        sample_id: sampleId,
        name: newSlide.name || `Slide ${nextSlideNumber}`,
        slide_number: nextSlideNumber,
        description: newSlide.description || undefined,
        dilution_id: newSlide.dilutionId || null,
      };

      const createdSlide = await window.electronAPI.createSlide(slideData);

      setSlides(prev => [...prev, createdSlide]);

      // Persist microscope/acquisition settings for the new slide in SQLite defaults
      try {
        await window.electronAPI.upsertSlideDefaults(createdSlide.id, {
          objective: newSlideSettings.objective,
          total_mag: parseInt(String(newSlideSettings.totalMagnification || '').replace(/[^0-9]/g, ''), 10) || undefined,
          camera_resolution: newSlideSettings.cameraResolution,
          notes: newSlideSettings.notes,
        });
      } catch (defaultsError) {
        console.warn('Failed to persist slide defaults for new slide:', defaultsError);
      }

      setNewSlide({ name: '', description: '', dilutionId: '' });
      setNewSlideSettings({ totalMagnification: '40x', objective: '40x', cameraResolution: '3328x2548', notes: '' });
      setShowAddSlideModal(false);

      console.log('Slide created:', createdSlide);
      setPendingRunSlide(createdSlide);
      setShowRunSlidePrompt(true);
    } catch (err) {
      setError('Failed to create slide');
      console.error('Error creating slide:', err);
    }
  };

  const deleteSlide = async (slideId: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent opening the slide when clicking delete
    
    if (!confirm('Are you sure you want to delete this slide? This action cannot be undone.')) {
      return;
    }

    try {
      await window.electronAPI.deleteSlide(slideId);
      setSlides(prev => prev.filter(s => s.id !== slideId));
      setSlideFrameCounts(prev => {
        const newCounts = { ...prev };
        delete newCounts[slideId];
        return newCounts;
      });
    } catch (err) {
      setError('Failed to delete slide');
      console.error('Error deleting slide:', err);
    }
  };

  const updateSlide = async () => {
    if (!editingSlide) return;

    try {
      setError(null);
      const updatedSlide = await window.electronAPI.updateSlide(editingSlide.id, {
        name: editSlideData.name,
        description: editSlideData.description,
        dilution_id: editSlideData.dilutionId || null,
      });

      setSlides(prev => prev.map(s => s.id === editingSlide.id ? updatedSlide : s));
      setShowEditSlideModal(false);
      setEditingSlide(null);
      setEditSlideData({ name: '', description: '', dilutionId: '' });
    } catch (err) {
      setError('Failed to update slide');
      console.error('Error updating slide:', err);
    }
  };

  const createDilution = async () => {
    if (!sampleId) return;
    if (!newDilution.label.trim()) {
      setError('Dilution label is required');
      return;
    }
    setCreatingDilution(true);
    setError(null);
    try {
      const payload = {
        label: newDilution.label.trim(),
        dilution_factor_numerator: newDilution.numerator,
        dilution_factor_denominator: newDilution.denominator,
        prep_date: new Date().toISOString(),
      } as { label: string; dilution_factor_numerator: number; dilution_factor_denominator: number; prep_date: string; water_source?: string; prep_notes?: string };
      if (newDilution.waterSource.trim()) payload.water_source = newDilution.waterSource.trim();
      if (newDilution.notes.trim()) payload.prep_notes = newDilution.notes.trim();

      const created = await window.electronAPI.createSampleDilution(sampleId, payload);
      setDilutions(prev => [...prev, created]);
      setNewDilution({ label: '', numerator: 1, denominator: 10, waterSource: '', notes: '' });
      setShowDilutionModal(false);
    } catch (err) {
      setError('Failed to create dilution');
      console.error('Error creating dilution:', err);
    } finally {
      setCreatingDilution(false);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  if (!sample) {
    return <div>Sample not found</div>;
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-sm" style={{ color: theme.colors.text.secondary }}>
        <button
          onClick={() => navigate('/samples')}
          className="hover:underline flex items-center gap-1"
          style={{ color: '#c77dff' }}
        >
          <span>←</span>
          <span>All Samples</span>
        </button>
        <span>/</span>
        <span style={{ color: theme.colors.text.primary }}>{sample.name}</span>
      </div>

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold" style={{ color: theme.colors.text.primary }}>
            {sample.name}
          </h1>
          <span 
            className="px-3 py-1 rounded-full text-sm font-medium"
            style={{
              background: 'linear-gradient(135deg, #c77dff 0%, #ff6bb5 100%)',
              color: '#0a0e14',
              boxShadow: '0 0 15px rgba(199, 125, 255, 0.3)'
            }}
          >
            Slides View
          </span>
        </div>
      </div>

      {/* Context Banner */}
      <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
        <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
          <strong style={{ color: theme.colors.text.primary }}>You're viewing:</strong> Slides for sample "{sample.name}". Click a slide to view its captured frames.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Sample Details Card */}
          <div 
            className="bg-white rounded-xl shadow-sm border p-6 transition-all" 
            style={{ 
              backgroundColor: theme.colors.surface.primary, 
              borderColor: theme.colors.border.primary,
              boxShadow: '0 0 0 rgba(199, 125, 255, 0)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#c77dff';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(199, 125, 255, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = theme.colors.border.primary;
              e.currentTarget.style.boxShadow = '0 0 0 rgba(199, 125, 255, 0)';
            }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>Sample Details</h2>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Description</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{sample.description || 'N/A'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Location</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{sample.location || 'N/A'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Collection Date</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{new Date(sample.collection_date).toLocaleDateString()}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Sample Type</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{sample.sample_type}</p>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Sample ID</label>
                <p className="font-mono text-xs" style={{ color: theme.colors.text.primary }}>{sample.id}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Created</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{new Date(sample.created_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-0.5" style={{ color: theme.colors.text.secondary, opacity: 0.8 }}>Updated</label>
                <p className="text-sm" style={{ color: theme.colors.text.primary }}>{new Date(sample.updated_at).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Actions Card */}
          <div 
            className="rounded-xl border p-6 transition-all" 
            style={{ 
              backgroundColor: theme.colors.surface.primary, 
              borderColor: theme.colors.border.primary,
              boxShadow: '0 0 0 rgba(93, 242, 255, 0)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#5df2ff';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(93, 242, 255, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = theme.colors.border.primary;
              e.currentTarget.style.boxShadow = '0 0 0 rgba(93, 242, 255, 0)';
            }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>Actions</h2>
            <div className="space-y-3">
              <button
                onClick={() => {
                  // Navigate to edit sample page or show edit modal
                  navigate(`/samples/edit/${sampleId}`);
                }}
                onMouseEnter={() => setHoveredAction('edit')}
                onMouseLeave={() => setHoveredAction(null)}
                className="w-full px-4 py-3 rounded-lg transition-all flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                style={{ 
                  background: hoveredAction === 'edit' ? 'linear-gradient(135deg, #5df2ff 0%, #c77dff 100%)' : theme.colors.surface.secondary,
                  color: hoveredAction === 'edit' ? '#0a0e14' : theme.colors.text.primary,
                  fontWeight: hoveredAction === 'edit' ? 600 : 400,
                  borderColor: hoveredAction === 'edit' ? 'transparent' : theme.colors.border.primary,
                  boxShadow: hoveredAction === 'edit' ? '0 0 20px rgba(93, 242, 255, 0.3)' : 'none'
                }}
              >
                <IconEdit hover={hoveredAction === 'edit'} />
                <span>Edit Sample</span>
              </button>
              <button
                onClick={() => setShowAddSlideModal(true)}
                onMouseEnter={() => setHoveredAction('addSlide')}
                onMouseLeave={() => setHoveredAction(null)}
                className="w-full px-4 py-3 rounded-lg transition-all flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-green-500/40"
                style={{ 
                  background: hoveredAction === 'addSlide' ? 'linear-gradient(135deg, #7cff85 0%, #5df2ff 100%)' : theme.colors.surface.secondary,
                  color: hoveredAction === 'addSlide' ? '#0a0e14' : theme.colors.text.primary,
                  fontWeight: hoveredAction === 'addSlide' ? 600 : 400,
                  borderColor: hoveredAction === 'addSlide' ? 'transparent' : theme.colors.border.primary,
                  boxShadow: hoveredAction === 'addSlide' ? '0 0 20px rgba(124, 255, 133, 0.3)' : 'none'
                }}
              >
                <IconPlus hover={hoveredAction === 'addSlide'} />
                <span>Create Slide</span>
              </button>
              <button
                onClick={() => setShowDilutionModal(true)}
                onMouseEnter={() => setHoveredAction('addDilution')}
                onMouseLeave={() => setHoveredAction(null)}
                className="w-full px-4 py-3 rounded-lg transition-all flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                style={{
                  background: hoveredAction === 'addDilution' ? 'linear-gradient(135deg, #5df2ff 0%, #c77dff 100%)' : theme.colors.surface.secondary,
                  color: hoveredAction === 'addDilution' ? '#0a0e14' : theme.colors.text.primary,
                  fontWeight: hoveredAction === 'addDilution' ? 600 : 400,
                  borderColor: hoveredAction === 'addDilution' ? 'transparent' : theme.colors.border.primary,
                  boxShadow: hoveredAction === 'addDilution' ? '0 0 20px rgba(93, 242, 255, 0.3)' : 'none'
                }}
              >
                <span>🧪</span>
                <span>Add Dilution</span>
              </button>
            </div>
          </div>

          {/* Lab Dilutions Card */}
          <div
            className="rounded-xl border p-6"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>Lab Dilutions</h2>
              <span className="text-sm px-2 py-0.5 rounded-full" style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.secondary }}>
                {dilutions.length}
              </span>
            </div>
            <p className="text-xs mb-3" style={{ color: theme.colors.text.secondary }}>
              Lab techs set the dilution at slide prep and it is attached to the slide before media capture.
            </p>
            {dilutions.length === 0 ? (
              <p className="text-sm" style={{ color: theme.colors.text.secondary }}>No dilution records yet.</p>
            ) : (
              <div className="space-y-2">
                {dilutions.map(dilution => (
                  <div key={dilution.id} className="p-2 rounded-lg border text-sm" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                    <div className="font-semibold" style={{ color: theme.colors.text.primary }}>
                      {dilution.label} ({dilution.dilutionFactorNumerator}:{dilution.dilutionFactorDenominator})
                    </div>
                    <div style={{ color: theme.colors.text.secondary }}>
                      {new Date(dilution.prepDate).toLocaleString()}{dilution.waterSource ? ` · ${dilution.waterSource}` : ''}
                    </div>
                    {dilution.prepNotes && <div style={{ color: theme.colors.text.secondary }}>{dilution.prepNotes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Sample Metrics Dashboard */}
          <div 
            className="rounded-xl border p-6 transition-all" 
            style={{ 
              backgroundColor: theme.colors.surface.primary, 
              borderColor: theme.colors.border.primary,
              boxShadow: '0 0 0 rgba(124, 255, 133, 0)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#7cff85';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(124, 255, 133, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = theme.colors.border.primary;
              e.currentTarget.style.boxShadow = '0 0 0 rgba(124, 255, 133, 0)';
            }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>Sample Metrics</h2>
            
            {/* Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Total Slides</div>
                <div className="text-2xl font-bold" style={{ color: '#c77dff' }}>{slides.length}</div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Total Frames</div>
                <div className="text-2xl font-bold" style={{ color: '#5df2ff' }}>
                  {Object.values(slideFrameCounts).reduce((sum, count) => sum + count, 0)}
                </div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Avg Frames/Slide</div>
                <div className="text-2xl font-bold" style={{ color: '#7cff85' }}>
                  {slides.length > 0 
                    ? Math.round(Object.values(slideFrameCounts).reduce((sum, count) => sum + count, 0) / slides.length)
                    : 0
                  }
                </div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Latest Activity</div>
                <div className="text-sm font-semibold" style={{ color: '#ffd166' }}>
                  {slides.length > 0
                    ? new Date(Math.max(...slides.map(s => new Date(s.created_at).getTime()))).toLocaleDateString()
                    : 'N/A'
                  }
                </div>
              </div>
            </div>

            {/* Activity Chart Placeholder */}
            <div className="mb-4">
              <h3 className="text-sm font-semibold mb-3" style={{ color: theme.colors.text.primary }}>Capture Activity</h3>
              <div className="h-32 rounded-lg border flex items-center justify-center" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-center">
                  <div className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>
                    {slides.length === 0 
                      ? 'No data yet - create slides to see activity' 
                      : `${slides.length} slide${slides.length !== 1 ? 's' : ''} created`
                    }
                  </div>
                  {slides.length > 0 && (
                    <div className="flex items-center justify-center gap-2">
                      {slides.slice(0, 10).map((slide, idx) => (
                        <div 
                          key={slide.id}
                          className="w-2 rounded-full transition-all"
                          style={{ 
                            height: `${Math.min(100, (slideFrameCounts[slide.id] || 0) * 10 + 20)}px`,
                            backgroundColor: '#7cff85',
                            opacity: 0.6 + (idx / slides.length) * 0.4
                          }}
                          title={`${slide.name}: ${slideFrameCounts[slide.id] || 0} frames`}
                        />
                      ))}
                      {slides.length > 10 && (
                        <div className="text-xs ml-2" style={{ color: theme.colors.text.secondary }}>
                          +{slides.length - 10} more
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Most Active Slide</div>
                <div className="text-sm font-semibold truncate" style={{ color: theme.colors.text.primary }}>
                  {slides.length > 0
                    ? slides.reduce((max, slide) => 
                        (slideFrameCounts[slide.id] || 0) > (slideFrameCounts[max.id] || 0) ? slide : max
                      ).name
                    : 'N/A'
                  }
                </div>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
                <div className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>Sample Age</div>
                <div className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>
                  {Math.floor((Date.now() - new Date(sample.created_at).getTime()) / (1000 * 60 * 60 * 24))} days
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slides Section - Full Width */}
      <div className="rounded-2xl border overflow-hidden transition-all" style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}>
        <div className="p-6 pb-4">
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={() => setSlidesExpanded(!slidesExpanded)}
              className="flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 rounded-lg p-1 -ml-1 transition-all group"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={theme.colors.text.primary}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-transform"
                style={{ transform: slidesExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
              <h2 className="text-xl font-semibold" style={{ color: theme.colors.text.primary }}>Slides for this Sample</h2>
              <span className="text-sm px-2 py-0.5 rounded-full" style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.secondary }}>({slides.length})</span>
            </button>
          </div>
          {slidesExpanded && (
            <p className="text-sm mt-1 ml-7" style={{ color: theme.colors.text.secondary }}>Click a slide to view captured frames and media</p>
          )}
        </div>
        {slidesExpanded && (
          <div className="px-6 pb-6">
            {slides.length > 0 ? (
              <div className="space-y-4">
                {slides.map(slide => (
                  (() => {
                    const isPreprocessed = !!preprocessedSlides[slide.id];
                    return (
                  <div
                    key={slide.id}
                    className="p-5 transition-all cursor-pointer group rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40"
                    style={{ 
                      backgroundColor: theme.colors.surface.secondary, 
                      borderColor: theme.colors.border.primary,
                      boxShadow: '0 0 0 rgba(199, 125, 255, 0)'
                    }}
                    tabIndex={0}
                    onClick={async () => {
                      try {
                        const media = await window.electronAPI.getMediaForSlide(sampleId!, slide.id);
                        setSelectedSlideMedia(media);
                        setSelectedSlide(slide);
                        setShowFramesModal(true);
                      } catch (err) {
                        console.error('Error loading media for slide:', err);
                        setError('Failed to load media for the selected slide.');
                      }
                    }}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        try {
                          const media = await window.electronAPI.getMediaForSlide(sampleId!, slide.id);
                          setSelectedSlideMedia(media);
                          setSelectedSlide(slide);
                          setShowFramesModal(true);
                        } catch (err) {
                          console.error('Error loading media for slide:', err);
                          setError('Failed to load media for the selected slide.');
                        }
                      }
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#c77dff';
                      e.currentTarget.style.boxShadow = '0 0 30px rgba(199, 125, 255, 0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = theme.colors.border.primary;
                      e.currentTarget.style.boxShadow = '0 0 0 rgba(199, 125, 255, 0)';
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <p className="font-semibold mb-1" style={{ color: theme.colors.text.primary }}>{slide.name || `Slide ${slide.slide_number}`}</p>
                        {slide.description && (
                          <p className="text-sm mb-2" style={{ color: theme.colors.text.secondary }}>{slide.description}</p>
                        )}
                        <div className="flex items-center flex-wrap gap-2 text-sm" style={{ color: theme.colors.text.secondary }}>
                          <span>📅 {new Date(slide.created_at).toLocaleDateString()}</span>
                          <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary }}>🖼️ {slideMediaStats[slide.id]?.images || 0} image{slideMediaStats[slide.id]?.images !== 1 ? 's' : ''}</span>
                          <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary }}>🎥 {slideMediaStats[slide.id]?.videos || 0} video{slideMediaStats[slide.id]?.videos !== 1 ? 's' : ''}</span>
                          <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary }}>🎞️ {slideFrameCounts[slide.id] || 0} frame{slideFrameCounts[slide.id] !== 1 ? 's' : ''}</span>
                          {slide.dilution_id && (
                            <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'rgba(93, 242, 255, 0.15)', color: '#5df2ff' }}>
                              🧪 {dilutions.find((d) => d.id === slide.dilution_id)?.label || 'Dilution'}
                            </span>
                          )}
                          {isPreprocessed && (
                            <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'rgba(255, 209, 102, 0.2)', color: '#ffd166' }}>
                              PreProcessed
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isPreprocessed && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              runSlide(slide);
                            }}
                            className="px-3 py-1 rounded-lg text-sm transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                            style={{
                              background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                              color: '#0a0e14',
                              fontWeight: 600
                            }}
                            title="Run slide"
                          >
                            Run Slide
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSlide(slide);
                            setEditSlideData({
                              name: slide.name,
                              description: slide.description || '',
                              dilutionId: slide.dilution_id || '',
                            });
                            setShowEditSlideModal(true);
                          }}
                          onMouseEnter={() => setHoveredSlideEdit(slide.id)}
                          onMouseLeave={() => setHoveredSlideEdit(null)}
                          className="p-2 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          style={{
                            backgroundColor: hoveredSlideEdit === slide.id ? 'rgba(93, 242, 255, 0.1)' : 'transparent',
                            opacity: hoveredSlideEdit === slide.id ? 1 : 0.6
                          }}
                          title="Edit slide"
                        >
                          <IconEdit hover={hoveredSlideEdit === slide.id} />
                        </button>
                        <button
                          onClick={(e) => deleteSlide(slide.id, e)}
                          onMouseEnter={() => setHoveredSlideDelete(slide.id)}
                          onMouseLeave={() => setHoveredSlideDelete(null)}
                          className="p-2 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-red-500/40"
                          style={{
                            backgroundColor: hoveredSlideDelete === slide.id ? 'rgba(255, 107, 107, 0.1)' : 'transparent',
                            opacity: hoveredSlideDelete === slide.id ? 1 : 0.6
                          }}
                          title="Delete slide"
                        >
                          <IconX hover={hoveredSlideDelete === slide.id} />
                        </button>
                        <span className="hidden sm:flex items-center text-xs opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" style={{ color: '#c77dff' }} aria-hidden="true">→</span>
                      </div>
                    </div>
                  </div>
                    );
                  })()
                ))}
              </div>
            ) : (
              <p style={{ color: theme.colors.text.secondary }}>No slides found for this sample.</p>
            )}
          </div>
        )}
      </div>

      {showAddSlideModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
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
                  placeholder="Slide description"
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

              {/* Microscope / Acquisition Settings (aligned with Slides page) */}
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
                className="px-4 py-2 rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-gray-500/40"
                style={{ 
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.secondary,
                  color: theme.colors.text.secondary
                }}
              >
                Cancel
              </button>
              <button
                onClick={createSlide}
                className="px-4 py-2 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                style={{
                  background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                  color: '#0a0e14',
                  fontWeight: 600,
                  boxShadow: '0 0 20px rgba(93, 242, 255, 0.3)'
                }}
              >
                Create Slide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Slide Modal */}
      {showEditSlideModal && editingSlide && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
              Edit Slide
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Slide Name *
                </label>
                <input
                  type="text"
                  value={editSlideData.name}
                  onChange={(e) => setEditSlideData(prev => ({ ...prev, name: e.target.value }))}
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
                  value={editSlideData.description}
                  onChange={(e) => setEditSlideData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  style={{ 
                    backgroundColor: theme.colors.surface.secondary,
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary
                  }}
                  placeholder="Slide description"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Dilution (lab prep)
                </label>
                <select
                  value={editSlideData.dilutionId}
                  onChange={(e) => setEditSlideData(prev => ({ ...prev, dilutionId: e.target.value }))}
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
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowEditSlideModal(false);
                  setEditingSlide(null);
                  setEditSlideData({ name: '', description: '', dilutionId: '' });
                }}
                className="px-4 py-2 rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-gray-500/40"
                style={{ 
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.secondary,
                  color: theme.colors.text.secondary
                }}
              >
                Cancel
              </button>
              <button
                onClick={updateSlide}
                className="px-4 py-2 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                style={{
                  background: 'linear-gradient(135deg, #5df2ff 0%, #c77dff 100%)',
                  color: '#0a0e14',
                  fontWeight: 600,
                  boxShadow: '0 0 20px rgba(93, 242, 255, 0.3)'
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Dilution Modal */}
      {showDilutionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
          >
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
              Add Lab Dilution
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Label *
                </label>
                <input
                  type="text"
                  value={newDilution.label}
                  onChange={(e) => setNewDilution(prev => ({ ...prev, label: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  placeholder="e.g., MAIN_1_10"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Numerator
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newDilution.numerator}
                    onChange={(e) => setNewDilution(prev => ({ ...prev, numerator: Number(e.target.value) || 1 }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                    Denominator
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newDilution.denominator}
                    onChange={(e) => setNewDilution(prev => ({ ...prev, denominator: Number(e.target.value) || 1 }))}
                    className="w-full px-3 py-2 border rounded-lg"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Water Source
                </label>
                <input
                  type="text"
                  value={newDilution.waterSource}
                  onChange={(e) => setNewDilution(prev => ({ ...prev, waterSource: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  placeholder="e.g., distilled water"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
                  Prep Notes
                </label>
                <textarea
                  value={newDilution.notes}
                  onChange={(e) => setNewDilution(prev => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  rows={3}
                  placeholder="Optional notes"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowDilutionModal(false)}
                className="px-4 py-2 rounded-lg border transition-all"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.secondary }}
              >
                Cancel
              </button>
              <button
                onClick={createDilution}
                disabled={creatingDilution}
                className="px-4 py-2 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(135deg, #5df2ff 0%, #c77dff 100%)', color: '#0a0e14', fontWeight: 600 }}
              >
                {creatingDilution ? 'Creating...' : 'Create Dilution'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide Explorer Modal */}
      {showFramesModal && selectedSlide && (
        <SlideExplorer
          isOpen={showFramesModal}
          onClose={() => {
            setShowFramesModal(false);
            setSelectedSlide(null);
          }}
          slideId={selectedSlide.id}
          sampleId={sampleId!}
        />
      )}

      {showRunSlidePrompt && pendingRunSlide && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div
            className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
            style={{ backgroundColor: theme.colors.surface.primary }}
          >
            <h2 className="text-xl font-semibold mb-3" style={{ color: theme.colors.text.primary }}>
              Run Sample Slide now?
            </h2>
            <p className="text-sm mb-6" style={{ color: theme.colors.text.secondary }}>
              Slide {pendingRunSlide.slide_number} is created. Start collection now, or save it as PreProcessed to run later.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => saveSlideForLater(pendingRunSlide)}
                className="px-4 py-2 rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-gray-500/40"
                style={{
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.secondary,
                  color: theme.colors.text.secondary
                }}
              >
                No, Save for Later
              </button>
              <button
                onClick={() => runSlide(pendingRunSlide)}
                className="px-4 py-2 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                style={{
                  background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                  color: '#0a0e14',
                  fontWeight: 600,
                  boxShadow: '0 0 20px rgba(93, 242, 255, 0.3)'
                }}
              >
                Yes, Run Slide
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SampleDetail;
