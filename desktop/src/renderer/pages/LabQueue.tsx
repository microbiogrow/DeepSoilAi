/**
 * Lab Queue — Sample Processing Queue for Lab Operators
 * 
 * This view shows samples that need processing by the active lab.
 * Operators can:
 * - Claim samples from connected clients
 * - Link samples via code
 * - View incoming samples (lab_status=pending)
 * - Track in-progress work (lab_status=in_progress)
 * - Complete samples (lab_status=complete)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { useWorkspace } from '../contexts/WorkspaceContext';

interface Sample {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  location?: string;
  collection_date: string;
  sample_type: string;
  status?: string;
  lab_status?: 'pending' | 'in_progress' | 'complete';
  processing_lab_id?: string | null;
  farm_id?: string | null;
  organization_id?: string | null;
  created_at: string;
  updated_at: string;
  // Client info (if available from cloud)
  client_name?: string;
  client_email?: string;
  farm_name?: string;
  profiles?: {
    email?: string;
    display_name?: string;
  } | null;
}

const LabQueue: React.FC = () => {
  const { theme } = useTheme();
  const { state: workspace } = useWorkspace();
  const navigate = useNavigate();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [labId, setLabId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'in_progress' | 'complete'>('pending');

  const resolveFarmName = useCallback((farmId?: string | null) => {
    if (!farmId) return undefined;
    for (const org of workspace.organizations) {
      const match = org.farms.find(f => f.id === farmId);
      if (match) return match.name;
    }
    return undefined;
  }, [workspace.organizations]);

  const mapCloudSample = useCallback((sample: any): Sample => ({
    id: sample.id,
    user_id: sample.user_id,
    name: sample.name,
    description: sample.description,
    location: sample.location,
    collection_date: sample.collection_date || sample.created_at || new Date().toISOString(),
    sample_type: sample.sample_type || 'soil',
    status: sample.status,
    lab_status: sample.lab_status || 'pending',
    processing_lab_id: sample.processing_lab_id,
    farm_id: sample.farm_id,
    organization_id: sample.organization_id,
    created_at: sample.created_at || sample.collection_date || new Date().toISOString(),
    updated_at: sample.updated_at || sample.created_at || sample.collection_date || new Date().toISOString(),
    client_name: sample.client_name || sample.profiles?.display_name || sample.profiles?.email,
    client_email: sample.client_email || sample.profiles?.email,
    farm_name: sample.farm_name || resolveFarmName(sample.farm_id) || undefined,
    profiles: sample.profiles || null,
  }), [resolveFarmName]);

  // Load active lab ID on mount and when workspace context changes
  useEffect(() => {
    (async () => {
      if (workspace.labId) {
        setLabId(workspace.labId);
        return;
      }
      const persistedLabId = window.localStorage.getItem('workspace:labId');
      if (persistedLabId) {
        setLabId(persistedLabId);
        return;
      }
      try {
        const result = await window.electronAPI.getActiveLab();
        if (result?.ok && result?.labId) {
          setLabId(result.labId);
        }
      } catch (err) {
        console.warn('Failed to get active lab:', err);
      }
    })();
  }, [workspace.labId]);

  // Load samples for the lab (cloud first, local fallback)
  useEffect(() => {
    loadSamples();
  }, [labId, activeFilter]);

  const loadSamples = async () => {
    try {
      setLoading(true);
      setError(null);
      if (labId) {
        const params = new URLSearchParams();
        if (activeFilter !== 'all') params.set('status', activeFilter);
        params.set('limit', '100');
        const result = await window.electronAPI.apiFetch(`/api/labs/${labId}/sample-queue?${params.toString()}`);
        if (result?.ok && result?.body) {
          const remoteSamples = result.body.samples || result.body.data || [];
          if (Array.isArray(remoteSamples)) {
            setSamples(remoteSamples.map(mapCloudSample));
            return;
          }
        } else if (result && !result.ok) {
          console.warn('Cloud lab queue fetch failed', result.status, result.error || result.body);
        }
      }

      const userId = (await window.electronAPI.getAuthUserId())?.userId;
      if (!userId) {
        console.warn('LabQueue: identity not ready — skipping local sample merge');
        return;
      }
      const allSamples = await window.electronAPI.getSamples(userId);

      const labSamples = allSamples
        .filter((s: Sample) => {
          if (labId) {
            if (s.processing_lab_id === labId) return true;
            if (!s.processing_lab_id && s.lab_status === 'pending') return true;
            return false;
          }
          return s.lab_status === 'pending' || !!s.processing_lab_id;
        })
        .map((s: Sample) => ({
          ...s,
          farm_name: s.farm_name || resolveFarmName(s.farm_id),
        }));

      let filtered = labSamples;
      if (activeFilter !== 'all') {
        filtered = labSamples.filter((s: Sample) => s.lab_status === activeFilter);
      }

      setSamples(filtered);
    } catch (err) {
      setError('Failed to load lab queue');
      console.error('Error loading lab queue:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimSample = async (sampleId: string) => {
    try {
      setError(null);
      if (!labId) {
        setError('Select an active lab in Workspace before claiming samples');
        return;
      }
      const result = await window.electronAPI.claimSample(sampleId);
      if (!result.ok) {
        if (result.status === 409) {
          setError('Sample already claimed by another lab');
        } else if (result.status === 403) {
          setError('Not authorized to claim this sample');
        } else {
          setError(result.error || 'Failed to claim sample');
        }
        return;
      }
      const claimedSample = result.sample;
      if (claimedSample) {
        await window.electronAPI.updateSample(sampleId, {
          processing_lab_id: labId,
          lab_status: 'in_progress',
          lab_received_at: new Date().toISOString(),
        });
      }
      // Reload queue
      loadSamples();
    } catch (err) {
      setError('Failed to claim sample');
      console.error('Error claiming sample:', err);
    }
  };

  const handleStatusTransition = async (sampleId: string, newStatus: 'in_progress' | 'complete') => {
    try {
      setError(null);
      if (labId) {
        const result = await window.electronAPI.apiFetch(`/api/labs/${labId}/samples/${sampleId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ labStatus: newStatus })
        });
        if (!result?.ok) {
          const serverMessage = typeof result?.body === 'object'
            ? (result.body.message || result.body.error)
            : result?.error;
          setError(serverMessage || 'Failed to update sample status');
          return;
        }
      }
      const updates: Record<string, any> = { lab_status: newStatus };
      if (newStatus === 'complete') {
        updates.lab_completed_at = new Date().toISOString();
      }
      await window.electronAPI.updateSample(sampleId, updates);
      loadSamples();
    } catch (err) {
      setError('Failed to update sample status');
      console.error('Error updating sample status:', err);
    }
  };

  const getLabStatusBadge = (status?: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      pending: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Pending' },
      in_progress: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'In Progress' },
      complete: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Complete' },
    };
    return map[status || 'pending'] || map.pending;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold" style={{ color: theme.colors.text.primary }}>
              Lab Queue
            </h1>
            <span className="px-3 py-1 rounded-full text-sm font-medium" style={{
              background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
              color: '#0a0e14'
            }}>
              {samples.length} sample{samples.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <p style={{ color: theme.colors.text.secondary }}>
          {labId
            ? 'Manage samples assigned to your lab or claim new work.'
            : 'Showing local incoming samples. Connect your lab identity in Workspace to claim and sync queue actions.'}
        </p>
      </div>

      {!labId && (
        <div className="p-4 rounded-xl border" style={{
          backgroundColor: theme.colors.surface.secondary,
          borderColor: theme.colors.border.primary
        }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold" style={{ color: theme.colors.text.primary }}>No Active Lab</p>
              <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
                You can still review local pending samples. Open Workspace to register/select your lab for claim and status sync.
              </p>
            </div>
            <button
              onClick={() => navigate('/workspace')}
              className="px-4 py-2 rounded-lg font-medium whitespace-nowrap"
              style={{
                background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                color: '#0a0e14'
              }}
            >
              Open Workspace →
            </button>
          </div>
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

      {/* Filter Tabs */}
      <div className="flex gap-2 border-b" style={{ borderColor: theme.colors.border.primary }}>
        {(['all', 'pending', 'in_progress', 'complete'] as const).map(filter => {
          const count = filter === 'all' ? samples.length : samples.filter(s => s.lab_status === filter).length;
          const isActive = activeFilter === filter;
          return (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className="px-4 py-2 font-medium transition-all relative"
              style={{
                color: isActive ? theme.colors.text.primary : theme.colors.text.secondary,
                borderBottom: isActive ? `2px solid ${theme.colors.text.primary}` : '2px solid transparent'
              }}
            >
              {filter === 'all' && 'All'}
              {filter === 'pending' && 'Pending'}
              {filter === 'in_progress' && 'In Progress'}
              {filter === 'complete' && 'Complete'}
              <span className="ml-2 text-xs px-2 py-0.5 rounded-full" style={{
                backgroundColor: isActive ? 'rgba(93,242,255,0.2)' : 'rgba(156,163,175,0.2)',
                color: isActive ? '#5df2ff' : theme.colors.text.tertiary
              }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sample Cards */}
      {loading && (
        <div className="text-center py-12" style={{ color: theme.colors.text.secondary }}>
          Loading samples...
        </div>
      )}
      {!loading && samples.length === 0 && (
        <div className="text-center py-12" style={{ color: theme.colors.text.secondary }}>
          <div className="text-4xl mb-2">📭</div>
          <p>No samples in queue for this filter</p>
        </div>
      )}
      {!loading && samples.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {samples.map(sample => {
            const statusBadge = getLabStatusBadge(sample.lab_status);
            const isClaimable = Boolean(labId) && sample.lab_status === 'pending' && !sample.processing_lab_id;
            return (
              <div
                key={sample.id}
                className="p-4 rounded-xl border hover:shadow-lg transition-all cursor-pointer"
                style={{
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary
                }}
                onClick={() => !isClaimable && navigate(`/samples`)}
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-lg" style={{ color: theme.colors.text.primary }}>
                    {sample.name}
                  </h3>
                  <span
                    className="px-2 py-1 rounded-full text-xs font-medium"
                    style={{
                      backgroundColor: statusBadge.bg,
                      color: statusBadge.text
                    }}
                  >
                    {statusBadge.label}
                  </span>
                </div>
                {sample.description && (
                  <p className="text-sm mb-2" style={{ color: theme.colors.text.secondary }}>
                    {sample.description}
                  </p>
                )}
                <div className="space-y-1 text-sm mb-3" style={{ color: theme.colors.text.tertiary }}>
                  {sample.client_name && (
                    <div>👤 {sample.client_name}</div>
                  )}
                  {sample.farm_name && (
                    <div>🌱 {sample.farm_name}</div>
                  )}
                  <div>📅 {new Date(sample.collection_date).toLocaleDateString()}</div>
                </div>
                {/* Action Buttons */}
                <div className="flex gap-2">
                  {isClaimable && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClaimSample(sample.id);
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg text-sm font-medium"
                      style={{
                        background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                        color: '#0a0e14'
                      }}
                    >
                      Claim Sample
                    </button>
                  )}
                  {sample.lab_status === 'pending' && sample.processing_lab_id === labId && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStatusTransition(sample.id, 'in_progress');
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg text-sm font-medium"
                      style={{
                        background: 'linear-gradient(135deg, #60a5fa 0%, #a855f7 100%)',
                        color: '#fff'
                      }}
                    >
                      Start Work
                    </button>
                  )}
                  {sample.lab_status === 'in_progress' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStatusTransition(sample.id, 'complete');
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg text-sm font-medium"
                      style={{
                        background: 'linear-gradient(135deg, #4ade80 0%, #22d3ee 100%)',
                        color: '#0a0e14'
                      }}
                    >
                      Mark Complete
                    </button>
                  )}
                  {!isClaimable && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/samples`);
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg text-sm font-medium"
                      style={{
                        backgroundColor: theme.colors.surface.primary,
                        color: theme.colors.text.primary,
                        border: `1px solid ${theme.colors.border.primary}`
                      }}
                    >
                      View Details
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default LabQueue;
