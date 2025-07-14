import 'react-native-gesture-handler';
import React from 'react';
import { AuthProvider } from './src/auth/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { PaperProvider } from 'react-native-paper';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './src/api/client';
import { useNetworkStatus } from './src/hooks/useNetworkStatus';

/**
 * A wrapper component that initializes the network status listener.
 */
const AppWrapper = () => {
  useNetworkStatus();
  return (
    <RootNavigator />
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PaperProvider>
        <AuthProvider>
          <AppWrapper />
        </AuthProvider>
      </PaperProvider>
    </QueryClientProvider>
  );
} 