/**
 * WorkspaceContext — Multi-farm/org workspace management
 *
 * Manages the active tenant (organization + farm) for the lab.
 * Provides farm switching, org listing, and incoming sample tracking.
 * The desktop app functions as a "lab" servicing multiple client farms.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

export interface Farm {
  id: string;
  name: string;
  location?: string;
  status?: 'active' | 'inactive';
  pending_samples?: number;
}

export interface Organization {
  id: string;
  name: string;
  role?: string; // 'lab' | 'farmer' | 'consultant' | 'admin'
  farms: Farm[];
}

export interface WorkspaceState {
  /** Available organizations with their farms */
  organizations: Organization[];
  /** Currently selected organization */
  activeOrg: Organization | null;
  /** Currently selected farm within the active org */
  activeFarm: Farm | null;
  /** Whether we're loading org/farm data */
  loading: boolean;
  /** User's subscription plan ID */
  plan: string | null;
  /** User-facing subscription plan name */
  planName: string | null;
  /** Whether multi-farm features are available */
  isMultiFarmEnabled: boolean;
  /** Lab registration ID (if registered) */
  labId: string | null;
  /** Error state */
  error: string | null;
}

export interface WorkspaceActions {
  /** Switch to a different farm */
  setActiveFarm: (orgId: string, farmId: string) => Promise<void>;
  /** Select the lab that owns/receives the queue for this desktop */
  setActiveLab: (labId: string) => Promise<void>;
  /** Refresh organizations/farms from server or JWT */
  refreshOrgs: () => Promise<void>;
  /** Clear workspace (on sign out) */
  clearWorkspace: () => void;
}

const WorkspaceContext = createContext<{ state: WorkspaceState; actions: WorkspaceActions } | null>(null);

