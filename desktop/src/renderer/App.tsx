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
import ApiKeySetup from './pages/ApiKeySetup';
import MonitoringWorkflow from './pages/MonitoringWorkflow';
import Workspace from './pages/Workspace';
import LabQueue from './pages/LabQueue';
import { startHeartbeat, stopHeartbeat } from './services/heartbeatService';
import { resolveApiKeyIdentity, getApiKeyIdentity, getActiveLabId, clearApiKeyIdentity } from './services/apiKeyIdentity';

/**
 * Main application component.
 * Auth is API-key based. No JWT, no Supabase client, no OAuth.
 * Entry point: /setup if no key, / (dashboard) if key is configured.
 */
const App: React.FC = () => {
  const [apiKeyReady, setApiKeyReady] = useState<boolean>(false);
  const [checkingKey, setCheckingKey] = useState<boolean>(true);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;

    // Check if API key is present on mount
    (async () => {
      try {
        const r = await anyWindow?.electronAPI?.getApiKeyPresent?.();
        if (r?.keyPresent) {
          // Resolve identity from existing key
          const identity = await resolveApiKeyIdentity();
          if (identity) {
            setApiKeyReady(true);
          }
        }
      } catch { /* ignore */ }
      setCheckingKey(false);
    })();

    // Listen for API key state changes from main process
    const unsub = anyWindow?.electronAPI?.onApiKeyState?.((info: { status: string; identity?: any }) => {
      if (info.status === 'resolved' || info.status === 'applied') {
        setApiKeyReady(true);
      } else if (info.status === 'cleared') {
        setApiKeyReady(false);
        clearApiKeyIdentity();
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Initialize lab context when API key identity is available
  useEffect(() => {
    if (!apiKeyReady) {
      stopHeartbeat();
      return;
    }

    const initLab = async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const anyWindow: any = window as any;
        const identity = getApiKeyIdentity();
        const labId = getActiveLabId();

        if (labId) {
          await anyWindow?.electronAPI?.setActiveLab?.(labId);
          console.log('[App] Active lab set from API key identity:', labId);
          startHeartbeat(labId);
        } else if (identity?.userId) {
          // Try fetching labs from backend via API key
          const labsResp = await anyWindow?.electronAPI?.apiFetch?.('/api/labs/mine', { method: 'GET' });
          if (labsResp?.ok && labsResp?.body) {
            const owned = Array.isArray(labsResp.body.owned) ? labsResp.body.owned : [];
            if (owned.length > 0) {
              const labId = owned[0].id;
              await anyWindow?.electronAPI?.setActiveLab?.(labId);
              console.log('[App] Active lab set from /api/labs/mine:', labId, owned[0].name);
              startHeartbeat(labId);
            }
          }
        }
      } catch (err) {
        console.warn('[App] Failed to initialize lab context:', err);
      }
    };

    initLab();
  }, [apiKeyReady]);

  const RequireApiKey: React.FC<{ children: React.ReactElement }> = ({ children }) => {
    const loc = useLocation();
    if (checkingKey) {
      return <div className="flex items-center justify-center h-screen"><div className="text-sm text-gray-400">Checking API key...</div></div>;
    }
    // The IPC `apikey:state` event is async — it may arrive after the
    // ApiKeySetup page calls navigate().  Fall back to localStorage cached
    // identity so we don't bounce back to /setup during that window.
    const hasCachedIdentity = (() => {
      try {
        const raw = window.localStorage.getItem('apiKeyIdentity');
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        // 5-minute freshness window matches apiKeyIdentity.ts cache
        return Date.now() - new Date(parsed.resolvedAt).getTime() < 5 * 60 * 1000;
      } catch {
        return false;
      }
    })();
    if (!apiKeyReady && !hasCachedIdentity) {
      return <Navigate to="/setup" replace state={{ from: loc }} />;
    }
    return children;
  };
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<RequireApiKey><Dashboard /></RequireApiKey>} />
        <Route path="/dashboard" element={<RequireApiKey><Dashboard /></RequireApiKey>} />
        <Route path="/camera" element={<RequireApiKey><Camera /></RequireApiKey>} />
        <Route path="/samples" element={<RequireApiKey><Samples /></RequireApiKey>} />
        <Route path="/samples/:sampleId" element={<RequireApiKey><SampleDetail /></RequireApiKey>} />
        <Route path="/slides/:sampleId" element={<RequireApiKey><Slides /></RequireApiKey>} />
        <Route path="/settings" element={<RequireApiKey><Settings /></RequireApiKey>} />
        <Route path="/phase2-diagnostics" element={<RequireApiKey><Phase2Diagnostics /></RequireApiKey>} />
        <Route path="/sync-test" element={<RequireApiKey><SyncTest /></RequireApiKey>} />
        <Route path="/monitoring" element={<RequireApiKey><MonitoringWorkflow /></RequireApiKey>} />
        <Route path="/workspace" element={<RequireApiKey><Workspace /></RequireApiKey>} />
        <Route path="/lab-queue" element={<RequireApiKey><LabQueue /></RequireApiKey>} />
        {/* Setup page replaces old Login — no auth gate needed */}
        <Route path="/setup" element={<ApiKeySetup />} />
        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

export default App; 