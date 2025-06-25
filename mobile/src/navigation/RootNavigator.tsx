import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { MainTabNavigator } from './MainTabNavigator';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { theme } from '../theme';

/**
 * RootNavigator is the top-level navigator for the application.
 * It determines which screen or navigator to display based on the user's
 * authentication state. It shows a loading indicator while checking the auth state,
 * the LoginScreen if the user is not authenticated, and the MainTabNavigator
 * if the user is authenticated.
 */
export function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    // Show a loading spinner while we check for a stored token
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  // If the user is authenticated, show the main app navigator.
  // Otherwise, show the login screen.
  return isAuthenticated ? <MainTabNavigator /> : <LoginScreen />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
}); 