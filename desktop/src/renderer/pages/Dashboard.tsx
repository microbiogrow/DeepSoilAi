import React, { useState, useEffect, useId, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useSyncContext } from '../contexts/SyncContext';
import type { CurrentEquipment } from '../../shared/types/metadata';

interface DashboardStats {
  totalSamples: number;
  imagesCaptured: number;
  videosRecorded: number;
  recentActivity: Array<{
    id: string;
    type: 'sample_created' | 'image_captured' | 'video_recorded';
    title: string;
    timestamp: string;
  }>;
}

/**
 * Dashboard page component
 * Provides an overview of the application with statistics and quick actions
 */
const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { state: syncState, actions: syncActions } = useSyncContext();
  const [stats, setStats] = useState<DashboardStats>({
    totalSamples: 0,
    imagesCaptured: 0,
    videosRecorded: 0,
    recentActivity: []
  });
  const [loading, setLoading] = useState(true);
  const [hoveredAction, setHoveredAction] = useState<null | 'camera' | 'new_sample' | 'view_samples'>(null);
  const [equipment, setEquipment] = useState<CurrentEquipment>({});
  const [editingEq, setEditingEq] = useState(false);
  const [eqForm, setEqForm] = useState<CurrentEquipment>({ objectives: [{}] });
  const has40xObjective = (objs: NonNullable<CurrentEquipment['objectives']>) => {
    try {
      return (objs || []).some((o) => {
        const m = o?.mag;
        if (m == null) return false;
        if (typeof m === 'number') return m === 40;
        const s = String(m).toLowerCase().replace(/\s/g, '');
        // accept "40" or "40x"
        return s === '40' || s === '40x';
      });
    } catch {
      return false;
    }
  };
  const isValidEq = (
    Boolean((eqForm.microscopeMake || '').trim()) || Boolean((eqForm.microscopeModel || '').trim())
  ) && (
    Boolean((eqForm.cameraMake || '').trim()) || Boolean((eqForm.cameraModel || '').trim())
  ) && has40xObjective(eqForm.objectives || []);

  // Recommended defaults
  const DEFAULT_SLIDE_SIZE = '1" × 3" (25 × 75 mm), 1.0–1.2 mm thick';
  const DEFAULT_COVERSLIP_SIZE = '18 × 18 mm, 0.13–0.17 mm thick';

  // Minimal, professional inline icons (subtle color via stroke)
  const useGlowDefs = (c1: string, c2: string) => {
    const rawId = useId();
    const uid = useMemo(() => String(rawId).replace(/[:]/g, '-'), [rawId]);
    const gradId = `grad-${uid}`;
    const filterId = `glow-${uid}`;
    const Defs = (
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    );
    return { gradId, filterId, Defs };
  };

  const IconFlask: React.FC<{ size?: number }> = ({ size = 22 }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#5df2ff', '#7cff85');
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <path d="M10 2v4l-5 8a4 4 0 0 0 3.4 6h7.2A4 4 0 0 0 19 14l-5-8V2" />
        <path d="M9 6h6" />
      </svg>
    );
  };
  const IconCamera: React.FC<{ size?: number }> = ({ size = 22 }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#5df2ff', '#a78bfa');
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <rect x="3" y="6" width="18" height="14" rx="3" />
        <path d="M8 6l2-2h4l2 2" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  };
  const IconClapper: React.FC<{ size?: number }> = ({ size = 22 }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ff8ae2', '#ffd166');
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <rect x="3" y="7" width="18" height="12" rx="2" />
        <path d="M3 7l4-4 5 4 4-4 5 4" />
      </svg>
    );
  };
  const IconChart: React.FC<{ size?: number }> = ({ size = 22 }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#7cff85', '#5df2ff');
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <path d="M3 3v18h18" />
        <rect x="7" y="12" width="3" height="6" />
        <rect x="12" y="9" width="3" height="9" />
        <rect x="17" y="5" width="3" height="13" />
      </svg>
    );
  };
  const IconNote: React.FC<{ size?: number }> = ({ size = 22 }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#5df2ff', '#ff8ae2');
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <path d="M6 2h9l5 5v15H6z" />
        <path d="M15 2v5h5" />
        <path d="M9 13h6M9 17h6" />
      </svg>
    );
  };

  // Glowing status dot + chip
  const IconGlowDot: React.FC<{ size?: number; c1?: string; c2?: string }> = ({ size = 10, c1 = '#7cff85', c2 = '#5df2ff' }) => {
    const { gradId, filterId, Defs } = useGlowDefs(c1, c2);
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" fill={`url(#${gradId})`} filter={`url(#${filterId})`}>
        {Defs}
        <circle cx="6" cy="6" r="4" />
      </svg>
    );
  };
  const StatusChip: React.FC<{ label: string; tone: 'good' | 'warn' | 'bad' }>
    = ({ label, tone }) => {
      const tones = {
        good: { c1: '#7cff85', c2: '#5df2ff', border: 'rgba(124,255,133,0.35)', text: '#8ef0a0' },
        warn: { c1: '#ffd166', c2: '#ff8ae2', border: 'rgba(255,209,102,0.35)', text: '#ffd166' },
        bad:  { c1: '#ff8aa0', c2: '#ffd166', border: 'rgba(255,138,160,0.35)', text: '#ff8aa0' },
      } as const;
      const t = tones[tone];
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
              style={{ border: `1px solid ${t.border}`, color: t.text, background: 'rgba(255,255,255,0.02)' }}>
          <IconGlowDot size={10} c1={t.c1} c2={t.c2} />
          {label}
        </span>
      );
    };

  // Load dashboard statistics
  useEffect(() => {
    // Resolve auth user ID first, then load stats for that user
    (async () => {
      let userId: string | null = null;
      try {
        const result = await window.electronAPI.getAuthUserId();
        if (result?.userId) userId = result.userId;
      } catch { /* identity not ready */ }
      if (!userId) {
        console.warn('[Dashboard] identity not ready — skipping stats load');
        return;
      }
      await loadDashboardStats(userId);
    })();
    // Load current equipment
    (async () => {
      try {
        // Seed from localStorage to survive route remounts
        try {
          const ls = window.localStorage.getItem('current_equipment');
          if (ls) {
            const parsed = JSON.parse(ls);
            if (parsed && typeof parsed === 'object') setEquipment(parsed);
          }
        } catch {}
        if (window?.electronAPI?.getCurrentEquipment) {
          const eq = await window.electronAPI.getCurrentEquipment();
          const valid = eq && (Object.keys(eq).length > 0);
          if (valid) setEquipment(eq);
        } else {
          console.warn('[Equipment] getCurrentEquipment API not available yet; using defaults');
        }
      } catch (e) {
        console.warn('[Equipment] Failed to load current equipment:', e);
      }
    })();
    // Listen for live updates
    const off = window.electronAPI.onEquipmentUpdate?.((eq: CurrentEquipment) => {
      const effective = eq || {};
      setEquipment(effective);
      try { window.localStorage.setItem('current_equipment', JSON.stringify(effective)); } catch {}
    });
    return () => {
      try {
        if (off && typeof off === 'function') off();
      } catch {}
    };
  }, []);

  const loadDashboardStats = async (userId: string) => {
    try {
      setLoading(true);
      
      // Get samples count
      const samples = await window.electronAPI.getSamples(userId);
      
      // Count real media from database-backed slide records
      let imagesCaptured = 0;
      let videosRecorded = 0;
      for (const sample of samples) {
        try {
          const slides = await window.electronAPI.getSlides(sample.id);
          for (const slide of slides) {
            const media = await window.electronAPI.getMediaForSlide(sample.id, slide.id);
            imagesCaptured += media.filter((m: any) => m.fileType === 'image').length;
            videosRecorded += media.filter((m: any) => m.fileType === 'video').length;
          }
        } catch (err) {
          console.warn('Failed to load media counts for sample:', sample.id, err);
        }
      }
      
      // Create recent activity from samples
      const recentActivity = samples.slice(0, 5).map(sample => ({
        id: sample.id,
        type: 'sample_created' as const,
        title: `Created sample: ${sample.name}`,
        timestamp: sample.created_at
      }));
      
      setStats({
        totalSamples: samples.length,
        imagesCaptured,
        videosRecorded,
        recentActivity
      });
      
      console.log('Dashboard stats loaded:', { samples: samples.length, imagesCaptured, videosRecorded });
    } catch (error) {
      console.error('Failed to load dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (action: string) => {
    switch (action) {
      case 'camera':
        navigate('/camera');
        break;
      case 'new_sample':
        navigate('/samples');
        break;
      case 'view_samples':
        navigate('/samples');
        break;
    }
  };

  const startEditEquipment = () => {
    setEqForm({
      microscopeMake: equipment.microscopeMake || '',
      microscopeModel: equipment.microscopeModel || '',
      computer: equipment.computer || '',
      cameraMake: equipment.cameraMake || '',
      cameraModel: equipment.cameraModel || '',
      objectives: (equipment.objectives && equipment.objectives.length > 0) ? equipment.objectives.map(o => ({
        make: o.make || '',
        model: o.model || '',
        type: o.type || '',
        mag: (o.mag as any) || ''
      })) : [{}],
      slideSize: equipment.slideSize || DEFAULT_SLIDE_SIZE,
      coverslipSize: equipment.coverslipSize || DEFAULT_COVERSLIP_SIZE
    });
    setEditingEq(true);
  };

  const saveEquipment = async () => {
    try {
      const payload = {
        microscopeMake: (eqForm.microscopeMake || '').trim() || undefined,
        microscopeModel: (eqForm.microscopeModel || '').trim() || undefined,
        computer: (eqForm.computer || '').trim() || undefined,
        cameraMake: (eqForm.cameraMake || '').trim() || undefined,
        cameraModel: (eqForm.cameraModel || '').trim() || undefined,
        objectives: (eqForm.objectives || [])
          .map(o => ({
            make: (o.make || '').trim() || undefined,
            model: (o.model || '').trim() || undefined,
            type: (o.type || '').trim() || undefined,
            mag: (typeof o.mag === 'string' ? (o.mag || '').trim() : o.mag) || undefined,
          }))
          .filter(o => o.make || o.model || o.type || o.mag !== undefined),
        slideSize: (eqForm.slideSize || '').trim() || undefined,
        coverslipSize: (eqForm.coverslipSize || '').trim() || undefined,
      } as CurrentEquipment;

      // Set UI immediately to avoid flicker, then attempt persistence
      setEquipment(payload);
      try { window.localStorage.setItem('current_equipment', JSON.stringify(payload)); } catch {}
      if (
        typeof window?.electronAPI?.setCurrentEquipment === 'function' &&
        typeof window?.electronAPI?.getCurrentEquipment === 'function'
      ) {
        const persisted = await window.electronAPI.setCurrentEquipment(payload);
        const validPersist = persisted && (Object.keys(persisted).length > 0);
        const effective = validPersist ? persisted : payload;
        setEquipment(effective);
        try { window.localStorage.setItem('current_equipment', JSON.stringify(effective)); } catch {}
      } else {
        console.warn('[Equipment] set/get API not available; applying local state only');
      }
      setEditingEq(false);
    } catch (e) {
      console.error('Failed to save equipment:', e);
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
          Dashboard
        </h1>
        <p 
          className="mt-2"
          style={{ color: theme.colors.text.secondary }}
        >
          Welcome to DeepSoilAI Desktop. Manage your soil samples and microscope analysis.
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div 
          className="p-6 rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <div className="flex items-center">
            <div className="p-2 rounded-lg border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
              <IconFlask />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                Total Samples
              </p>
              <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                {loading ? '...' : stats.totalSamples}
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
            <div className="p-2 rounded-lg border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
              <IconCamera />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                Images Captured
              </p>
              <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                {loading ? '...' : stats.imagesCaptured}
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
            <div className="p-2 rounded-lg border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}>
              <IconClapper />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium" style={{ color: theme.colors.text.secondary }}>
                Videos Recorded
              </p>
              <p className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
                {loading ? '...' : stats.videosRecorded}
              </p>
            </div>
          </div>
        </div>
      </div>


      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Cloud Sync Status Card */}
        <div 
          className="p-6 rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2" style={{ color: theme.colors.text.primary }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5df2ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
            </svg>
            Cloud Sync
          </h3>
          <div className="space-y-3">
            {/* Connection status */}
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: theme.colors.text.secondary }}>Status</span>
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: syncState.cloudStatus === 'connected' ? '#4ade80'
                      : syncState.cloudStatus === 'checking' ? '#fbbf24'
                      : syncState.cloudStatus === 'auth-error' ? '#fb923c'
                      : '#f87171',
                    boxShadow: syncState.cloudStatus === 'connected'
                      ? '0 0 6px rgba(74,222,128,0.4)'
                      : undefined,
                  }}
                />
                <span style={{ color: theme.colors.text.primary }}>
                  {syncState.cloudStatus === 'connected' ? 'Connected'
                    : syncState.cloudStatus === 'checking' ? 'Checking...'
                    : syncState.cloudStatus === 'auth-error' ? 'Auth Required'
                    : 'Offline'}
                </span>
              </span>
            </div>

            {/* Last synced */}
            <div className="flex items-center justify-between">
              <span className="text-sm" style={{ color: theme.colors.text.secondary }}>Last Sync</span>
              <span className="text-sm" style={{ color: theme.colors.text.primary }}>
                {syncState.lastSyncedAt
                  ? (() => {
                      const d = Date.now() - new Date(syncState.lastSyncedAt).getTime();
                      if (d < 60_000) return 'Just now';
                      if (d < 3_600_000) return `${Math.floor(d / 60_000)}m ago`;
                      if (d < 86_400_000) return `${Math.floor(d / 3_600_000)}h ago`;
                      return new Date(syncState.lastSyncedAt).toLocaleDateString();
                    })()
                  : 'Never'}
              </span>
            </div>

            {/* Outbox */}
            {(syncState.outbox.pending > 0 || syncState.outbox.errors > 0 || syncState.outbox.conflicts > 0) && (
              <div className="flex items-center justify-between">
                <span className="text-sm" style={{ color: theme.colors.text.secondary }}>Outbox</span>
                <div className="flex gap-2">
                  {syncState.outbox.pending > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'rgba(251,191,36,0.15)', color: '#fbbf24' }}>
                      {syncState.outbox.pending} pending
                    </span>
                  )}
                  {syncState.outbox.errors > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'rgba(248,113,113,0.15)', color: '#f87171' }}>
                      {syncState.outbox.errors} errors
                    </span>
                  )}
                  {syncState.outbox.conflicts > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: 'rgba(248,113,113,0.15)', color: '#f87171' }}>
                      {syncState.outbox.conflicts} conflicts
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Error message */}
            {syncState.lastError && (
              <div className="text-xs p-2 rounded" style={{ backgroundColor: 'rgba(248,113,113,0.08)', color: '#f87171' }}>
                ⚠️ {syncState.lastError}
              </div>
            )}

            {/* Sync button */}
            <button
              onClick={() => syncActions.syncNow()}
              disabled={syncState.phase === 'pulling' || syncState.phase === 'pushing'}
              className="w-full mt-2 px-4 py-2 rounded-lg text-sm font-medium transition-all hover:opacity-90 disabled:opacity-40"
              style={{
                background: (syncState.phase === 'pulling' || syncState.phase === 'pushing')
                  ? theme.colors.surface.secondary
                  : 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                color: (syncState.phase === 'pulling' || syncState.phase === 'pushing')
                  ? theme.colors.text.secondary
                  : '#0a0e14',
              }}
            >
              {syncState.phase === 'pulling' ? '⏳ Pulling changes...'
                : syncState.phase === 'pushing' ? '⏳ Pushing changes...'
                : '↻ Sync Now'}
            </button>
          </div>
        </div>

        <div 
          className="p-6 rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <h3 className="text-lg font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
            Quick Actions
          </h3>
          <div className="space-y-3">
            <button 
              onClick={() => handleQuickAction('camera')}
              onMouseEnter={() => setHoveredAction('camera')}
              onMouseLeave={() => setHoveredAction(null)}
              className="w-full text-left p-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              style={{ 
                borderColor: theme.colors.border.primary,
                color: theme.colors.text.primary,
                backgroundColor: hoveredAction === 'camera' ? theme.colors.surface.secondary : 'transparent',
                boxShadow: hoveredAction === 'camera' ? '0 0 0 1px rgba(93,242,255,0.25), 0 0 14px rgba(93,242,255,0.12)' : undefined
              }}
            >
              <div className="flex items-center">
                <span className="mr-3"><IconCamera size={20} /></span>
                <div>
                  <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                    Connect Camera
                  </p>
                  <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                    Set up your microscope camera
                  </p>
                </div>
              </div>
            </button>
            
            <button 
              onClick={() => handleQuickAction('new_sample')}
              onMouseEnter={() => setHoveredAction('new_sample')}
              onMouseLeave={() => setHoveredAction(null)}
              className="w-full text-left p-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-green-500/40"
              style={{ 
                borderColor: theme.colors.border.primary,
                color: theme.colors.text.primary,
                backgroundColor: hoveredAction === 'new_sample' ? theme.colors.surface.secondary : 'transparent',
                boxShadow: hoveredAction === 'new_sample' ? '0 0 0 1px rgba(124,255,133,0.25), 0 0 14px rgba(124,255,133,0.12)' : undefined
              }}
            >
              <div className="flex items-center">
                <span className="mr-3"><IconFlask size={20} /></span>
                <div>
                  <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                    Create New Sample
                  </p>
                  <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                    Start a new soil sample analysis
                  </p>
                </div>
              </div>
            </button>
            
            <button 
              onClick={() => handleQuickAction('view_samples')}
              onMouseEnter={() => setHoveredAction('view_samples')}
              onMouseLeave={() => setHoveredAction(null)}
              className="w-full text-left p-3 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              style={{ 
                borderColor: theme.colors.border.primary,
                color: theme.colors.text.primary,
                backgroundColor: hoveredAction === 'view_samples' ? theme.colors.surface.secondary : 'transparent',
                boxShadow: hoveredAction === 'view_samples' ? '0 0 0 1px rgba(93,242,255,0.25), 0 0 14px rgba(93,242,255,0.12)' : undefined
              }}
            >
              <div className="flex items-center">
                <span className="mr-3"><IconChart size={20} /></span>
                <div>
                  <p className="font-medium" style={{ color: theme.colors.text.primary }}>
                    View Recent Samples
                  </p>
                  <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                    Browse your recent soil samples
                  </p>
                </div>
              </div>
            </button>
          </div>
        </div>

        <div 
          className="p-6 rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <h3 className="text-lg font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
            Recent Activity
          </h3>
          <div className="space-y-3">
            {stats.recentActivity.length === 0 ? (
              <div className="text-center py-8" style={{ color: theme.colors.text.secondary }}>
                <span className="mb-2 block"><IconNote size={28} /></span>
                <p>No recent activity</p>
                <p className="text-sm">Start by creating your first sample</p>
              </div>
            ) : (
              stats.recentActivity.map((activity) => (
                <button
                  key={activity.id}
                  onClick={() => navigate(`/samples/${activity.id}`)}
                  className="w-full text-left flex items-center p-3 rounded-lg border transition-colors hover:opacity-95"
                  style={{ 
                    borderColor: theme.colors.border.primary,
                    backgroundColor: theme.colors.surface.secondary,
                    color: theme.colors.text.primary
                  }}
                >
                  <span className="mr-3">
                    {activity.type === 'sample_created' ? <IconFlask size={20} /> : 
                     activity.type === 'image_captured' ? <IconCamera size={20} /> : <IconClapper size={20} />}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
                      {activity.title}
                    </p>
                    <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                      {new Date(activity.timestamp).toLocaleString()}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Microscope Equipment */}
      <div 
        className="p-6 rounded-lg shadow-sm border"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.primary
        }}
      >
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
            Microscope Equipment
          </h3>
          {!editingEq && (
            <button
              onClick={startEditEquipment}
              className="text-sm px-3 py-1 rounded border"
              style={{
                borderColor: theme.colors.border.primary,
                color: theme.colors.text.primary,
                backgroundColor: theme.colors.surface.secondary
              }}
            >
              Edit
            </button>
          )}
        </div>
        {/* Helper note */}
        <p className="text-xs mb-1" style={{ color: theme.colors.text.secondary }}>
          These settings are stamped into new samples, slides, frames, and media to improve downstream AI analysis, aggregation, and comparisons.
        </p>
        <p className="text-xs mb-3" style={{ color: theme.colors.text.secondary }}>
          Default slide and coverslip sizes reflect our recommended standard: slide 1"×3" (1.0–1.2 mm thick); coverslip 18×18 mm (0.13–0.17 mm thick). You can change these.
        </p>

        {/* Organized summary grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Microscope</p>
            <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
              {(equipment.microscopeMake || equipment.microscopeModel) ? `${equipment.microscopeMake || ''}${equipment.microscopeMake && equipment.microscopeModel ? '/' : ''}${equipment.microscopeModel || ''}` : '—'}
            </p>
          </div>
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Camera</p>
            <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
              {(equipment.cameraMake || equipment.cameraModel) ? `${equipment.cameraMake || ''}${equipment.cameraMake && equipment.cameraModel ? '/' : ''}${equipment.cameraModel || ''}` : '—'}
            </p>
          </div>
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Computer</p>
            <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>{equipment.computer || '—'}</p>
          </div>
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Objectives</p>
            {((equipment.objectives || []).length > 0) ? (
              <div className="grid grid-cols-2 gap-2">
                {(equipment.objectives || []).map((o, idx) => (
                  <div key={idx} className="p-2 rounded border"
                       style={{ borderColor: theme.colors.border.primary, backgroundColor: 'rgba(255,255,255,0.02)' }}>
                    <div className="text-xs leading-tight" style={{ color: theme.colors.text.primary }}>
                      {(o.make || '—')}{(o.make && o.model) ? '/' : ''}{(o.model || '')} {o.type ? `(${o.type})` : ''}
                    </div>
                    <div className="mt-0.5 text-xs leading-tight" style={{ color: theme.colors.text.secondary }}>
                      {(typeof o.mag === 'number' ? `${o.mag}x` : (o.mag ? `${o.mag}` : '—'))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-sm" style={{ color: theme.colors.text.primary }}>—</span>
            )}
          </div>
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Slide Size</p>
            <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>{equipment.slideSize || DEFAULT_SLIDE_SIZE}</p>
          </div>
          <div className="p-3 rounded border" style={{ backgroundColor: theme.colors.surface.secondary, borderColor: theme.colors.border.primary }}>
            <p className="text-xs" style={{ color: theme.colors.text.secondary }}>Coverslip Size</p>
            <p className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>{equipment.coverslipSize || DEFAULT_COVERSLIP_SIZE}</p>
          </div>
        </div>
        {/* Standards indicator */}
        <div className="mt-2">
          {has40xObjective(equipment.objectives || []) ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
                  style={{ border: '1px solid rgba(124,255,133,0.35)', color: '#8ef0a0', background: 'rgba(255,255,255,0.02)' }}>
              ✓ Meets standard: 40x objective present
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
                  style={{ border: '1px solid rgba(255,209,102,0.35)', color: '#ffd166', background: 'rgba(255,255,255,0.02)' }}>
              ! Requires 40x objective (400× total mag)
            </span>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editingEq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0" style={{ backgroundColor: 'rgba(0,0,0,0.45)' }} onClick={() => setEditingEq(false)} />
          <div className="relative w-full max-w-3xl mx-4 p-6 rounded-lg border"
            style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary, boxShadow: '0 0 0 1px rgba(124,255,133,0.2), 0 0 22px rgba(93,242,255,0.12)' }}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>Edit Microscope Equipment</h4>
              <button onClick={() => setEditingEq(false)} className="text-sm px-2 py-1 rounded border"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}>Close</button>
            </div>
            <div className="space-y-3">
              {/* Microscope */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  placeholder="Microscope Make"
                  value={eqForm.microscopeMake || ''}
                  onChange={(e) => setEqForm((p) => ({ ...p, microscopeMake: e.target.value }))}
                  className="px-3 py-2 rounded border bg-transparent"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                />
                <input
                  placeholder="Microscope Model"
                  value={eqForm.microscopeModel || ''}
                  onChange={(e) => setEqForm((p) => ({ ...p, microscopeModel: e.target.value }))}
                  className="px-3 py-2 rounded border bg-transparent"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                />
              </div>
              {/* Camera */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  placeholder="Camera Make"
                  value={eqForm.cameraMake || ''}
                  onChange={(e) => setEqForm((p) => ({ ...p, cameraMake: e.target.value }))}
                  className="px-3 py-2 rounded border bg-transparent"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                />
                <input
                  placeholder="Camera Model"
                  value={eqForm.cameraModel || ''}
                  onChange={(e) => setEqForm((p) => ({ ...p, cameraModel: e.target.value }))}
                  className="px-3 py-2 rounded border bg-transparent"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                />
              </div>
              {/* Computer */}
              <div className="grid grid-cols-1 md:grid-cols-1 gap-3">
                <input
                  placeholder="Computer"
                  value={eqForm.computer || ''}
                  onChange={(e) => setEqForm((p) => ({ ...p, computer: e.target.value }))}
                  className="px-3 py-2 rounded border bg-transparent"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                />
              </div>
              <div className="space-y-2">
                {(eqForm.objectives || []).map((o, idx) => (
                  <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-3">
                    <input
                      placeholder="Objective Make/Model"
                      value={`${o.make || ''}${(o.make && o.model) ? '/' : ''}${o.model || ''}`}
                      onChange={(e) => {
                        const val = e.target.value;
                        let mk = '';
                        let mdl = '';
                        const parts = val.split('/')
                          .map(s => s.trim())
                          .filter(Boolean);
                        if (parts.length > 1) {
                          mk = parts[0];
                          mdl = parts.slice(1).join('/');
                        } else {
                          const sp = val.indexOf(' ');
                          if (sp > -1) {
                            mk = val.slice(0, sp).trim();
                            mdl = val.slice(sp + 1).trim();
                          } else {
                            mk = val.trim();
                            mdl = '';
                          }
                        }
                        setEqForm((p) => ({
                          ...p,
                          objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, make: mk, model: mdl } : x)
                        }));
                      }}
                      className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-3"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                    />
                    <input
                      placeholder="Type (e.g., Plan)"
                      value={o.type || ''}
                      onChange={(e) => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, type: e.target.value } : x) }))}
                      className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-2"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                    />
                    <input
                      placeholder="Mag (e.g., 40x)"
                      value={(o.mag as any) || ''}
                      onChange={(e) => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, mag: e.target.value } : x) }))}
                      className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-1"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                    />
                    {(eqForm.objectives || []).length > 1 && (
                      <button
                        onClick={() => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).filter((_, i) => i !== idx) }))}
                        className="text-xs px-3 py-2 rounded border md:col-span-1"
                        style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => setEqForm((p) => ({ ...p, objectives: [ ...(p.objectives || []), {} ] }))}
                    className="text-xs px-3 py-1 rounded border"
                    style={{ borderColor: 'rgba(93,242,255,0.35)', color: theme.colors.text.primary, backgroundColor: theme.colors.surface.secondary, boxShadow: '0 0 0 1px rgba(93,242,255,0.25), 0 0 14px rgba(93,242,255,0.12)' }}
                  >
                    Add Objective
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <input
                    placeholder="Slide size (e.g., 25×75 mm)"
                    value={eqForm.slideSize || ''}
                    onChange={(e) => setEqForm((p) => ({ ...p, slideSize: e.target.value }))}
                    className="px-3 py-2 rounded border bg-transparent"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                  />
                  <input
                    placeholder="Coverslip size (e.g., 18×18 mm)"
                    value={eqForm.coverslipSize || ''}
                    onChange={(e) => setEqForm((p) => ({ ...p, coverslipSize: e.target.value }))}
                    className="px-3 py-2 rounded border bg-transparent"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                  />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setEditingEq(false)}
                  className="text-sm px-3 py-1 rounded border"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                >
                  Cancel
                </button>
                <button
                  onClick={saveEquipment}
                  className="text-sm px-3 py-1 rounded border"
                  disabled={!isValidEq}
                  style={{ borderColor: 'rgba(124,255,133,0.35)', color: theme.colors.text.primary, backgroundColor: isValidEq ? theme.colors.surface.secondary : 'transparent', opacity: isValidEq ? 1 : 0.6 }}
                >
                  Save
                </button>
              </div>
              {!isValidEq && (
                <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                  Provide make or model for both microscope and camera, and include a 40x objective to meet the 400× standard.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* System Status */}
      <div 
        className="p-6 rounded-lg shadow-sm border"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.primary
        }}
      >
        <h3 className="text-lg font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
          System Status
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3 rounded-lg border"
               style={{ backgroundColor: theme.colors.surface.secondary, borderColor: 'rgba(93,242,255,0.15)' }}>
            <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Camera Connection</span>
            <StatusChip label="Disconnected" tone="bad" />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border"
               style={{ backgroundColor: theme.colors.surface.secondary, borderColor: 'rgba(124,255,133,0.15)' }}>
            <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Database</span>
            <StatusChip label="Connected" tone="good" />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border"
               style={{ backgroundColor: theme.colors.surface.secondary, borderColor: 'rgba(124,255,133,0.15)' }}>
            <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Storage</span>
            <StatusChip label="Available" tone="good" />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border"
               style={{ backgroundColor: theme.colors.surface.secondary, borderColor: 'rgba(255,209,102,0.15)' }}>
            <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Sync Status</span>
            <StatusChip label="Offline" tone="warn" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard; 