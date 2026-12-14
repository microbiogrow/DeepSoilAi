/**
 * Workspace — Lab Management Page
 *
 * Full page for managing the lab's multi-farm workspace:
 * - Lab identity / registration status
 * - Connected organizations and farms
 * - Per-farm stats (incoming samples, synced, completed)
 * - Farm switching
 * - Incoming samples from cloud clients
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useWorkspace, Organization, Farm } from '../contexts/WorkspaceContext';
import { useSyncContext } from '../contexts/SyncContext';

interface IncomingSample {
  id: string;
  name: string;
  sample_type: string;
  collection_date: string;
  status: string;
  lab_status: string;
  created_by?: string;
  farm_name?: string;
}

interface LabOption {
  id: string;
  name: string;
  role: string;
  owned: boolean;
}

const Workspace: React.FC = () => {
  const { theme } = useTheme();
  const { state: workspace, actions: workspaceActions } = useWorkspace();
  const { state: syncState } = useSyncContext();
  const [incomingSamples, setIncomingSamples] = useState<IncomingSample[]>([]);
  const [loadingIncoming, setLoadingIncoming] = useState(false);
  const [labOptions, setLabOptions] = useState<LabOption[]>([]);
  const [labsLoading, setLabsLoading] = useState(false);
  const [activeLabName, setActiveLabName] = useState('');

  const anyWindow = typeof window !== 'undefined' ? (window as any) : null;

  const resolveFarmName = useCallback((farmId?: string | null) => {
    if (!farmId) return workspace.activeFarm?.name || '';
    for (const org of workspace.organizations) {
      const match = org.farms.find(f => f.id === farmId);
      if (match) return match.name;
    }
    return workspace.activeFarm?.name || '';
  }, [workspace.organizations, workspace.activeFarm]);

  // Load incoming samples for the active farm
  const loadLabs = useCallback(async () => {
    setLabsLoading(true);
    try {
      const result = await anyWindow?.electronAPI?.apiFetch?.('/api/labs/mine', { method: 'GET' });
      const body = result?.body || {};
      const owned = Array.isArray(body.owned) ? body.owned : [];
      const operated = Array.isArray(body.operated) ? body.operated : [];
      const options: LabOption[] = [
        ...owned.map((lab: any) => ({
          id: lab.id,
          name: lab.name,
          role: 'owner',
          owned: true,
        })),
        ...operated.map((lab: any) => ({
          id: lab.id,
          name: lab.name,
          role: lab.role || 'operator',
          owned: false,
        })),
      ];
      setLabOptions(options);

      const currentLabId = workspace.labId || localStorage.getItem('workspace:labId') || options[0]?.id || '';
      if (currentLabId && currentLabId !== workspace.labId) {
        await workspaceActions.setActiveLab(currentLabId);
      }
      setActiveLabName(options.find((lab) => lab.id === currentLabId)?.name || '');
    } catch (err) {
      console.error('Failed to load lab options:', err);
    } finally {
      setLabsLoading(false);
    }
  }, [workspace.labId, workspaceActions.setActiveLab]);

  useEffect(() => {
    loadLabs();
  }, [loadLabs]);

  const loadIncomingSamples = useCallback(async () => {
    if (!workspace.activeFarm) {
      setIncomingSamples([]);
      return;
    }
    setLoadingIncoming(true);
    try {
      if (workspace.labId) {
        const params = new URLSearchParams({ status: 'pending', limit: '50' });
        if (workspace.activeFarm?.id) {
          params.set('farm_id', workspace.activeFarm.id);
        }
        const cloudResult = await anyWindow?.electronAPI?.apiFetch?.(
          `/labs/${workspace.labId}/sample-queue?${params.toString()}`
        );
        if (cloudResult?.ok && cloudResult?.body) {
          const samples = cloudResult.body.samples || cloudResult.body.data || [];
          if (Array.isArray(samples)) {
            setIncomingSamples(samples.map((sample: any) => ({
              id: sample.id,
              name: sample.name,
              sample_type: sample.sample_type || 'soil',
              collection_date: sample.collection_date || sample.created_at || '',
              status: sample.status || '',
              lab_status: sample.lab_status || 'pending',
              created_by: sample.profiles?.display_name || sample.profiles?.email || sample.user_id,
              farm_name: resolveFarmName(sample.farm_id) || sample.farm_id || '',
            })));
            return;
          }
        }
      }
      // Fall back to local DB samples with pending lab_status
      const localSamples = await anyWindow?.electronAPI?.getSamples?.();
      if (Array.isArray(localSamples)) {
        const pending = localSamples.filter(
          (s: any) => s.lab_status === 'pending' &&
          (!workspace.activeFarm?.id || s.farm_id === workspace.activeFarm.id)
        );
        setIncomingSamples(pending.map((s: any) => ({
          id: s.id,
          name: s.name,
          sample_type: s.sample_type || s.type || '',
          collection_date: s.collection_date || s.created_at || '',
          status: s.status || '',
          lab_status: s.lab_status || 'pending',
          created_by: s.user_id || '',
          farm_name: resolveFarmName(s.farm_id) || workspace.activeFarm?.name || '',
        })));
      }
    } catch (err) {
      console.error('Failed to load incoming samples:', err);
    } finally {
      setLoadingIncoming(false);
    }
  }, [workspace.activeFarm, workspace.labId, resolveFarmName]);

  useEffect(() => {
    loadIncomingSamples();
  }, [loadIncomingSamples]);

  // Accept a sample for lab processing
  const acceptSample = async (sampleId: string) => {
    try {
      const claimResult = await anyWindow?.electronAPI?.claimSample?.(sampleId);
      if (!claimResult?.ok) {
        console.error('Failed to claim sample via cloud:', claimResult?.error || claimResult?.status);
      }
      if (claimResult?.sample) {
        await anyWindow?.electronAPI?.updateSample?.(sampleId, {
          processing_lab_id: workspace.labId,
          lab_status: 'in_progress',
          lab_received_at: new Date().toISOString(),
        });
      }
      loadIncomingSamples();
    } catch (err) {
      console.error('Failed to accept sample:', err);
    }
  };

  const formatDate = (iso: string) => {
    if (!iso) return '—';
    try { return new Date(iso).toLocaleDateString(); } catch { return iso; }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: theme.colors.text.primary }}>
            Lab Workspace
          </h1>
          <p className="text-sm mt-1" style={{ color: theme.colors.text.secondary }}>
            Manage your lab's connected farms and incoming samples
          </p>
        </div>
        <button
          onClick={async () => {
            await workspaceActions.refreshOrgs();
            await loadLabs();
          }}
          disabled={workspace.loading || labsLoading}
          className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:opacity-90 disabled:opacity-40"
          style={{
            background: workspace.loading || labsLoading ? theme.colors.surface.secondary : 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
            color: workspace.loading || labsLoading ? theme.colors.text.secondary : '#0a0e14',
          }}
        >
          {workspace.loading || labsLoading ? '⏳ Loading...' : '↻ Refresh'}
        </button>
      </div>

      {/* Lab Status Card */}
      <div
        className="p-5 rounded-xl border"
        style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}
      >
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2" style={{ color: theme.colors.text.primary }}>
          <span>🔬</span> Lab Status
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="text-xs" style={{ color: theme.colors.text.tertiary }}>Connected Farms</div>
            <div className="text-xl font-bold mt-1" style={{ color: theme.colors.text.primary }}>
              {workspace.organizations.reduce((sum, org) => sum + org.farms.length, 0)}
            </div>
          </div>
          <div>
            <div className="text-xs" style={{ color: theme.colors.text.tertiary }}>Organizations</div>
            <div className="text-xl font-bold mt-1" style={{ color: theme.colors.text.primary }}>
              {workspace.organizations.length}
            </div>
          </div>
          <div>
            <div className="text-xs" style={{ color: theme.colors.text.tertiary }}>Plan</div>
            <div className="text-xl font-bold mt-1" style={{
              color: workspace.plan ? '#5df2ff' : theme.colors.text.secondary,
            }}>
              {workspace.planName || workspace.plan || 'Unknown'}
            </div>
          </div>
          <div>
            <div className="text-xs" style={{ color: theme.colors.text.tertiary }}>Cloud Status</div>
            <div className="text-xl font-bold mt-1 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full" style={{
                backgroundColor: syncState.cloudStatus === 'connected' ? '#4ade80'
                  : syncState.cloudStatus === 'auth-error' ? '#fb923c'
                  : '#f87171',
              }} />
              <span style={{ color: theme.colors.text.primary, fontSize: '0.9rem' }}>
                {syncState.cloudStatus === 'connected' ? 'Connected' : syncState.cloudStatus === 'auth-error' ? 'Auth Required' : 'Offline'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="text-xs" style={{ color: theme.colors.text.tertiary }}>Active Lab</div>
          <select
            value={workspace.labId || ''}
            onChange={async (e) => {
              const nextLabId = e.target.value;
              await workspaceActions.setActiveLab(nextLabId);
              setActiveLabName(labOptions.find((lab) => lab.id === nextLabId)?.name || '');
              await loadIncomingSamples();
            }}
            className="px-3 py-1.5 rounded-lg text-sm border"
            style={{
              backgroundColor: theme.colors.surface.secondary,
              borderColor: theme.colors.border.primary,
              color: theme.colors.text.primary,
            }}
          >
            <option value="">— Select a lab —</option>
            {labOptions.map((lab) => (
              <option key={lab.id} value={lab.id}>
                {lab.name} {lab.owned ? '(owned FarmLab)' : `(${lab.role})`}
              </option>
            ))}
          </select>
          <span className="text-xs" style={{ color: theme.colors.text.secondary }}>
            {labsLoading ? 'Loading labs…' : activeLabName ? `Queue target: ${activeLabName}` : 'No lab selected'}
          </span>
        </div>
      </div>

      {/* Multi-farm feature gating */}
      {!workspace.isMultiFarmEnabled && workspace.organizations.length === 0 && (
        <div
          className="p-5 rounded-xl border text-center"
          style={{
            backgroundColor: theme.colors.surface.primary,
            borderColor: 'rgba(93,242,255,0.3)',
          }}
        >
          <div className="text-3xl mb-3">🌿</div>
          <h3 className="text-lg font-semibold mb-2" style={{ color: theme.colors.text.primary }}>
            Multi-Farm Lab Mode
          </h3>
          <p className="text-sm mb-4 max-w-md mx-auto" style={{ color: theme.colors.text.secondary }}>
            Service multiple client farms from your lab. Receive incoming samples,
            process them, and sync results back to the cloud — all from one desktop.
          </p>
          <p className="text-xs mb-4" style={{ color: theme.colors.text.tertiary }}>
            {workspace.plan
              ? `Your current plan: ${workspace.planName || workspace.plan}. Multi-farm requires GroPro, ProLab, or Enterprise.`
              : 'No organizations found. Your cloud account may not have farms assigned yet, or the cloud team hasn\'t set up the endpoint.'}
          </p>
          <p className="text-xs" style={{ color: '#5df2ff' }}>
            Contact your cloud admin to set up organizations and assign farms to your lab account.
          </p>
        </div>
      )}

      {/* Organizations & Farms */}
      {workspace.organizations.length > 0 && (
        <div
          className="p-5 rounded-xl border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}
        >
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2" style={{ color: theme.colors.text.primary }}>
            <span>🏢</span> Organizations & Farms
          </h2>
          <div className="space-y-3">
            {workspace.organizations.map(org => (
              <div key={org.id}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>{org.name}</span>
                  {org.role && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium" style={{
                      backgroundColor: org.role === 'lab' ? 'rgba(93,242,255,0.15)' : 'rgba(124,255,133,0.15)',
                      color: org.role === 'lab' ? '#5df2ff' : '#7cff85',
                    }}>
                      {org.role}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {org.farms.map(farm => {
                    const isActive = workspace.activeFarm?.id === farm.id && workspace.activeOrg?.id === org.id;
                    return (
                      <button
                        key={farm.id}
                        onClick={() => workspaceActions.setActiveFarm(org.id, farm.id)}
                        className="p-3 rounded-lg border text-left transition-all hover:ring-1"
                        style={{
                          backgroundColor: isActive ? theme.colors.surface.secondary : 'transparent',
                          borderColor: isActive ? '#5df2ff' : theme.colors.border.primary,
                        }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
                            {farm.name}
                          </span>
                          <span className="w-2 h-2 rounded-full" style={{
                            backgroundColor: isActive ? '#4ade80' : theme.colors.text.tertiary,
                          }} />
                        </div>
                        {farm.location && (
                          <div className="text-[10px]" style={{ color: theme.colors.text.tertiary }}>
                            📍 {farm.location}
                          </div>
                        )}
                        {(farm.pending_samples ?? 0) > 0 && (
                          <div className="text-[10px] mt-1" style={{ color: '#5df2ff' }}>
                            {farm.pending_samples} incoming sample{farm.pending_samples !== 1 ? 's' : ''}
                          </div>
                        )}
                        {isActive && (
                          <div className="text-[10px] mt-1 font-medium" style={{ color: '#4ade80' }}>
                            ✓ Active
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incoming Samples */}
      <div
        className="p-5 rounded-xl border"
        style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: theme.colors.text.primary }}>
            <span>📥</span> Incoming Samples
            {workspace.activeFarm && (
              <span className="text-sm font-normal" style={{ color: theme.colors.text.tertiary }}>
                — {workspace.activeFarm.name}
              </span>
            )}
          </h2>
          <button
            onClick={loadIncomingSamples}
            disabled={loadingIncoming}
            className="px-3 py-1 rounded text-xs font-medium transition-all hover:opacity-80 disabled:opacity-40"
            style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.secondary }}
          >
            {loadingIncoming ? '⏳' : '↻'} Refresh
          </button>
        </div>

        {incomingSamples.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-2xl mb-2">📋</div>
            <p className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {workspace.activeFarm
                ? 'No incoming samples from this farm'
                : 'Select a farm to see incoming samples'}
            </p>
            <p className="text-xs mt-1" style={{ color: theme.colors.text.tertiary }}>
              When cloud users create samples and assign them to your lab, they'll appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {incomingSamples.map(sample => (
              <div
                key={sample.id}
                className="flex items-center justify-between p-3 rounded-lg border"
                style={{
                  backgroundColor: theme.colors.surface.secondary,
                  borderColor: theme.colors.border.primary,
                }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate" style={{ color: theme.colors.text.primary }}>
                      {sample.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium flex-shrink-0" style={{
                      backgroundColor: 'rgba(251,191,36,0.15)',
                      color: '#fbbf24',
                    }}>
                      {sample.lab_status || 'pending'}
                    </span>
                  </div>
                  <div className="flex gap-3 mt-1 text-[10px]" style={{ color: theme.colors.text.tertiary }}>
                    <span>{sample.sample_type || 'soil'}</span>
                    <span>{formatDate(sample.collection_date)}</span>
                    {sample.farm_name && <span>📍 {sample.farm_name}</span>}
                  </div>
                </div>
                <button
                  onClick={() => acceptSample(sample.id)}
                  className="ml-3 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:opacity-90 flex-shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #5df2ff 0%, #7cff85 100%)',
                    color: '#0a0e14',
                  }}
                >
                  Accept
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cloud Team Alignment Info */}
      <div
        className="p-4 rounded-xl border"
        style={{
          backgroundColor: theme.colors.surface.primary,
          borderColor: 'rgba(93,242,255,0.2)',
        }}
      >
        <details>
          <summary className="text-xs font-medium cursor-pointer" style={{ color: theme.colors.text.tertiary }}>
            🔧 Cloud Team Integration Status
          </summary>
          <div className="mt-3 space-y-2 text-xs" style={{ color: theme.colors.text.secondary }}>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{
                backgroundColor: workspace.organizations.length > 0 ? '#4ade80' : '#f87171'
              }} />
              <span>GET /me/organizations — {workspace.organizations.length > 0 ? 'Available' : 'Not available (using JWT claims)'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#fbbf24' }} />
              <span>GET /farms/:id/samples?lab_status=pending — Pending cloud team implementation</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#fbbf24' }} />
              <span>PATCH /samples/:id/lab-status — Pending cloud team implementation</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#fbbf24' }} />
              <span>POST /labs/register — Pending cloud team implementation</span>
            </div>
            {workspace.error && (
              <div className="mt-2 p-2 rounded" style={{ backgroundColor: 'rgba(248,113,113,0.08)', color: '#f87171' }}>
                ⚠️ {workspace.error}
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  );
};

export default Workspace;