export const useWorkspace = () => {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
};

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeOrg, setActiveOrg] = useState<Organization | null>(null);
  const [activeFarm, setActiveFarmState] = useState<Farm | null>(null);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<string | null>(null);
  const [planName, setPlanName] = useState<string | null>(null);
  const [labId, setLabId] = useState<string | null>(
    () => localStorage.getItem('workspace:labId')
  );
  const [error, setError] = useState<string | null>(null);
  const initialized = useRef(false);

  const anyWindow = typeof window !== 'undefined' ? (window as any) : null;

  // Determine if multi-farm is available (GroPro, ProLab, or Enterprise plans)
  const normalizedPlan = (plan || '').toLowerCase().replace(/[_-]/g, '');
  const isMultiFarmEnabled =
    ['gropro', 'pro', 'labpro', 'enterprise'].includes(normalizedPlan) ||
    organizations.length > 0;

  // Refresh organizations from cloud API / JWT claims
  const refreshOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Get user profile for plan info and lab ID
      const profile = await anyWindow?.electronAPI?.getUserProfile?.();
      if (profile?.ok && profile?.profile) {
        setPlan(profile.profile.plan);
        setPlanName(profile.profile.planName || profile.profile.plan || 'Free');
        // If the user has a lab_id in profile, use it only when no lab has
        // already been selected (owned FarmLab vs. a chosen marketplace lab).
        const storedLabId = localStorage.getItem('workspace:labId');
        if (profile.profile.lab_id && !storedLabId) {
          setLabId(profile.profile.lab_id);
          localStorage.setItem('workspace:labId', profile.profile.lab_id);
          await anyWindow?.electronAPI?.setActiveLab?.(profile.profile.lab_id);
        }
      }

      // Get organizations
      const result = await anyWindow?.electronAPI?.getUserOrgs?.();
      if (result?.ok && result?.organizations) {
        const orgs: Organization[] = result.organizations.map((o: any) => ({
          id: o.id || o.organization_id || 'unknown',
          name: o.name || o.organization_name || 'Unknown Organization',
          role: o.role || 'member',
          farms: (o.farms || []).map((f: any) => ({
            id: f.id || f.farm_id || 'unknown',
            name: f.name || f.farm_name || 'Unknown Farm',
            location: f.location || null,
            status: f.status || 'active',
            pending_samples: f.pending_samples || 0,
          })),
        }));
        setOrganizations(orgs);

        // Restore saved active farm or auto-select first one
        const savedOrgId = localStorage.getItem('workspace:activeOrgId');
        const savedFarmId = localStorage.getItem('workspace:activeFarmId');

        let selectedOrg: Organization | null = null;
        let selectedFarm: Farm | null = null;

        if (savedOrgId && savedFarmId) {
          selectedOrg = orgs.find(o => o.id === savedOrgId) || null;
          selectedFarm = selectedOrg?.farms.find(f => f.id === savedFarmId) || null;
        }

        // Auto-select first if no saved selection
        if (!selectedOrg && orgs.length > 0) {
          selectedOrg = orgs[0];
          selectedFarm = selectedOrg.farms[0] || null;
        }

        if (selectedOrg) setActiveOrg(selectedOrg);
        if (selectedFarm) {
          setActiveFarmState(selectedFarm);
          // Set tenant context in main process
          await anyWindow?.electronAPI?.setTenantContext?.({
            organization_id: selectedOrg?.id || null,
            farm_id: selectedFarm.id,
            project_id: null,
          });
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  }, []);

  // Switch to a different farm
  const setActiveFarm = useCallback(async (orgId: string, farmId: string) => {
    const org = organizations.find(o => o.id === orgId);
    const farm = org?.farms.find(f => f.id === farmId);

    if (!org || !farm) {
      setError(`Farm not found: ${orgId}/${farmId}`);
      return;
    }

    setActiveOrg(org);
    setActiveFarmState(farm);
    localStorage.setItem('workspace:activeOrgId', orgId);
    localStorage.setItem('workspace:activeFarmId', farmId);

    // Update tenant context in main process
    try {
      await anyWindow?.electronAPI?.setTenantContext?.({
        organization_id: orgId,
        farm_id: farmId,
        project_id: null,
      });
    } catch (err: any) {
      console.error('Failed to set tenant context:', err);
    }
  }, [organizations]);

  // Select the active lab (owned FarmLab or a marketplace lab the user operates)
  const setActiveLab = useCallback(async (newLabId: string) => {
    if (!newLabId) return;
    setLabId(newLabId);
    localStorage.setItem('workspace:labId', newLabId);
    try {
      await anyWindow?.electronAPI?.setActiveLab?.(newLabId);
    } catch (err: any) {
      console.error('Failed to set active lab:', err);
    }
  }, []);

  // Clear workspace on sign-out
  const clearWorkspace = useCallback(() => {
    setOrganizations([]);
    setActiveOrg(null);
    setActiveFarmState(null);
    setPlan(null);
    setPlanName(null);
    setError(null);
    localStorage.removeItem('workspace:activeOrgId');
    localStorage.removeItem('workspace:activeFarmId');
  }, []);

  // Initialize on mount + listen for auth changes
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // Check if user is authenticated, then load orgs
    anyWindow?.electronAPI?.getAuthToken?.().then((r: any) => {
      if (r?.token) {
        refreshOrgs();
      }
    }).catch(() => {});

    // Listen for auth state changes
    anyWindow?.electronAPI?.onAuthState?.((info: any) => {
      if (info.status === 'signed-in') {
        refreshOrgs();
      } else {
        clearWorkspace();
      }
    });
  }, [refreshOrgs, clearWorkspace]);

  const state: WorkspaceState = {
    organizations,
    activeOrg,
    activeFarm,
    loading,
    plan,
    planName,
    isMultiFarmEnabled,
    labId,
    error,
  };

  const actions: WorkspaceActions = {
    setActiveFarm,
    setActiveLab,
    refreshOrgs,
    clearWorkspace,
  };

  return (
    <WorkspaceContext.Provider value={{ state, actions }}>
      {children}
    </WorkspaceContext.Provider>
  );
};
