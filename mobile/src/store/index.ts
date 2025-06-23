// DeepSoil AI Mobile App - Global State Management
// This file configures Zustand stores for app state management
// Following the state management layer from our technical specifications

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthState, User, UserPreferences } from '../types';
import { supabase } from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

// =============================================================================
// AUTHENTICATION STORE
// =============================================================================

interface AuthStore extends AuthState {
  // Actions for authentication state management
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setToken: (token: string | null) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  updateUserPreferences: (preferences: Partial<UserPreferences>) => void;
  
  // Auth status checkers
  isLoggedIn: () => boolean;
  hasRole: (role: string) => boolean;
}

export const useAuthStore = create<AuthStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        // Initial state
        user: null,
        isAuthenticated: false,
        isLoading: false,
        token: undefined,

        // Actions
        setUser: (user) => 
          set({ user, isAuthenticated: !!user }),
          
        setLoading: (isLoading) => 
          set({ isLoading }),
          
        setToken: (token) => 
          set({ token: token || undefined }),
          
        login: (user, token) => 
          set({ 
            user, 
            token, 
            isAuthenticated: true, 
            isLoading: false 
          }),
          
        logout: () => {
          // Clear Supabase session
          supabase.auth.signOut();
          // Reset store state
          set({ 
            user: null, 
            token: undefined, 
            isAuthenticated: false, 
            isLoading: false 
          });
        },
        
        updateUserPreferences: (preferences) => {
          const currentUser = get().user;
          if (currentUser) {
            set({
              user: {
                ...currentUser,
                preferences: {
                  ...currentUser.preferences,
                  ...preferences,
                },
              },
            });
          }
        },
        
        // Utility functions
        isLoggedIn: () => get().isAuthenticated,
        
        hasRole: (role: string) => {
          const user = get().user;
          return user?.role === role;
        },
      }),
      {
        name: 'deepsoil-auth', // Storage key
        storage: createJSONStorage(() => AsyncStorage),
        // Only persist essential auth data
        partialize: (state) => ({
          user: state.user,
          token: state.token,
          isAuthenticated: state.isAuthenticated,
        }),
      }
    )
  )
);

// =============================================================================
// APP PREFERENCES STORE
// =============================================================================

interface AppPreferencesState {
  theme: 'light' | 'dark' | 'system';
  language: string;
  units: {
    temperature: 'celsius' | 'fahrenheit';
    weight: 'metric' | 'imperial';
    distance: 'metric' | 'imperial';
  };
  notifications: {
    enabled: boolean;
    compostReminders: boolean;
    soilAnalysisReports: boolean;
    plantCareReminders: boolean;
    weatherAlerts: boolean;
  };
  offline: {
    syncEnabled: boolean;
    autoSync: boolean;
    lastSyncTime?: string;
  };
}

interface AppPreferencesStore extends AppPreferencesState {
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setLanguage: (language: string) => void;
  updateUnits: (units: Partial<AppPreferencesState['units']>) => void;
  updateNotifications: (notifications: Partial<AppPreferencesState['notifications']>) => void;
  updateOfflineSettings: (offline: Partial<AppPreferencesState['offline']>) => void;
  resetToDefaults: () => void;
}

const defaultPreferences: AppPreferencesState = {
  theme: 'system',
  language: 'en',
  units: {
    temperature: 'celsius',
    weight: 'metric',
    distance: 'metric',
  },
  notifications: {
    enabled: true,
    compostReminders: true,
    soilAnalysisReports: true,
    plantCareReminders: true,
    weatherAlerts: false,
  },
  offline: {
    syncEnabled: true,
    autoSync: true,
  },
};

