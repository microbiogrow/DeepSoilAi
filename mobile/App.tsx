import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { 
  View, 
  Text, 
  StyleSheet, 
  ActivityIndicator, 
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Dimensions
} from 'react-native';
import UniversalCameraScreen from './src/components/camera/UniversalCameraScreen';
import { generateDebugReport } from './src/utils/debug';
import { healthService, HealthStatus } from './src/services/api/healthService';
import { ApiResponse, Plant, CompostPile } from './src/types';
import { theme } from './src/theme';
import { soilService, SoilAnalysisHistory } from './src/services/api/soilService';
import { plantService } from './src/services/api/plantService';
import { compostService } from './src/services/api/compostService';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { DashboardScreen } from './src/screens/dashboard/DashboardScreen';
import { SoilScreen } from './src/screens/soil/SoilScreen';
import { PlantsScreen } from './src/screens/plants/PlantsScreen';
import { CompostScreen } from './src/screens/compost/CompostScreen';
import { SettingsScreen } from './src/screens/settings/SettingsScreen';
import { MainTabNavigator } from './src/navigation/MainTabNavigator';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// import { apiClient } from './src/api/client';

// Get screen dimensions for responsive design
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Responsive breakpoints and utilities
const isSmallScreen = screenWidth < 375; // iPhone SE and smaller
const isMediumScreen = screenWidth >= 375 && screenWidth < 414; // Standard iPhones
const isLargeScreen = screenWidth >= 414; // iPhone Plus/Max and larger

// Responsive helper functions
const getResponsiveValue = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const getResponsivePadding = () => getResponsiveValue(12, 16, 20);
const getResponsiveMargin = () => getResponsiveValue(8, 12, 16);
const getResponsiveFontSize = (base: number) => getResponsiveValue(base - 2, base, base + 1);

// Navigation type definitions
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

// Create a client
const queryClient = new QueryClient();

