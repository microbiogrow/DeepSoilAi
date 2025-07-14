import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Platform,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { theme } from '../../theme';
import Button from '../../components/common/Button';
import { useAuth } from '../../auth/AuthContext';
import { useBiometricAuth } from '../../hooks/useBiometricAuth';
import { secureStorageService } from '../../services/storage/secureStorageService';
import authService from '../../services/auth/authService';
import AnimatedGradientText from '../../components/common/AnimatedGradientText';
import { LoginCredentials } from '../../services/auth/authService';

export function LoginScreen() {
  const { login, loginWithToken } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isBiometricSupported, isBiometricEnrolled, authenticate } = useBiometricAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const credentials: LoginCredentials = { email, password };
      await login(credentials);
    } catch (err: any) {
      setIsLoading(false);
      const errorMessage = err.message || 'An unexpected error occurred during login.';
      setError(errorMessage);
      Alert.alert('Login Failed', errorMessage);
    }
    // No need to set isLoading to false on success, as the screen will unmount.
  };

  const handleBiometricLogin = async () => {
    try {
      const result = await authenticate();
      if (result.success) {
        await loginWithToken();
      }
    } catch (err: any) {
      setError(err.message || 'Biometric authentication failed.');
      Alert.alert('Biometric Login Failed', 'Could not log you in with biometrics. Please use your password.');
    }
  };

  return (
    <View style={styles.screenContainer}>
      <View style={styles.loginCard}>
        <Text style={styles.logo}>🌿</Text>
        <AnimatedGradientText text="DeepSoil AI" style={styles.title} />
        <Text style={styles.subtitle}>Advanced soil analysis platform</Text>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#94A3B8"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#94A3B8"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {isLoading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : (
          <Button
            title="Sign In"
            variant="login"
            onPress={handleLogin}
            style={styles.loginButton}
          />
        )}

        {isBiometricSupported && isBiometricEnrolled && (
          <Button
            title="Use Biometrics"
            variant="outline"
            onPress={handleBiometricLogin}
            style={styles.loginButton}
          />
        )}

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
    width: '90%',
    backgroundColor: 'rgba(51,65,85,0.5)',
    borderRadius: theme.getResponsiveValue(theme.radius.xl, theme.radius.xxl, theme.radius.xxxl),
    padding: theme.getResponsiveValue(theme.spacing.xl, theme.spacing.xxl, theme.spacing.xxxl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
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
    textAlign: 'center',
    lineHeight: theme.getResponsiveValue(20, 24, 28),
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
  input: {
    width: '100%',
    alignSelf: 'stretch',
    backgroundColor: 'rgba(17, 24, 39, 0.8)',
    color: '#E2E8F0',
    paddingHorizontal: theme.spacing.l,
    paddingVertical: 15,
    borderRadius: theme.radius.m,
    marginBottom: theme.spacing.m,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    fontSize: theme.typography.fontSizes.m,
  },
  loginButton: {
    width: '100%',
    marginTop: theme.spacing.s,
    paddingVertical: 15,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: theme.typography.fontSizes.m,
    marginBottom: theme.spacing.m,
    textAlign: 'center',
  },
  demoText: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
}); 