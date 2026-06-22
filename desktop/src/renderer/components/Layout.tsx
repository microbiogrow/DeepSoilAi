import React, { useState, useId, useMemo, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useSyncContext } from '../contexts/SyncContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import VersionDisplay from './common/VersionDisplay';
import AboutDialog from './AboutDialog';
import UpdateNotification from './common/UpdateNotification';
import SyncNotifications from './SyncNotifications';
import mbgLogo from '../assets/images/MBG_vector.svg';
import { getSupabase } from '../services/supabase';

/**
 * Compact sync status widget for the sidebar
 */
const SyncStatusWidget: React.FC<{
  syncState: import('../contexts/SyncContext').SyncState;
  syncActions: import('../contexts/SyncContext').SyncActions;
  isCollapsed: boolean;
  theme: any;
}> = ({ syncState, syncActions, isCollapsed, theme }) => {
  const { cloudStatus, phase, lastSyncedAt, outbox } = syncState;

  const statusConfig: Record<string, { dot: string; glow: string; label: string }> = {
    connected: { dot: '#4ade80', glow: 'rgba(74,222,128,0.4)', label: 'Connected' },
    checking: { dot: '#fbbf24', glow: 'rgba(251,191,36,0.4)', label: 'Checking...' },
    offline: { dot: '#f87171', glow: 'rgba(248,113,113,0.4)', label: 'Offline' },
    'auth-error': { dot: '#fb923c', glow: 'rgba(251,146,60,0.4)', label: 'Auth Required' },
  };

  const s = statusConfig[cloudStatus] || statusConfig.offline;
  const isSyncing = phase === 'pulling' || phase === 'pushing';
  const totalOutbox = outbox.pending + outbox.errors + outbox.conflicts;

  const formatLastSync = (iso: string | null) => {
    if (!iso) return 'Never';
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60_000) return 'Just now';
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    return new Date(iso).toLocaleDateString();
  };

  if (isCollapsed) {
    return (
      <div className="mb-3 flex justify-center">
        <button
          onClick={() => syncActions.syncNow()}
          disabled={isSyncing}
          className="relative p-2 rounded-lg transition-all hover:opacity-80"
          style={{ backgroundColor: theme.colors.surface.secondary }}
          title={`Cloud: ${s.label}${isSyncing ? ' (syncing...)' : ''} — Click to sync`}
        >
          <span
            className="block w-2.5 h-2.5 rounded-full"
            style={{
              backgroundColor: s.dot,
              boxShadow: `0 0 6px ${s.glow}`,
              animation: isSyncing ? 'pulse 1.5s ease-in-out infinite' : undefined,
            }}
          />
          {totalOutbox > 0 && (
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center"
              style={{ backgroundColor: '#f87171', color: '#fff' }}
            >
              {totalOutbox > 9 ? '9+' : totalOutbox}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      className="mb-3 p-2.5 rounded-xl border transition-all"
      style={{
        backgroundColor: theme.colors.surface.secondary,
        borderColor: theme.colors.border.primary,
      }}
    >
      {/* Top row: status + sync button */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <span
            className="block w-2 h-2 rounded-full flex-shrink-0"
            style={{
              backgroundColor: s.dot,
              boxShadow: `0 0 6px ${s.glow}`,
              animation: isSyncing ? 'pulse 1.5s ease-in-out infinite' : undefined,
            }}
          />
          <span className="text-xs font-medium" style={{ color: theme.colors.text.primary }}>
            {isSyncing ? (phase === 'pulling' ? 'Pulling...' : 'Pushing...') : s.label}
          </span>
        </div>
        <button
          onClick={() => syncActions.syncNow()}
          disabled={isSyncing}
          className="px-2 py-0.5 rounded text-[10px] font-medium transition-all hover:opacity-80 disabled:opacity-40"
          style={{
            background: isSyncing
              ? theme.colors.surface.primary
              : 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
            color: isSyncing ? theme.colors.text.secondary : '#0a0e14',
          }}
          title="Sync now"
        >
          {isSyncing ? '⏳' : '↻'} Sync
        </button>
      </div>

      {/* Bottom row: last synced + outbox badge */}
      <div className="flex items-center justify-between">
        <span className="text-[10px]" style={{ color: theme.colors.text.tertiary }}>
          {formatLastSync(lastSyncedAt)}
        </span>
        {totalOutbox > 0 && (
          <span
            className="px-1.5 py-0.5 rounded-full text-[9px] font-medium"
            style={{
              backgroundColor: outbox.conflicts > 0 ? 'rgba(248,113,113,0.15)' : 'rgba(251,191,36,0.15)',
              color: outbox.conflicts > 0 ? '#f87171' : '#fbbf24',
            }}
          >
            {outbox.pending > 0 && `${outbox.pending} pending`}
            {outbox.errors > 0 && ` ${outbox.errors} err`}
            {outbox.conflicts > 0 && ` ${outbox.conflicts} conflict`}
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * Main layout component that provides the application structure
 * Includes collapsible navigation sidebar and main content area
 */
interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const { theme, themeName, toggleTheme } = useTheme();
  const { state: syncState, actions: syncActions } = useSyncContext();
  const { state: workspace, actions: workspaceActions } = useWorkspace();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [apiKeyPresent, setApiKeyPresent] = useState<boolean>(false);
  const [farmDropdownOpen, setFarmDropdownOpen] = useState(false);

  useEffect(() => {
    // Subscribe to auth state for instant updates
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    const unsubscribe = anyWindow?.electronAPI?.onAuthState?.((info: { status: 'signed-in'|'signed-out'; email?: string|null; token?: string|null }) => {
      try {
        if (info.status === 'signed-in') {
          if (info.email) setUserEmail(info.email);
          else if (info.token) {
            anyWindow?.electronAPI?.getSupabaseUser?.(info.token).then((res: any) => {
              if (res?.ok && res.user) setUserEmail(res.user.email || null);
            }).catch(() => {});
          } else {
            const supabase = getSupabase();
            supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email || null)).catch(() => {});
          }
        } else {
          setUserEmail(null);
          // Check if API key is still present for display
          anyWindow?.electronAPI?.getApiKeyPresent?.().then((r: any) => {
            setApiKeyPresent(Boolean(r?.keyPresent));
          }).catch(() => {});
        }
      } catch {}
    });

    const refreshUser = async () => {
      try {
        // Check API key presence for display purposes
        try {
          const keyCheck = await anyWindow?.electronAPI?.getApiKeyPresent?.();
          setApiKeyPresent(Boolean(keyCheck?.keyPresent));
        } catch {}
        const supabase = getSupabase();
        const r = await anyWindow?.electronAPI?.getAuthToken?.();
        const token = r?.token || '';
        if (token) {
          const res = await anyWindow?.electronAPI?.getSupabaseUser?.(token);
          if (res?.ok && res.user) setUserEmail(res.user.email || null);
          else {
            const { data } = await supabase.auth.getUser(token);
            setUserEmail(data.user?.email || null);
          }
        } else {
          // Fallback to client session if available
          const { data } = await supabase.auth.getUser();
          setUserEmail(data.user?.email || null);
        }
      } catch {
        setUserEmail(null);
      }
    };
    // Initial load and periodic refresh to catch post-login token
    refreshUser();
    const timer = setInterval(refreshUser, 2000);
    return () => { clearInterval(timer); anyWindow?.electronAPI?.removeAllListeners?.('auth:state'); };
  }, []);

  // Glowing gradient defs for bioluminescent feel
  const useGlowDefs = (c1: string, c2: string) => {
    const rawId = useId();
    const uid = useMemo(() => String(rawId).replace(/[:]/g, '-'), [rawId]);
    const gradId = `nav-grad-${uid}`;
    const filterId = `nav-glow-${uid}`;
    const Defs = (
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    );
    return { gradId, filterId, Defs };
  };

  // Minimal, sleek SVG icons with subtle bioluminescent gradient
  const IconDashboard: React.FC<{ active?: boolean }> = ({ active }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#7cff85', '#5df2ff');
    const stroke = active ? `url(#${gradId})` : '#7cff85';
    const f = active ? `url(#${filterId})` : undefined;
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {active && Defs}
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </svg>
    );
  };

  const IconCamera: React.FC<{ active?: boolean }> = ({ active }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#5df2ff', '#a78bfa');
    const stroke = active ? `url(#${gradId})` : theme.colors.text.secondary;
    const f = active ? `url(#${filterId})` : undefined;
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {active && Defs}
        <rect x="2.5" y="6" width="19" height="14" rx="3" />
        <path d="M8 6l2-2h4l2 2" />
        <circle cx="12" cy="13" r="4" />
        <path d="M12 9l-2 2 2 2 2-2-2-2z" />
      </svg>
    );
  };

  const IconSamples: React.FC<{ active?: boolean }> = ({ active }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ff6bb5', '#c77dff');
    const stroke = active ? `url(#${gradId})` : '#c77dff';
    const f = active ? `url(#${filterId})` : undefined;
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {active && Defs}
        <polygon points="12 2 19 6 19 14 12 22 5 14 5 6" />
        <circle cx="12" cy="12" r="2.5" />
      </svg>
    );
  };

  const IconSettings: React.FC<{ active?: boolean }> = ({ active }) => {
    const { gradId, filterId, Defs } = useGlowDefs('#ffa94d', '#ff6b35');
    const stroke = active ? `url(#${gradId})` : '#ffa94d';
    const f = active ? `url(#${filterId})` : undefined;
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {active && Defs}
        <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
        <path d="M19.4 15a7.9 7.9 0 0 0 .1-1 7.9 7.9 0 0 0-.1-1l2-1.5-2.2-3.8-2.3 1a7.6 7.6 0 0 0-1.7-1l-.3-2.5h-4.4l-.3 2.5a7.6 7.6 0 0 0-1.7 1l-2.3-1-2.2 3.8 2 1.5a7.9 7.9 0 0 0-.1 1 7.9 7.9 0 0 0 .1 1l-2 1.5 2.2 3.8 2.3-1c.5.4 1.1.8 1.7 1l.3 2.5h4.4l.3-2.5c.6-.2 1.2-.6 1.7-1l2.3 1 2.2-3.8-2-1.5z" />
      </svg>
    );
  };
  const IconSun: React.FC = () => {
    const { gradId, filterId, Defs } = useGlowDefs('#ffd166', '#ff6b6b');
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.5M12 19v2.5M4.5 4.5l1.8 1.8M17.7 17.7l1.8 1.8M2.5 12h2.5M19 12h2.5M4.5 19.5l1.8-1.8M17.7 6.3l1.8-1.8" />
      </svg>
    );
  };
  const IconMoon: React.FC = () => {
    const { gradId, filterId, Defs } = useGlowDefs('#7aa2ff', '#a78bfa');
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        {Defs}
        <path d="M20 15.5A8.5 8.5 0 119 4a7 7 0 0011 11.5z" />
      </svg>
    );
  };

  /**
   * Navigation items for the sidebar
   * Each item has a path, label, and icon (to be added later)
   */
  const navigationItems = [
    { path: '/', label: 'Dashboard', Icon: IconDashboard },
    { path: '/samples', label: 'Samples', Icon: IconSamples },
    { path: '/lab-queue', label: 'Lab Queue', Icon: IconSamples }, // TODO: add microscope icon
    { path: '/workspace', label: 'Workspace', Icon: IconSettings },
    { path: '/settings', label: 'Settings', Icon: IconSettings },
    { path: '/monitoring', label: 'Monitoring', Icon: IconDashboard },
  ];

  return (
    <div 
      className="flex h-screen"
      style={{ 
        backgroundColor: theme.colors.background.primary,
        color: theme.colors.text.primary 
      }}
      data-theme={themeName}
    >
      {/* Collapsible Sidebar Navigation */}
      <div 
        className={`${isCollapsed ? 'w-16' : 'w-64'} shadow-lg transition-all duration-300 ease-in-out relative`}
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        {/* Sidebar Content */}
        <div className={`${isCollapsed ? 'p-2' : 'p-4'} h-full flex flex-col`}>
          {/* Header Section */}
          <div className={`flex flex-col ${isCollapsed ? 'items-center mb-4' : 'mb-6'}`}>
            <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} w-full`}>
              {!isCollapsed && (
                <div className="flex items-center gap-3">
                  <div
                    className="h-8 w-[64px] flex-shrink-0 rounded overflow-hidden"
                    style={{ boxShadow: '0 1px 1px rgba(0,0,0,0.35)' }}
                  >
                    <img
                      src={mbgLogo}
                      alt="MBG AI Logo"
                      className="h-full w-full object-contain"
                      style={{ filter: themeName === 'dark' ? 'invert(1)' : 'none' }}
                    />
                  </div>
                  <h1 
                    className="text-xl font-bold truncate"
                    style={{ color: theme.colors.text.primary }}
                  >
                    DeepSoilAI
                  </h1>
                </div>
              )}
            
              {/* Collapse Toggle Button */}
              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-2 rounded-lg transition-colors hover:opacity-80 flex-shrink-0"
                style={{ 
                  backgroundColor: theme.colors.surface.secondary,
                  color: theme.colors.text.primary 
                }}
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {isCollapsed ? '▶️' : '◀️'}
              </button>
            </div>
            
            {!isCollapsed && (
              <p 
                className="text-xs italic mt-1 ml-1"
                style={{ color: theme.colors.text.tertiary, opacity: 0.7 }}
              >
                Put some Know in your Grow!
              </p>
            )}
            {!isCollapsed && (
              <div className="mt-2 ml-1 text-xs" style={{ color: theme.colors.text.secondary }}>
                Account: <span className="font-medium" style={{ color: theme.colors.text.primary }}>{userEmail ? userEmail : (apiKeyPresent ? 'API Key mode' : 'Not signed in')}</span>
              </div>
            )}
          </div>

          {/* Cloud Sync Status Indicator */}
          <SyncStatusWidget
            syncState={syncState}
            syncActions={syncActions}
            isCollapsed={isCollapsed}
            theme={theme}
          />

          {/* Farm/Workspace Switcher */}
          {!isCollapsed && workspace.organizations.length > 0 && (
            <div className="mb-3 relative">
              <button
                onClick={() => setFarmDropdownOpen(!farmDropdownOpen)}
                className="w-full p-2.5 rounded-xl border transition-all text-left flex items-center justify-between"
                style={{
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary,
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm flex-shrink-0">🌱</span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate" style={{ color: theme.colors.text.primary }}>
                      {workspace.activeFarm?.name || 'Select Farm'}
                    </div>
                    {workspace.activeOrg && (
                      <div className="text-[10px] truncate" style={{ color: theme.colors.text.tertiary }}>
                        {workspace.activeOrg.name}
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-[10px] flex-shrink-0" style={{ color: theme.colors.text.tertiary }}>
                  {farmDropdownOpen ? '▲' : '▼'}
                </span>
              </button>

              {/* Dropdown */}
              {farmDropdownOpen && (
                <div
                  className="absolute left-0 right-0 mt-1 rounded-xl border shadow-lg z-50 max-h-60 overflow-y-auto"
                  style={{
                    backgroundColor: theme.colors.surface.primary,
                    borderColor: theme.colors.border.primary,
                  }}
                >
                  {workspace.organizations.map(org => (
                    <div key={org.id}>
                      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.colors.text.tertiary }}>
                        {org.name}
                      </div>
                      {org.farms.map(farm => {
                        const isActive = workspace.activeFarm?.id === farm.id && workspace.activeOrg?.id === org.id;
                        return (
                          <button
                            key={farm.id}
                            onClick={() => {
                              workspaceActions.setActiveFarm(org.id, farm.id);
                              setFarmDropdownOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 flex items-center justify-between transition-colors hover:opacity-80"
                            style={{
                              backgroundColor: isActive ? theme.colors.surface.secondary : 'transparent',
                              color: theme.colors.text.primary,
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                                style={{ backgroundColor: isActive ? '#4ade80' : theme.colors.text.tertiary }}
                              />
                              <span className="text-xs">{farm.name}</span>
                            </div>
                            {(farm.pending_samples ?? 0) > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-medium"
                                style={{ backgroundColor: 'rgba(93,242,255,0.15)', color: '#5df2ff' }}
                              >
                                {farm.pending_samples} incoming
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {/* Link to full workspace page */}
                  <Link
                    to="/workspace"
                    onClick={() => setFarmDropdownOpen(false)}
                    className="block px-3 py-2 text-[10px] text-center border-t transition-colors hover:opacity-80"
                    style={{
                      color: '#5df2ff',
                      borderColor: theme.colors.border.primary,
                    }}
                  >
                    Manage Workspace →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Collapsed farm indicator */}
          {isCollapsed && workspace.activeFarm && (
            <div className="mb-3 flex justify-center">
              <button
                title={`${workspace.activeFarm.name} (${workspace.activeOrg?.name || ''})`}
                className="p-2 rounded-lg transition-all hover:opacity-80"
                style={{ backgroundColor: theme.colors.surface.secondary }}
                onClick={() => setIsCollapsed(false)}
              >
                <span className="text-sm">🌱</span>
              </button>
            </div>
          )}
          
          {/* Navigation Menu */}
          <nav className="space-y-2 flex-1">
            {navigationItems.map((item) => {
              const isActive = location.pathname === item.path;
              const isHovered = hoveredNav === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`group relative flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'px-3 py-2'} rounded-xl border transition-all duration-200 hover:ring-1 hover:ring-[var(--color-primary)] ${
                    isActive ? 'shadow-md' : ''
                  }`}
                  style={{
                    backgroundColor: isActive ? theme.colors.surface.secondary : 'transparent',
                    color: isActive ? theme.colors.text.primary : theme.colors.text.secondary,
                    borderColor: theme.colors.border.primary,
                  }}
                  onMouseEnter={() => setHoveredNav(item.path)}
                  onMouseLeave={() => setHoveredNav(null)}
                  title={isCollapsed ? item.label : undefined}
                >
                  {/* Left-edge glow accent for active tab */}
                  {isActive && (
                    <span
                      className="nav-accent absolute left-0 top-0 bottom-0 w-1 rounded-l-xl"
                      style={{ 
                        background: 'linear-gradient(to bottom, rgba(93,242,255,0), rgba(93,242,255,0.8), rgba(93,242,255,0))',
                        boxShadow: '0 0 10px rgba(93,242,255,0.5)'
                      }}
                      aria-hidden
                    />
                  )}
                  <span className={`text-lg ${isCollapsed ? '' : 'mr-3'} flex-shrink-0`}>
                    <item.Icon active={isActive || isHovered} />
                  </span>
                  {!isCollapsed && <span className="font-medium truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Section */}
          <div className={`mt-auto ${isCollapsed ? 'flex flex-col items-center space-y-2' : 'space-y-2'}`}>
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg transition-colors hover:opacity-80 ${isCollapsed ? 'w-full' : ''}`}
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary 
              }}
              title={`Switch to ${themeName === 'dark' ? 'light' : 'dark'} theme`}
            >
              <span className="inline-flex items-center">
                {themeName === 'dark' ? <IconSun /> : <IconMoon />}
              </span>
            </button>

            {/* About Button */}
            <button
              onClick={() => setIsAboutDialogOpen(true)}
              className={`p-2 rounded-lg transition-colors hover:opacity-80 ${isCollapsed ? 'w-full' : ''}`}
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary 
              }}
              title="About DeepSoilAI Desktop"
            >
              {isCollapsed ? 'ℹ️' : 'About'}
            </button>
            
            {/* App Version */}
            {!isCollapsed && (
              <div style={{ color: theme.colors.text.tertiary }}>
                <VersionDisplay />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area - Optimized for camera display */}
      <div 
        className="flex-1 overflow-auto flex flex-col"
        style={{ backgroundColor: theme.colors.background.secondary }}
      >
        <div className="p-4 flex-1 overflow-auto max-w-full h-full" style={{ maxHeight: 'calc(100vh - 20px)' }}>
          {children}
        </div>
      </div>

      {/* About Dialog */}
      <AboutDialog 
        isOpen={isAboutDialogOpen} 
        onClose={() => setIsAboutDialogOpen(false)} 
      />
      
      {/* Update Notification */}
      <UpdateNotification />
      
      {/* Sync Notifications (Account Switch, Quota Exceeded) */}
      <SyncNotifications />
    </div>
  );
};

export default Layout; 