// Main App Component
export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState<string | null>(null);

  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        // Simulate loading
        setTimeout(() => {
          setIsAuthenticated(true); // Skip login for now
          setIsLoading(false);
        }, 2000);
      } catch (error) {
        console.error('Auth check failed:', error);
        setIsLoading(false);
      }
    };

    checkAuthStatus();
  }, []);

  // Check backend health on startup
  useEffect(() => {
    const checkBackendHealth = async () => {
      console.log('Initiating backend health check...');
      const response: ApiResponse<HealthStatus> = await healthService.checkHealth();
      if (response.success && response.data) {
        setBackendStatus(`✅ Backend Connected: ${response.data.status}`);
      } else {
        setBackendStatus(`❌ Connection Failed: ${response.error?.message || 'Unknown error'}`);
      }
    };

    checkBackendHealth();
  }, []);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        <View style={styles.loadingCard}>
          <Text style={styles.loadingLogo}>🌿</Text>
          <Text style={styles.loadingTitle}>DeepSoil AI</Text>
          <Text style={styles.loadingSubtitle}>Advanced soil intelligence platform</Text>
          <ActivityIndicator size="large" color="#a855f7" style={styles.loadingIndicator} />
        </View>
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <NavigationContainer>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        
        {/* Backend Status Indicator */}
        {backendStatus && (
          <View style={[
            styles.backendStatusContainer, 
            { backgroundColor: backendStatus.includes('✅') ? theme.colors.successBg : theme.colors.errorBg }
          ]}>
            <Text style={[
              styles.backendStatusText,
              { color: backendStatus.includes('✅') ? theme.colors.successText : theme.colors.errorText }
            ]}>
              {backendStatus}
            </Text>
          </View>
        )}

        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isAuthenticated ? (
            <Stack.Screen name="Main" component={MainTabNavigator} />
          ) : (
            <Stack.Screen name="Auth" component={LoginScreen} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  // =============================================================================
  // ELECTRIC THEME SYSTEM - "Sexy Oozing Neon Electric" Aesthetic
  // ENHANCED WITH RESPONSIVE MOBILE DESIGN
  // =============================================================================
  // 
  // RESPONSIVE BREAKPOINTS:
  // - Small screens (< 375px): iPhone SE and smaller - Compact layout
  // - Medium screens (375-414px): Standard iPhones - Balanced layout  
  // - Large screens (> 414px): iPhone Plus/Max - Spacious layout
  //
  // KEY RESPONSIVE FEATURES:
  // - Dynamic padding/margins based on screen size
  // - Responsive font sizes with getResponsiveFontSize()
  // - Action buttons: Full width on small screens, 48% on larger
  // - Dashboard metrics: Stack vertically on small screens
  // - Responsive gaps and spacing throughout
  // =============================================================================
  
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  
  // Loading Screen with Electric Aesthetic
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  
  loadingCard: {
    backgroundColor: theme.colors.cardBackground,
    padding: theme.getResponsiveValue(theme.spacing.xxl, 40, 48),
    borderRadius: theme.getResponsiveValue(theme.radius.xl, theme.radius.xxl, theme.radius.xxl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
    marginHorizontal: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
  },
  
  loadingLogo: {
    fontSize: theme.getResponsiveValue(48, 64, 72),
    marginBottom: theme.spacing.xl,
    // Electric glow for emoji (iOS only - Android doesn't support textShadow well)
    ...(Platform.OS === 'ios' && {
      textShadowColor: theme.colors.primary,
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 10,
    }),
  },
  
  loadingTitle: {
    fontSize: theme.typography.fontSizes.xxxl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: theme.palette.gradientMid,
    marginBottom: theme.spacing.m,
    textAlign: 'center',
    textShadowColor: theme.palette.gradientEnd,
    shadowColor: theme.palette.gradientStart,
  },
  
  loadingSubtitle: {
    fontSize: theme.typography.fontSizes.l,
    color: theme.colors.textAccent,
    textAlign: 'center',
    marginBottom: 30,
    opacity: 0.9,
  },
  
  loadingIndicator: {
    marginTop: theme.spacing.xl,
  },
  
  // Screen Containers with Electric Dark Theme - RESPONSIVE
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
  },
  
  screenTitle: {
    fontSize: theme.typography.fontSizes.xxl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: theme.colors.primary,
    marginBottom: theme.getResponsiveValue(theme.spacing.l, theme.spacing.xl, theme.spacing.xxl),
    textAlign: 'center',
    // Electric text glow
    textShadowColor: theme.colors.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  
  // Electric Card System - RESPONSIVE
  card: {
    backgroundColor: theme.colors.cardBackground,
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    // Electric glow effect
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 5,
  },
  
  // Themed Card Variations
  emeraldCard: {
    backgroundColor: theme.colors.cardEmerald,
    borderColor: theme.colors.borderSuccess,
    shadowColor: theme.colors.success,
  },
  
  cyanCard: {
    backgroundColor: theme.colors.cardBackground,
    borderColor: theme.colors.borderCyan,
    shadowColor: theme.colors.secondary,
  },
  
  magentaCard: {
    backgroundColor: theme.colors.cardBackground,
    borderColor: theme.colors.borderMagenta,
    shadowColor: theme.colors.error,
  },
  
  cardTitle: {
    fontSize: theme.typography.fontSizes.xl,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textAccent,
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    // Subtle glow
    textShadowColor: theme.colors.textAccent,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  
  cardText: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textPrimary,
    lineHeight: theme.getResponsiveValue(18, 20, 22),
  },
  
  // Electric Action Grid System - RESPONSIVE
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.getResponsiveValue(8, 12, 16), // Responsive gap
    justifyContent: 'space-between',
  },
  
  actionButton: {
    backgroundColor: theme.palette.slateTransparentLight,
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    alignItems: 'center',
    justifyContent: 'center',
    width: isSmallScreen ? '100%' : '48%', // Full width on small screens, half on larger
    minHeight: theme.getResponsiveValue(70, 80, 90),
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    // Electric glow
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
    // Add margin bottom for small screens when full width
    marginBottom: isSmallScreen ? theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l) : 0,
  },
  
  actionIcon: {
    fontSize: theme.getResponsiveValue(20, 24, 28),
    marginBottom: theme.getResponsiveValue(theme.spacing.xs, theme.spacing.s, theme.spacing.m),
    // Electric glow for emojis
    textShadowColor: theme.colors.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  
  actionText: {
    fontSize: theme.typography.fontSizes.s,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  
  // Emerald Theme Buttons
  emeraldButton: {
    backgroundColor: '#059669', // Emerald base
    borderColor: 'rgba(16,185,129,0.5)',
    shadowColor: '#10b981',
  },
  
  // Cyan Theme Buttons
  cyanButton: {
    backgroundColor: '#0891b2', // Cyan base
    borderColor: 'rgba(34,211,238,0.5)',
    shadowColor: '#22d3ee',
  },
  
  // Magenta Premium Buttons
  magentaButton: {
    backgroundColor: '#c2410c', // Orange-magenta base
    borderColor: 'rgba(236,72,153,0.5)',
    shadowColor: '#ec4899',
  },
  
  // Metrics and Data Display - RESPONSIVE
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.getResponsiveValue(12, 16, 20), // Responsive margin
  },
  
  metric: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: theme.getResponsiveValue(4, 8, 12), // Responsive padding
  },
  
  metricLabel: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8', // Slate gray
    marginBottom: theme.getResponsiveValue(2, 4, 6), // Responsive margin
    fontWeight: theme.typography.fontWeights.normal as '500',
    textAlign: 'center', // Center align for better mobile layout
  },
  
  metricValue: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.bold as '700',
    textAlign: 'center', // Center align for better mobile layout
    // Electric glow for values
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 3,
  },
  
  // Sample and Item Cards - RESPONSIVE
  sampleItem: {
    backgroundColor: 'rgba(51,65,85,0.3)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(6, 8, 12), // Responsive border radius
    padding: theme.getResponsiveValue(12, 16, 20), // Responsive padding
    marginBottom: theme.getResponsiveValue(8, 12, 16), // Responsive margin
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)', // Subtle purple border
    // Subtle glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  
  sampleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.getResponsiveValue(6, 8, 12), // Responsive margin
  },
  
  sampleName: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: '#e2e8f0', // Light slate
  },
  
  sampleDate: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8', // Slate gray
  },
  
  sampleLocation: {
    fontSize: theme.typography.fontSizes.m,
    color: '#22d3ee', // Electric cyan
    marginBottom: theme.getResponsiveValue(8, 12, 16), // Responsive margin
    // Subtle glow
    textShadowColor: '#22d3ee',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 2,
  },

  // Sample Metrics - RESPONSIVE
  sampleMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.getResponsiveValue(8, 12, 16), // Responsive margin
    gap: theme.getResponsiveValue(4, 8, 12), // Responsive gap between metrics
  },
  
  // Plant-specific styles
  plantItem: {
    backgroundColor: '#0f172a', // Dark blue-gray background
    borderColor: 'rgba(16,185,129,0.2)', // Emerald border
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    shadowColor: '#10b981', // Emerald glow
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  
  plantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.getResponsiveValue(8, 12, 16),
  },
  
  plantName: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: '#10b981', // Emerald
    // Emerald glow
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 3,
  },

  plantDate: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
  },
  
  plantVariety: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textSecondary,
    marginBottom: theme.getResponsiveValue(8, 12, 16),
  },
  
  plantMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: theme.getResponsiveValue(8, 12, 16),
    gap: theme.getResponsiveValue(4, 8, 12),
  },
  
  plantMetric: {
    alignItems: 'center',
    flex: 1,
  },
  
  // Success and Status Messages
  successMessage: {
    backgroundColor: '#10b9811a', // Light emerald background
    borderRadius: theme.getResponsiveValue(12, 16, 20),
    padding: theme.getResponsiveValue(16, 20, 24),
    marginTop: theme.getResponsiveValue(20, 24, 28),
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.3)', // Emerald border
    alignItems: 'center',
    // Emerald glow
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  
  successText: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: '#10b981', // Emerald
    marginBottom: theme.getResponsiveValue(4, 6, 8),
    // Emerald glow
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  
  successSubtext: {
    fontSize: theme.typography.fontSizes.m,
    color: '#22c55e', // Lighter green
    textAlign: 'center',
  },
  
  // Tips and Information Text
  tipText: {
    fontSize: theme.typography.fontSizes.m,
    color: '#cbd5e1', // Light slate
    lineHeight: theme.getResponsiveValue(22, 24, 26),
  },
  
  // Settings Screen Specific Styles
  settingsCard: {
    backgroundColor: 'rgba(51,65,85,0.5)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.2)', // Purple border
    // Electric glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 5,
  },
  
  settingsTitle: {
    fontSize: theme.typography.fontSizes.xxl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: '#a855f7', // Electric purple
    marginBottom: theme.getResponsiveValue(theme.spacing.m, theme.spacing.xl, theme.spacing.xxl),
    textAlign: 'center',
    // Electric glow
    textShadowColor: '#a855f7',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  
  settingItem: {
    backgroundColor: 'rgba(51,65,85,0.3)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)', // Subtle purple border
    // Subtle interaction glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  
  settingText: {
    fontSize: theme.typography.fontSizes.l,
    color: '#e2e8f0', // Light slate
    fontWeight: theme.typography.fontWeights.normal as '500',
  },
  
  // Placeholder Cards (for features not yet implemented)
  placeholderCard: {
    backgroundColor: 'rgba(51,65,85,0.3)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(theme.radius.xl, theme.radius.xxl, theme.radius.xxxl),
    padding: theme.getResponsiveValue(theme.spacing.xl, theme.spacing.xxl, theme.spacing.xxxl),
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(168,85,247,0.2)', // Purple border
    borderStyle: 'dashed', // Dashed border for "coming soon" feel
    // Subtle glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  
  placeholderIcon: {
    fontSize: theme.getResponsiveValue(48, 64, 72),
    marginBottom: theme.getResponsiveValue(16, 20, 24),
    // Electric glow for placeholder emojis
    textShadowColor: '#a855f7',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  
  placeholderTitle: {
    fontSize: theme.typography.fontSizes.xl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: '#22d3ee', // Electric cyan
    marginBottom: theme.getResponsiveValue(12, 16, 20),
    textAlign: 'center',
    // Cyan glow
    textShadowColor: '#22d3ee',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  
  placeholderText: {
    fontSize: theme.typography.fontSizes.m,
    color: '#94a3b8', // Slate gray
    textAlign: 'center',
    lineHeight: theme.getResponsiveValue(20, 22, 24),
  },
  
  // Dashboard Metrics Cards - RESPONSIVE
  dashboardMetric: {
    backgroundColor: 'rgba(51,65,85,0.4)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.2)', // Purple border
    // Electric glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    minHeight: theme.getResponsiveValue(80, 100, 120), // Responsive height
    justifyContent: 'center',
    // Make metrics stack vertically on small screens
    width: isSmallScreen ? '100%' : '48%',
    marginBottom: isSmallScreen ? theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l) : 0,
  },
  
  dashboardMetricValue: {
    fontSize: theme.getResponsiveValue(20, 24, 28), // Responsive font size
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: '#10b981', // Emerald for positive metrics
    marginBottom: theme.getResponsiveValue(2, 4, 6), // Responsive margin
    // Emerald glow
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  
  dashboardMetricLabel: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8', // Slate gray
    textAlign: 'center',
    fontWeight: theme.typography.fontWeights.normal as '500',
    lineHeight: theme.getResponsiveValue(14, 16, 18), // Responsive line height
  },
  
  // Login Screen Electric Styling - RESPONSIVE
  loginCard: {
    backgroundColor: 'rgba(51,65,85,0.5)', // Semi-transparent slate
    borderRadius: theme.getResponsiveValue(theme.radius.xl, theme.radius.xxl, theme.radius.xxxl),
    padding: theme.getResponsiveValue(theme.spacing.xl, theme.spacing.xxl, theme.spacing.xxxl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.3)', // Purple border
    // Strong electric glow for login
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
    marginHorizontal: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    maxWidth: isSmallScreen ? '100%' : 400, // Limit width on larger screens
  },
  
  logo: {
    fontSize: theme.getResponsiveValue(48, 64, 72), // Responsive logo size
    marginBottom: theme.getResponsiveValue(16, 20, 24), // Responsive margin
    // Strong glow for logo
    textShadowColor: '#10b981',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  
  title: {
    fontSize: theme.typography.fontSizes.xxxl,
    fontWeight: theme.typography.fontWeights.bold as '700',
    // Using a mid-point between cyan-400 (#22d3ee) and blue-500 (#3b82f6) to simulate gradient
    color: '#2eb8f2', // Calculated blend of frontend gradient colors
    marginBottom: theme.getResponsiveValue(6, 8, 12), // Responsive margin
    textAlign: 'center', // Center align for better mobile layout
    // Sophisticated multi-layer shadow system to simulate gradient
    textShadowColor: '#3b82f6', // Blue-500 shadow (gradient end)
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 8,
    // Additional electric glow layers
    shadowColor: '#22d3ee', // Cyan-400 outer glow (gradient start)
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 12,
  },
  
  subtitle: {
    fontSize: theme.typography.fontSizes.xl,
    color: '#22d3ee', // Electric cyan
    marginBottom: theme.getResponsiveValue(24, 32, 40), // Responsive margin
    textAlign: 'center',
    lineHeight: theme.getResponsiveValue(20, 24, 28), // Responsive line height
  },
  
  loginButton: {
    backgroundColor: '#7c3aed', // Electric purple
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    paddingVertical: theme.getResponsiveValue(16, 20, 24),
    paddingHorizontal: theme.getResponsiveValue(32, 40, 48),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.5)',
    // Strong button glow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
    elevation: 6,
    marginBottom: theme.getResponsiveValue(20, 24, 28),
  },
  
  loginButtonText: {
    color: '#ffffff',
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    // Button text glow
    textShadowColor: '#a855f7',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  
  demoText: {
    fontSize: theme.typography.fontSizes.s,
    color: '#94a3b8', // Slate gray
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Missing styles that were causing errors (non-duplicates only)
  settingArrow: {
    fontSize: theme.typography.fontSizes.l,
    color: '#94a3b8',
  },

  logoutButton: {
    backgroundColor: '#dc2626',
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    paddingVertical: theme.getResponsiveValue(12, 16, 20),
    paddingHorizontal: theme.getResponsiveValue(24, 32, 40),
    marginTop: theme.getResponsiveValue(20, 24, 28),
    alignItems: 'center',
  },

  logoutText: {
    color: '#ffffff',
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
  },

  backendStatusContainer: {
    paddingVertical: theme.getResponsiveValue(8, 12, 16),
    paddingHorizontal: theme.getResponsiveValue(16, 20, 24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  backendStatusText: {
    fontSize: theme.typography.fontSizes.s,
    fontWeight: theme.typography.fontWeights.normal as '500',
    textAlign: 'center',
  },

  errorText: {
    color: theme.colors.textError,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    padding: theme.spacing.l,
  },

  compostItem: {
    backgroundColor: theme.palette.slateTransparentLight,
    padding: theme.spacing.m,
    borderRadius: theme.radius.m,
    marginBottom: theme.spacing.m,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.success,
  },

  compostHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.s,
  },

  compostName: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textPrimary,
  },
  
  compostStatus: {
    fontSize: theme.typography.fontSizes.s,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.palette.white,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.s,
    borderRadius: theme.radius.l,
    overflow: 'hidden', // Ensures border radius is applied to background
  },

  compostDate: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
  },

  // Settings Screen Specific Styles
  settingRow: {
    flexDirection: 'row',
  },
}); 