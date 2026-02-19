import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Camera from './pages/Camera';
import Samples from './pages/Samples';
import Slides from './pages/Slides';
import Settings from './pages/Settings';
import SampleDetail from './pages/SampleDetail';
import Phase2Diagnostics from './components/Phase2Diagnostics';
import SyncTest from './pages/SyncTest';
import Login from './pages/Login';
import Monitoring from './pages/Monitoring';
import Workspace from './pages/Workspace';
import LabQueue from './pages/LabQueue';
import { startHeartbeat, stopHeartbeat } from './services/heartbeatService';
import { useSyncService } from './hooks/useSyncService';

/**
 * Main application component
 * This component sets up the routing and main application structure
 */
const App: React.FC = () => {
  const [authToken, setAuthToken] = useState<string | null>(typeof window !== 'undefined' ? window.sessionStorage.getItem('authToken') : null);
  
  // Initialize sync service (handles auto-sync when authenticated)
  const [syncState] = useSyncService();
  
  // Log sync status for monitoring
  useEffect(() => {
    if (syncState.cloudStatus === 'connected' && syncState.lastSyncedAt) {
      console.log('[App] Sync status:', syncState.phase, '| Last sync:', syncState.lastSyncedAt);
    }
  }, [syncState.phase, syncState.lastSyncedAt, syncState.cloudStatus]);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    // Subscribe to auth state broadcasts for reactive routing
    anyWindow?.electronAPI?.onAuthState?.((info: { status: 'signed-in'|'signed-out'; token?: string|null }) => {
      try {
        if (info.status === 'signed-in') setAuthToken(info.token || window.sessionStorage.getItem('authToken'));
        else setAuthToken(null);
      } catch {}
    });
    // Recover token from main process on mount to avoid unexpected redirects
    anyWindow?.electronAPI?.getAuthToken?.().then((r: { token?: string|null }) => {
      const t = r?.token || null;
      if (t) {
        try { window.sessionStorage.setItem('authToken', t); } catch {}
        setAuthToken(t);
      }
    }).catch(() => {});
  }, []);

  // Initialize lab context and heartbeat when authenticated
  useEffect(() => {
    if (!authToken) {
      // Stop heartbeat when signed out
      stopHeartbeat();
      return;
    }

    // Fetch user's labs and start heartbeat
    const initializeLabContext = async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyWindow: any = window as any;

        // Fetch user's labs
        const labsResponse = await anyWindow?.electronAPI?.apiFetch?.('/labs');
        if (!labsResponse?.ok || !labsResponse?.body) {
          console.warn('[App] Failed to fetch labs:', labsResponse);
          return;
        }

        const labsData = labsResponse.body;
        
        // Backend returns { owned: [...], operated: [...] }
        const ownedLabs = Array.isArray(labsData.owned) ? labsData.owned : [];
        
        if (ownedLabs.length === 0) {
          console.warn('[App] No owned lab found for user');
          return;
        }

        const ownedLab = ownedLabs[0];

        console.log('[App] Setting active lab:', ownedLab.id, ownedLab.name);

        // Set active lab in main process
        await anyWindow?.electronAPI?.setActiveLab?.(ownedLab.id);

        // Start heartbeat service
        startHeartbeat(ownedLab.id);

      } catch (err) {
        console.error('[App] Failed to initialize lab context:', err);
      }
    };

    initializeLabContext();
  }, [authToken]);

  const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
    const loc = useLocation();
    if (!authToken) {
      return <Navigate to="/login" replace state={{ from: loc }} />;
    }
    return children;
  };
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/camera" element={<RequireAuth><Camera /></RequireAuth>} />
        <Route path="/samples" element={<RequireAuth><Samples /></RequireAuth>} />
        <Route path="/samples/:sampleId" element={<RequireAuth><SampleDetail /></RequireAuth>} />
        <Route path="/slides/:sampleId" element={<RequireAuth><Slides /></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="/phase2-diagnostics" element={<RequireAuth><Phase2Diagnostics /></RequireAuth>} />
        <Route path="/sync-test" element={<RequireAuth><SyncTest /></RequireAuth>} />
        <Route path="/monitoring" element={<RequireAuth><Monitoring /></RequireAuth>} />
        <Route path="/workspace" element={<RequireAuth><Workspace /></RequireAuth>} />
        <Route path="/lab-queue" element={<RequireAuth><LabQueue /></RequireAuth>} />
        <Route path="/login" element={<Login />} />
        {/* Fallback route - redirect any unknown routes to dashboard */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

export default App; 