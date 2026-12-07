import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useSyncContext } from '../contexts/SyncContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import CreateSampleModal from '../components/CreateSampleModal';

/**
 * Samples Management Page
 * 
 * WORKFLOW: Sample → Slides → Camera → Frame Capture
 * 
 * This page manages soil samples. Users click on a sample to view details,
 * then navigate to Slides to create slides and capture images/videos.
 * 
 * IMPORTANT: Camera access is NOT available directly from samples.
 * Users must go through the proper workflow: Sample → Slides → Camera
 * to ensure proper organization and context for media capture.
 */

interface Sample {
  id: string;
  user_id: string;
  // Tenant/context identifiers (optional until multi-farm UX is wired)
  organization_id?: string | null;
  farm_id?: string | null;
  project_id?: string | null;
  field_id?: string | null;
  plot_id?: string | null;
  site_id?: string | null;
  device_id?: string | null;
  name: string;
  description?: string;
  location?: string;
  collection_date: string;
  sample_type: 'soil' | 'compost_pile' | 'compost_tea_extract' | 'compost_tea_brew' | 'vermicast' | 'other';
  status?: 'planned' | 'in_progress' | 'collected' | 'validated' | 'synced' | 'archived';
  lab_status?: 'pending' | 'in_progress' | 'complete';
  processing_lab_id?: string | null;
  version?: number | null;
  sync_status?: 'local_only' | 'pending' | 'synced' | 'conflict';
  last_synced_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface Slide {
  id: string;
  sample_id: string;
  slide_number: number;
  description?: string;
  created_at: string;
  updated_at: string;
}

const Samples: React.FC = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { state: syncState, actions: syncActions } = useSyncContext();
  const { state: workspace } = useWorkspace();
  
  // Helper function to get display name for sample types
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