export const useAppPreferencesStore = create<AppPreferencesStore>()(
  persist(
    (set, get) => ({
      ...defaultPreferences,

      setTheme: (theme) => set({ theme }),
      
      setLanguage: (language) => set({ language }),
      
      updateUnits: (units) => 
        set({ units: { ...get().units, ...units } }),
        
      updateNotifications: (notifications) =>
        set({ notifications: { ...get().notifications, ...notifications } }),
        
      updateOfflineSettings: (offline) =>
        set({ offline: { ...get().offline, ...offline } }),
        
      resetToDefaults: () => set(defaultPreferences),
    }),
    {
      name: 'deepsoil-preferences',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

// =============================================================================
// OFFLINE DATA STORE
// =============================================================================

interface OfflineDataState {
  pendingUploads: Array<{
    id: string;
    type: 'image' | 'data' | 'form';
    data: any;
    endpoint: string;
    timestamp: string;
    retryCount: number;
  }>;
  cachedData: {
    compostPiles: any[];
    soilSamples: any[];
    plants: any[];
    gardens: any[];
    lastUpdated: string;
  };
  syncStatus: {
    isOnline: boolean;
    isSyncing: boolean;
    lastSync: string | null;
    pendingCount: number;
  };
}

interface OfflineStore extends OfflineDataState {
  // Offline data management
  addPendingUpload: (upload: Omit<OfflineDataState['pendingUploads'][0], 'id' | 'timestamp' | 'retryCount'>) => void;
  removePendingUpload: (id: string) => void;
  incrementRetryCount: (id: string) => void;
  
  // Cache management
  updateCachedData: (type: keyof OfflineDataState['cachedData'], data: any[]) => void;
  getCachedData: (type: keyof OfflineDataState['cachedData']) => any[];
  clearCache: () => void;
  
  // Sync status
  setOnlineStatus: (isOnline: boolean) => void;
  setSyncStatus: (isSyncing: boolean) => void;
  updateLastSync: () => void;
  
  // Utility functions
  getPendingCount: () => number;
  hasPendingUploads: () => boolean;
}

export const useOfflineStore = create<OfflineStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        // Initial state
        pendingUploads: [],
        cachedData: {
          compostPiles: [],
          soilSamples: [],
          plants: [],
          gardens: [],
          lastUpdated: new Date().toISOString(),
        },
        syncStatus: {
          isOnline: true,
          isSyncing: false,
          lastSync: null,
          pendingCount: 0,
        },

        // Actions
        addPendingUpload: (upload) => {
          const id = `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const newUpload = {
            ...upload,
            id,
            timestamp: new Date().toISOString(),
            retryCount: 0,
          };
          
          set((state) => ({
            pendingUploads: [...state.pendingUploads, newUpload],
            syncStatus: {
              ...state.syncStatus,
              pendingCount: state.pendingUploads.length + 1,
            },
          }));
        },
        
        removePendingUpload: (id) =>
          set((state) => ({
            pendingUploads: state.pendingUploads.filter(upload => upload.id !== id),
            syncStatus: {
              ...state.syncStatus,
              pendingCount: state.pendingUploads.filter(upload => upload.id !== id).length,
            },
          })),
          
        incrementRetryCount: (id) =>
          set((state) => ({
            pendingUploads: state.pendingUploads.map(upload =>
              upload.id === id
                ? { ...upload, retryCount: upload.retryCount + 1 }
                : upload
            ),
          })),
        
        updateCachedData: (type, data) =>
          set((state) => ({
            cachedData: {
              ...state.cachedData,
              [type]: data,
              lastUpdated: new Date().toISOString(),
            },
          })),
          
        getCachedData: (type) => {
          const cachedData = get().cachedData;
          return cachedData[type] || [];
        },
        
        clearCache: () =>
          set((state) => ({
            cachedData: {
              compostPiles: [],
              soilSamples: [],
              plants: [],
              gardens: [],
              lastUpdated: new Date().toISOString(),
            },
          })),
        
        setOnlineStatus: (isOnline) =>
          set((state) => ({
            syncStatus: {
              ...state.syncStatus,
              isOnline,
            },
          })),
          
        setSyncStatus: (isSyncing) =>
          set((state) => ({
            syncStatus: {
              ...state.syncStatus,
              isSyncing,
            },
          })),
          
        updateLastSync: () =>
          set((state) => ({
            syncStatus: {
              ...state.syncStatus,
              lastSync: new Date().toISOString(),
            },
          })),
        
        // Utility functions
        getPendingCount: () => get().pendingUploads.length,
        
        hasPendingUploads: () => get().pendingUploads.length > 0,
      }),
      {
        name: 'deepsoil-offline',
        storage: createJSONStorage(() => AsyncStorage),
        // Don't persist sync status as it should reset on app restart
        partialize: (state) => ({
          pendingUploads: state.pendingUploads,
          cachedData: state.cachedData,
        }),
      }
    )
  )
);

// =============================================================================
// STORE SELECTORS AND UTILITIES
// =============================================================================

// Auth selectors for easy access
export const authSelectors = {
  user: () => useAuthStore.getState().user,
  isAuthenticated: () => useAuthStore.getState().isAuthenticated,
  isLoading: () => useAuthStore.getState().isLoading,
  hasRole: (role: string) => useAuthStore.getState().hasRole(role),
};

// Preferences selectors
export const preferencesSelectors = {
  theme: () => useAppPreferencesStore.getState().theme,
  units: () => useAppPreferencesStore.getState().units,
  notifications: () => useAppPreferencesStore.getState().notifications,
};

// Offline selectors
export const offlineSelectors = {
  isOnline: () => useOfflineStore.getState().syncStatus.isOnline,
  pendingCount: () => useOfflineStore.getState().getPendingCount(),
  lastSync: () => useOfflineStore.getState().syncStatus.lastSync,
};

// Combined store cleanup function for logout
export const clearAllStores = () => {
  useAuthStore.getState().logout();
  useOfflineStore.getState().clearCache();
  // Keep preferences as they're user-specific, not session-specific
}; 