/**
 * SyncContext — shares sync state & actions across the component tree.
 * Wrap the app in <SyncProvider> and consume via useSyncContext().
 */

import React, { createContext, useContext } from 'react';
import { useSyncService, SyncState, SyncActions } from '../hooks/useSyncService';

interface SyncContextValue {
  state: SyncState;
  actions: SyncActions;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, actions] = useSyncService();
  return (
    <SyncContext.Provider value={{ state, actions }}>
      {children}
    </SyncContext.Provider>
  );
};

export function useSyncContext(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error('useSyncContext must be used within a <SyncProvider>');
  }
  return ctx;
}

export type { SyncState, SyncActions };