  // Status badge styling
  const getStatusBadge = (status?: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      planned:     { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Planned' },
      in_progress: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'In Progress' },
      collected:   { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Collected' },
      validated:   { bg: 'rgba(168,85,247,0.15)', text: '#a855f7', label: 'Validated' },
      synced:      { bg: 'rgba(34,211,238,0.15)', text: '#22d3ee', label: 'Synced' },
      archived:    { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Archived' },
    };
    const s = map[status || 'collected'] || map.collected;
    return s;
  };

  const getSyncBadge = (syncStatus?: string) => {
    const map: Record<string, { bg: string; text: string; label: string; icon: string }> = {
      local_only: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Local', icon: '💾' },
      pending:    { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Pending', icon: '🔄' },
      synced:     { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Synced', icon: '☁️' },
      conflict:   { bg: 'rgba(248,113,113,0.15)', text: '#f87171', label: 'Conflict', icon: '⚠️' },
    };
    return map[syncStatus || 'local_only'] || map.local_only;
  };

  const STATUS_TRANSITIONS: Record<NonNullable<Sample['status']>, Array<NonNullable<Sample['status']>>> = {
    planned: ['in_progress', 'collected'],
    in_progress: ['collected'],
    collected: ['validated'],
    validated: ['synced'],
    synced: ['archived'],
    archived: []
  };

  const getTransitionLabel = (status: NonNullable<Sample['status']>) => {
    const map: Record<NonNullable<Sample['status']>, string> = {
      planned: 'Plan',
      in_progress: 'Start',
      collected: 'Collect',
      validated: 'Validate',
      synced: 'Mark Synced',
      archived: 'Archive'
    };
    return map[status] || 'Update';
  };
  
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedSample, setSelectedSample] = useState<Sample | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [slideStats, setSlideStats] = useState<Record<string, { count: number; lastUpdated: string | null }>>({});
  const [mediaStats, setMediaStats] = useState<Record<string, { images: number; videos: number; frames: number }>>({});
  const [hoveredAddButton, setHoveredAddButton] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Resolve authenticated user ID on mount
  useEffect(() => {
    (async () => {
      try {
        const result = await window.electronAPI.getAuthUserId();
        if (result?.userId) {
          setUserId(result.userId);
          return;
        }
      } catch {
        // identity not ready — leave userId null
      }
      setUserId(null);
    })();
  }, []);

  // Listen for auth state changes to refresh user context
  useEffect(() => {
    const handler = async (info: { status: 'signed-in' | 'signed-out' }) => {
      if (info?.status === 'signed-in') {
        try {
          const result = await window.electronAPI.getAuthUserId();
          if (result?.userId) {
            setUserId(result.userId);
            return;
          }
        } catch {
          // ignore
        }
      }
      setUserId(null);
    };
    const unsubscribe = window.electronAPI.onAuthState(handler);
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  // Load samples once userId is resolved
  useEffect(() => {
    if (!userId) return;
    loadSamples();
    // Listen for real-time sample updates
    const unsubscribe = window.electronAPI.onSampleUpdate((payload: any) => {
      if (payload?.action === 'created' && payload.sample) {
        setSamples(prev => [payload.sample, ...prev]);
      }
      if (payload?.action === 'updated' && payload.sample) {
        setSamples(prev => prev.map(s => s.id === payload.sample.id ? payload.sample : s));
      }
    });
    return () => {
      // No explicit remove in our wrapper; rely on renderer lifecycle
    };
  }, [userId]);

  const loadSamples = async () => {
    if (!userId) return;
    try {
      setLoading(true);
      setError(null);
      
      const samplesData = await window.electronAPI.getSamples(userId);
      setSamples(samplesData);
      // Load slide stats for each sample to show counts and recency
      await loadSlideStats(samplesData);
      // Load media stats for each sample
      await loadMediaStats(samplesData);
      
      console.log('Loaded samples:', samplesData);
    } catch (err) {
      setError('Failed to load samples');
      console.error('Error loading samples:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadSlideStats = async (list: Sample[]) => {
    try {
      const entries = await Promise.all(
        (list || []).map(async (s) => {
          try {
            const slides: Slide[] = await window.electronAPI.getSlides(s.id);
            const count = slides?.length || 0;
            let last: string | null = null;
            for (const sl of slides || []) {
              const created = sl.created_at ? new Date(sl.created_at).getTime() : 0;
              const updated = sl.updated_at ? new Date(sl.updated_at).getTime() : 0;
              const candidate = Math.max(created, updated);
              if (!last || candidate > new Date(last).getTime()) {
                last = candidate ? new Date(candidate).toISOString() : null;
              }
            }
            return [s.id, { count, lastUpdated: last }] as const;
          } catch {
            return [s.id, { count: 0, lastUpdated: null }] as const;
          }
        })
      );
      const map: Record<string, { count: number; lastUpdated: string | null }> = {};
      for (const [id, stats] of entries) map[id] = stats;
      setSlideStats(map);
    } catch (e) {
      console.warn('Failed to load slide stats', e);
    }
  };

  const loadMediaStats = async (list: Sample[]) => {
    try {
      const entries = await Promise.all(
        (list || []).map(async (s) => {
          try {
            const slides: Slide[] = await window.electronAPI.getSlides(s.id);
            let totalImages = 0;
            let totalVideos = 0;
            let totalFrames = 0;

            // For each slide, get media and count by type
            for (const slide of slides || []) {
              try {
                const media = await window.electronAPI.getMediaForSlide(s.id, slide.id);
                for (const item of media || []) {
                  if (item.fileType === 'image') {
                    totalImages++;
                  } else if (item.fileType === 'video') {
                    totalVideos++;
                  }
                  totalFrames++; // Count all media as frames
                }
              } catch (err) {
                console.warn(`Failed to load media for slide ${slide.id}`, err);
              }
            }

            return [s.id, { images: totalImages, videos: totalVideos, frames: totalFrames }] as const;
          } catch {
            return [s.id, { images: 0, videos: 0, frames: 0 }] as const;
          }
        })
      );
      const map: Record<string, { images: number; videos: number; frames: number }> = {};
      for (const [id, stats] of entries) map[id] = stats;
      setMediaStats(map);
    } catch (e) {
      console.warn('Failed to load media stats', e);
    }
  };

  const handleSampleAction = (sample: Sample, action: string) => {
    switch (action) {
      case 'view':
        navigate(`/samples/${sample.id}`);
        break;
      case 'slides':
        navigate(`/slides/${sample.id}`);
        break;
      case 'delete':
        handleDeleteSample(sample);
        break;
    }
  };

  const handleDeleteSample = async (sample: Sample) => {
    if (window.confirm(`Are you sure you want to delete "${sample.name}"? This action cannot be undone.`)) {
      try {
        setError(null);
        const success = await window.electronAPI.deleteSample(sample.id);
        
        if (success) {
          // Remove from local state
          setSamples(prev => prev.filter(s => s.id !== sample.id));
          console.log('Sample deleted:', sample.id);
        } else {
          setError('Failed to delete sample');
        }
      } catch (err) {
        setError('Failed to delete sample');
        console.error('Error deleting sample:', err);
      }
    }
  };

  const handleStatusTransition = async (sample: Sample, nextStatus: NonNullable<Sample['status']>) => {
    try {
      setError(null);
      const updates: Record<string, any> = { status: nextStatus };
      if (nextStatus === 'collected') {
        updates.collection_date = new Date().toISOString().split('T')[0];
      }
      const updated = await window.electronAPI.updateSample(sample.id, updates);
      if (updated) {
        setSamples(prev => prev.map(s => s.id === updated.id ? updated : s));
        console.log(`Sample status updated to ${nextStatus}:`, sample.id);
      }
    } catch (err) {
      setError('Failed to update sample status');
      console.error('Error updating sample status:', err);
    }
  };

  // Separate incoming (lab_status=pending) samples from regular samples
  const incomingSamples = workspace.activeFarm
    ? samples.filter(s => s.farm_id === workspace.activeFarm?.id && s.lab_status === 'pending')
    : [];

  const filteredSamples = samples.filter(sample => {
    // Farm filter: when a farm is active, only show samples belonging to it
    if (workspace.activeFarm && sample.farm_id && sample.farm_id !== workspace.activeFarm.id) {
      return false;
    }
    // Status filter
    if (statusFilter !== 'all' && (sample.status || 'collected') !== statusFilter) {
      return false;
    }
    // Text search
    const matches = sample.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sample.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sample.location?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (searchTerm && matches) {
      console.log('Search match found:', sample.name);
    }
    
    return matches;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <h1 
            className="text-3xl font-bold"
            style={{ color: theme.colors.text.primary }}
          >
            Samples
          </h1>
          <span 
            className="px-3 py-1 rounded-full text-sm font-medium"
            style={{
              background: 'linear-gradient(135deg, #ff6bb5 0%, #c77dff 100%)',
              color: '#0a0e14',
              boxShadow: '0 0 15px rgba(199, 125, 255, 0.3)'
            }}
          >
            All Samples
          </span>

          {/* Sync action button */}
          <button
            onClick={async () => {
              await syncActions.syncNow();
              // Reload samples after sync to pick up any new cloud data
              loadSamples();
            }}
            disabled={syncState.phase === 'pulling' || syncState.phase === 'pushing'}
            className="ml-auto px-4 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 hover:opacity-90 disabled:opacity-40"
            style={{
              background: syncState.phase !== 'idle' && syncState.phase !== 'error'
                ? theme.colors.surface.secondary
                : 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
              color: syncState.phase !== 'idle' && syncState.phase !== 'error'
                ? theme.colors.text.secondary
                : '#0a0e14',
              border: `1px solid ${theme.colors.border.primary}`,
              boxShadow: syncState.phase === 'idle' ? '0 0 12px rgba(93,242,255,0.2)' : 'none',
            }}
            title={syncState.lastSyncedAt ? `Last synced: ${new Date(syncState.lastSyncedAt).toLocaleString()}` : 'Sync with cloud'}
          >
            <span style={{
              display: 'inline-block',
              animation: (syncState.phase === 'pulling' || syncState.phase === 'pushing') ? 'spin 1s linear infinite' : 'none',
            }}>
              ↻
            </span>
            {syncState.phase === 'pulling' ? 'Pulling...' : syncState.phase === 'pushing' ? 'Pushing...' : 'Sync'}
          </button>

          {/* Sync status pill */}
          {syncState.lastSyncedAt && syncState.phase === 'idle' && (
            <span className="text-xs px-2 py-1 rounded-full" style={{
              backgroundColor: 'rgba(74,222,128,0.12)',
              color: '#4ade80',
            }}>
              ☁️ Synced {(() => {
                const d = Date.now() - new Date(syncState.lastSyncedAt!).getTime();
                if (d < 60_000) return 'just now';
                if (d < 3_600_000) return `${Math.floor(d / 60_000)}m ago`;
                return `${Math.floor(d / 3_600_000)}h ago`;
              })()}
            </span>
          )}
          {syncState.phase === 'error' && syncState.lastError && (
            <span className="text-xs px-2 py-1 rounded-full" style={{
              backgroundColor: 'rgba(248,113,113,0.12)',
              color: '#f87171',
            }}>
              ⚠️ {syncState.lastError.slice(0, 40)}
            </span>
          )}
        </div>
        <p 
          className="mt-2"
          style={{ color: theme.colors.text.secondary }}
        >
          View all your soil samples. Click a sample to view its slides and captured media.
        </p>
        <div className="mt-3 p-3 rounded-lg border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
          <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
            <strong style={{ color: theme.colors.text.primary }}>Workflow:</strong> Samples → Sample Details → Slides → Media
          </p>
        </div>
      </div>

      {/* Incoming Samples Banner (multi-farm labs) */}
      {incomingSamples.length > 0 && (
        <div 
          className="rounded-xl p-4 border"
          style={{
            background: 'linear-gradient(135deg, rgba(251,191,36,0.08) 0%, rgba(255,107,181,0.08) 100%)',
            borderColor: 'rgba(251,191,36,0.3)',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📦</span>
              <h3 className="font-semibold" style={{ color: theme.colors.text.primary }}>
                Incoming Samples
              </h3>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{
                backgroundColor: 'rgba(251,191,36,0.2)',
                color: '#fbbf24',
              }}>
                {incomingSamples.length}
              </span>
            </div>
            <button
              onClick={() => navigate('/workspace')}
              className="text-xs px-3 py-1 rounded-lg transition-colors"
              style={{
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.secondary,
                border: `1px solid ${theme.colors.border.primary}`,
              }}
            >
              Manage in Workspace →
            </button>
          </div>
          <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
            {incomingSamples.length} sample{incomingSamples.length > 1 ? 's' : ''} from{' '}
            <strong style={{ color: theme.colors.text.primary }}>{workspace.activeFarm?.name}</strong>{' '}
            {incomingSamples.length > 1 ? 'are' : 'is'} waiting for lab processing.
          </p>
        </div>
      )}

      {/* Active Farm Indicator */}
      {workspace.activeFarm && (
        <div className="flex items-center gap-2 text-sm" style={{ color: theme.colors.text.secondary }}>
          <span>🌱</span>
          <span>Showing samples for <strong style={{ color: theme.colors.text.primary }}>{workspace.activeFarm.name}</strong></span>
          {workspace.activeOrg && (
            <span style={{ color: theme.colors.text.tertiary }}>({workspace.activeOrg.name})</span>
          )}
        </div>
      )}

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

      {/* Search, Filter and Actions */}
      <div className="flex justify-between items-center gap-3">
        <div className="flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search samples..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            style={{ 
              backgroundColor: theme.colors.surface.primary,
              color: theme.colors.text.primary,
              borderColor: theme.colors.border.primary
            }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          style={{
            backgroundColor: theme.colors.surface.primary,
            color: theme.colors.text.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <option value="all">All Statuses</option>
          <option value="planned">Planned</option>
          <option value="in_progress">In Progress</option>
          <option value="collected">Collected</option>
          <option value="validated">Validated</option>
          <option value="synced">Synced</option>
          <option value="archived">Archived</option>
        </select>
        <button
          onClick={() => setShowAddModal(true)}
          onMouseEnter={() => setHoveredAddButton(true)}
          onMouseLeave={() => setHoveredAddButton(false)}
          className="ml-4 px-6 py-3 rounded-lg transition-all flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-green-500/40"
          style={{
            background: hoveredAddButton ? 'linear-gradient(135deg, #7cff85 0%, #5df2ff 100%)' : theme.colors.surface.secondary,
            color: hoveredAddButton ? '#0a0e14' : theme.colors.text.primary,
            fontWeight: hoveredAddButton ? 600 : 400,
            border: `1px solid ${hoveredAddButton ? 'transparent' : theme.colors.border.primary}`,
            boxShadow: hoveredAddButton ? '0 0 20px rgba(124, 255, 133, 0.3)' : 'none'
          }}
        >
          <svg 
            width="20" 
            height="20" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Add Sample</span>
        </button>
      </div>

      {/* Samples List */}
      <div 
        className="rounded-2xl border p-4 overflow-hidden"
        style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}
      >
        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-gray-600">Loading samples...</p>
          </div>
        ) : filteredSamples.length === 0 ? (
          <div className="p-8 text-center">
            <span className="text-4xl mb-4 block">🧪</span>
            <p className="text-gray-500 mb-2">
              {searchTerm ? 'No samples match your search' : 'No samples yet'}
            </p>
            {!searchTerm && (
              <button
                onClick={() => setShowAddModal(true)}
                className="text-blue-600 hover:text-blue-800"
              >
                Add your first sample
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSamples.map((sample, index) => {
              const stats = slideStats[sample.id] || { count: 0, lastUpdated: null };
              const media = mediaStats[sample.id] || { images: 0, videos: 0, frames: 0 };
              const statusBadge = getStatusBadge(sample.status);
              const syncBadge = getSyncBadge(sample.sync_status);
              return (
                <div 
                  key={sample.id || `sample-${index}`}
                  className="p-5 transition-all cursor-pointer group rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:shadow-lg focus-visible:outline-none"
                  style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}
                  onClick={() => handleSampleAction(sample, 'view')}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSampleAction(sample, 'view');
                    }
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
                          {sample.name}
                        </h3>
                        {/* Status badge */}
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: statusBadge.bg, color: statusBadge.text }}
                        >
                          {statusBadge.label}
                        </span>
                        {/* Sync badge */}
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: syncBadge.bg, color: syncBadge.text }}
                        >
                          {syncBadge.icon} {syncBadge.label}
                        </span>
                        {sample.version != null && sample.version > 1 && (
                          <span className="text-xs" style={{ color: theme.colors.text.secondary }}>
                            v{sample.version}
                          </span>
                        )}
                      </div>
                      {sample.description && (
                        <p className="mb-2" style={{ color: theme.colors.text.secondary }}>{sample.description}</p>
                      )}
                      <div className="flex items-center flex-wrap gap-3 text-sm" style={{ color: theme.colors.text.secondary }}>
                        <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                          {getSampleTypeDisplayName(sample.sample_type)}
                        </span>
                        {sample.location && (
                          <span style={{ color: theme.colors.text.secondary }}>📍 {sample.location}</span>
                        )}
                        {sample.collection_date && (
                          <span style={{ color: theme.colors.text.secondary }}>📅 {new Date(sample.collection_date).toLocaleDateString()}</span>
                        )}
                        <span style={{ color: theme.colors.text.secondary }}>🆔 {sample.id ? sample.id.slice(0, 8) : 'N/A'}...</span>
                        {/* Per-row stats */}
                        <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                          🧬 {stats.count} slide{stats.count !== 1 ? 's' : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                          🖼️ {media.images} image{media.images !== 1 ? 's' : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                          🎥 {media.videos} video{media.videos !== 1 ? 's' : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}>
                          🎞️ {media.frames} frame{media.frames !== 1 ? 's' : ''}
                        </span>
                        <span className="text-xs" style={{ color: theme.colors.text.secondary }}>
                          🕒 {stats.lastUpdated ? new Date(stats.lastUpdated).toLocaleString() : '—'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                      {(STATUS_TRANSITIONS[sample.status || 'collected'] || []).map((nextStatus) => {
                        const nextBadge = getStatusBadge(nextStatus);
                        return (
                          <button
                            key={`${sample.id}-to-${nextStatus}`}
                            onClick={() => handleStatusTransition(sample, nextStatus)}
                            className="px-2 py-1 text-xs rounded transition-colors"
                            style={{ backgroundColor: nextBadge.bg, color: nextBadge.text }}
                            title={`Mark as ${getTransitionLabel(nextStatus)}`}
                          >
                            {getTransitionLabel(nextStatus)}
                          </button>
                        );
                      })}
                      {/* Drill-down chevron indicator */}
                      <span
                        className="hidden sm:flex items-center text-xs text-blue-400 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
                        aria-hidden="true"
                      >
                        →
                      </span>
                      <button
                        onClick={() => handleSampleAction(sample, 'delete')}
                        className="px-2 py-1 text-xs rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
                        title="Delete sample"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CreateSampleModal 
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSampleCreated={(createdSample) => {
          setSamples(prev => [createdSample, ...prev]);
          // Ensure list reflects DB by reloading
          loadSamples();
        }}
      />

      
    </div>
  );
};

export default Samples; 