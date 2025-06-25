import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { theme } from '../../theme';

export function LoginScreen() {
  return (
    <View style={styles.screenContainer}>
      <View style={styles.loginCard}>
        <Text style={styles.logo}>🌿</Text>
        <Text style={styles.title}>DeepSoil AI</Text>
        <Text style={styles.subtitle}>Advanced soil analysis platform</Text>

        <TouchableOpacity
          style={styles.loginButton}
          onPress={() => Alert.alert('Login', 'Authentication coming soon!')}
        >
          <Text style={styles.loginButtonText}>Sign In</Text>
        </TouchableOpacity>

        <Text style={styles.demoText}>Demo Mode - Full features coming soon!</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginCard: {
    backgroundColor: 'rgba(51,65,85,0.5)',
    borderRadius: theme.getResponsiveValue(theme.radius.xl, theme.radius.xxl, theme.radius.xxxl),
    padding: theme.getResponsiveValue(theme.spacing.xl, theme.spacing.xxl, theme.spacing.xxxl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.3)',
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
    marginHorizontal: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    maxWidth: 400,
  },
  logo: {
    fontSize: theme.getResponsiveValue(48, 64, 72),
    marginBottom: theme.getResponsiveValue(16, 20, 24),
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  title: {
    fontSize: theme.typography.fontSizes.xxxl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: '#2eb8f2',
    marginBottom: theme.getResponsiveValue(6, 8, 12),
    textAlign: 'center',
    textShadowColor: '#3b82f6',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 8,
    shadowColor: '#22d3ee',
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 12,
  },
  subtitle: {
    fontSize: theme.typography.fontSizes.l,
    color: '#22d3ee',
    marginBottom: theme.getResponsiveValue(24, 32, 40),
    textAlign: 'center',
    lineHeight: theme.getResponsiveValue(20, 24, 28),
  },
  loginButton: {
    backgroundColor: '#7c3aed',
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    paddingVertical: theme.getResponsiveValue(16, 20, 24),
    paddingHorizontal: theme.getResponsiveValue(32, 40, 48),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.5)',
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 6,
    marginBottom: theme.spacing.xl,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    textShadowColor: '#a855f7',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  demoText: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
}); 