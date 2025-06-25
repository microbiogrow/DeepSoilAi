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
import { ApiResponse } from './src/types';
import { theme } from './src/theme';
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

export type MainTabParamList = {
  Dashboard: undefined;
  Soil: undefined;
  Compost: undefined;
  Plants: undefined;
  Settings: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Simple Login Screen Component
function LoginScreen() {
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

// Backend connection test function (temporarily disabled)
const testBackendConnection = async () => {
  Alert.alert(
    '🔍 Backend Connection Test', 
    'Backend integration is being set up. This feature will be available soon!',
    [{ text: 'OK' }]
  );
};

// Electric Dashboard Screen Component
function DashboardScreen() {
  return (
    <ScrollView style={styles.screenContainer}>
      {/* Welcome Section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Welcome back! 🚀</Text>
        <Text style={styles.cardText}>
          {new Date().toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </Text>
      </View>
      
      {/* Metrics Grid */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📊 Your Overview</Text>
        <View style={styles.actionGrid}>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>24</Text>
            <Text style={styles.dashboardMetricLabel}>Soil Samples</Text>
            <Text style={styles.actionIcon}>🔬</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>3</Text>
            <Text style={styles.dashboardMetricLabel}>Compost Piles</Text>
            <Text style={styles.actionIcon}>♻️</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>18</Text>
            <Text style={styles.dashboardMetricLabel}>Plants Tracked</Text>
            <Text style={styles.actionIcon}>🌿</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>5</Text>
            <Text style={styles.dashboardMetricLabel}>Recent Analyses</Text>
            <Text style={styles.actionIcon}>📊</Text>
          </View>
        </View>
      </View>
      
      {/* Quick Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>⚡ Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>📷</Text>
            <Text style={styles.actionText}>Analyze Soil</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🌿</Text>
            <Text style={styles.actionText}>Add Plant</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>♻️</Text>
            <Text style={styles.actionText}>Check Compost</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>📊</Text>
            <Text style={styles.actionText}>View Reports</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      {/* Coming Soon Features */}
      <View style={styles.successMessage}>
        <Text style={styles.successText}>🚀 Enhanced Dashboard Coming Soon</Text>
        <Text style={styles.successSubtext}>
          Real-time soil data, AI analysis results, and comprehensive plant management tools.
        </Text>
      </View>
    </ScrollView>
  );
}

// Enhanced Soil Analysis Screen with Camera Integration
function SoilScreen() {
  const [samples, setSamples] = useState([
    { id: '1', location: 'Garden A', date: '2024-01-15', pH: 6.8, nitrogen: 'Medium', phosphorus: 'High', potassium: 'Low' },
    { id: '2', location: 'Garden B', date: '2024-01-10', pH: 7.2, nitrogen: 'High', phosphorus: 'Medium', potassium: 'Medium' },
  ]);
  const [showCamera, setShowCamera] = useState(false);

  // Handle camera image capture
  const handleImageCaptured = (imageUri: string) => {
    console.log('Image captured:', imageUri);
    // Add new sample with captured image
    const newSample = {
      id: Date.now().toString(),
      location: 'New Sample',
      date: new Date().toISOString().split('T')[0],
      pH: 0,
      nitrogen: 'Analyzing...',
      phosphorus: 'Analyzing...',
      potassium: 'Analyzing...',
      imageUri: imageUri,
    };
    setSamples(prev => [newSample, ...prev]);
  };

  // Show camera screen when user wants to take photo
  if (showCamera) {
    return (
      <UniversalCameraScreen
        mode="soil"
        onImageCaptured={(imageUri, mode) => handleImageCaptured(imageUri)}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <ScrollView style={styles.screenContainer}>
      {/* Quick Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => setShowCamera(true)}
          >
            <Text style={styles.actionIcon}>📷</Text>
            <Text style={styles.actionText}>Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🔬</Text>
            <Text style={styles.actionText}>New Analysis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>📊</Text>
            <Text style={styles.actionText}>View Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🎯</Text>
            <Text style={styles.actionText}>Recommendations</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Samples */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recent Samples</Text>
        {samples.map((sample) => (
          <View key={sample.id} style={styles.sampleItem}>
            <View style={styles.sampleHeader}>
              <Text style={styles.sampleLocation}>{sample.location}</Text>
              <Text style={styles.sampleDate}>{sample.date}</Text>
            </View>
            <View style={styles.sampleMetrics}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>pH</Text>
                <Text style={styles.metricValue}>{sample.pH || 'N/A'}</Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>N</Text>
                <Text style={[styles.metricValue, { 
                  color: sample.nitrogen === 'High' ? '#10b981' : 
                         sample.nitrogen === 'Medium' ? '#f59e0b' : 
                         sample.nitrogen === 'Analyzing...' ? '#94a3b8' : '#ec4899' 
                }]}>
                  {sample.nitrogen}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>P</Text>
                <Text style={[styles.metricValue, { 
                  color: sample.phosphorus === 'High' ? '#10b981' : 
                         sample.phosphorus === 'Medium' ? '#f59e0b' : 
                         sample.phosphorus === 'Analyzing...' ? '#94a3b8' : '#ec4899' 
                }]}>
                  {sample.phosphorus}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>K</Text>
                <Text style={[styles.metricValue, { 
                  color: sample.potassium === 'High' ? '#10b981' : 
                         sample.potassium === 'Medium' ? '#f59e0b' : 
                         sample.potassium === 'Analyzing...' ? '#94a3b8' : '#ec4899' 
                }]}>
                  {sample.potassium}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Analysis Tips */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💡 Analysis Tips</Text>
        <Text style={styles.tipText}>
          • Take photos in good lighting{'\n'}
          • Collect samples from multiple spots{'\n'}
          • Test soil when slightly moist{'\n'}
          • Compare results over time
        </Text>
      </View>

      <View style={styles.successMessage}>
        <Text style={styles.successText}>✅ Camera integration is now active!</Text>
        <Text style={styles.successSubtext}>Tap "Take Photo" to analyze soil samples</Text>
      </View>
    </ScrollView>
  );
}

function CompostScreen() {
  return (
    <View style={styles.screenContainer}>
      <View style={styles.placeholderCard}>
        <Text style={styles.placeholderIcon}>♻️</Text>
        <Text style={styles.placeholderTitle}>Compost Management</Text>
        <Text style={styles.placeholderText}>
          Smart compost monitoring, temperature tracking, turning schedules, 
          and ingredient management tools coming soon!
        </Text>
      </View>
    </View>
  );
}

// Enhanced Plants Screen with Camera Integration
function PlantsScreen() {
  const [plants, setPlants] = useState([
    { id: '1', name: 'Tomato Plant', variety: 'Cherry Tomato', planted: '2024-01-10', health: 'Excellent', stage: 'Flowering' },
    { id: '2', name: 'Basil', variety: 'Sweet Basil', planted: '2024-01-05', health: 'Good', stage: 'Growing' },
  ]);
  const [showCamera, setShowCamera] = useState(false);

  // Handle camera image capture for plant identification/logging
  const handleImageCaptured = (imageUri: string) => {
    console.log('Plant image captured:', imageUri);
    // Add new plant entry with captured image
    const newPlant = {
      id: Date.now().toString(),
      name: 'Unidentified Plant',
      variety: 'Identifying...',
      planted: new Date().toISOString().split('T')[0],
      health: 'Unknown',
      stage: 'Analyzing...',
      imageUri: imageUri,
    };
    setPlants(prev => [newPlant, ...prev]);
  };

  // Show camera screen when user wants to take photo
  if (showCamera) {
    return (
      <UniversalCameraScreen
        mode="plant"
        onImageCaptured={(imageUri, mode) => handleImageCaptured(imageUri)}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <ScrollView style={styles.screenContainer}>
      {/* Quick Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quick Actions</Text>
        <View style={styles.actionGrid}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => setShowCamera(true)}
          >
            <Text style={styles.actionIcon}>📷</Text>
            <Text style={styles.actionText}>Identify Plant</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🌿</Text>
            <Text style={styles.actionText}>Add Plant</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>💧</Text>
            <Text style={styles.actionText}>Water Schedule</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🏥</Text>
            <Text style={styles.actionText}>Health Check</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* My Plants */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>My Plants</Text>
        {plants.map((plant) => (
          <View key={plant.id} style={styles.plantItem}>
            <View style={styles.plantHeader}>
              <Text style={styles.plantName}>{plant.name}</Text>
              <Text style={styles.plantDate}>{plant.planted}</Text>
            </View>
            <Text style={styles.plantVariety}>{plant.variety}</Text>
            <View style={styles.plantMetrics}>
              <View style={styles.plantMetric}>
                <Text style={styles.metricLabel}>Health</Text>
                <Text style={[styles.metricValue, { 
                  color: plant.health === 'Excellent' ? '#2E7D32' : 
                         plant.health === 'Good' ? '#4CAF50' : 
                         plant.health === 'Unknown' ? '#666' : '#F57C00' 
                }]}>
                  {plant.health}
                </Text>
              </View>
              <View style={styles.plantMetric}>
                <Text style={styles.metricLabel}>Stage</Text>
                <Text style={[styles.metricValue, { 
                  color: plant.stage === 'Flowering' ? '#E91E63' : 
                         plant.stage === 'Growing' ? '#4CAF50' : 
                         plant.stage === 'Analyzing...' ? '#666' : '#2E7D32' 
                }]}>
                  {plant.stage}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Plant Care Tips */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🌿 Plant Care Tips</Text>
        <Text style={styles.tipText}>
          • Take photos in natural light for best identification{'\n'}
          • Include leaves, flowers, and overall plant shape{'\n'}
          • Check plants daily for pests and diseases{'\n'}
          • Monitor watering schedule and soil moisture
        </Text>
      </View>

      <View style={styles.successMessage}>
        <Text style={styles.successText}>✅ Plant identification is now active!</Text>
        <Text style={styles.successSubtext}>Tap "Identify Plant" to identify species and detect issues</Text>
      </View>
    </ScrollView>
  );
}

function SettingsScreen() {
  return (
    <ScrollView style={styles.screenContainer}>
      <View style={styles.settingsCard}>
        <Text style={styles.settingsTitle}>⚙️ Settings</Text>
        
        <TouchableOpacity style={styles.settingItem}>
          <Text style={styles.settingText}>🔔 Notifications</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.settingItem}>
          <Text style={styles.settingText}>🌙 Dark Mode</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.settingItem}>
          <Text style={styles.settingText}>📊 Export Data</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.settingItem}>
          <Text style={styles.settingText}>❓ Help & Support</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.settingItem, { backgroundColor: 'rgba(168,85,247,0.1)' }]}
          onPress={() => generateDebugReport()}
        >
          <Text style={styles.settingText}>🐛 Debug Camera</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.settingItem, { backgroundColor: 'rgba(34,211,238,0.1)' }]}
          onPress={() => testBackendConnection()}
        >
          <Text style={styles.settingText}>🔗 Test Backend</Text>
          <Text style={styles.settingArrow}>›</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.logoutButton}
          onPress={() => Alert.alert('Logout', 'Logout functionality coming soon!')}
        >
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

// Electric Tab Navigator Component - ENHANCED DESIGN
function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        // Custom electric-themed tab icons with emojis
        tabBarIcon: ({ focused, color }) => {
          let iconEmoji;
          let iconSize = getResponsiveValue(16, 20, 24); // Responsive icon size
          
          switch (route.name) {
            case 'Dashboard':
              iconEmoji = '🏠';
              break;
            case 'Soil':
              iconEmoji = '🔬';
              break;
            case 'Compost':
              iconEmoji = '♻️';
              break;
            case 'Plants':
              iconEmoji = '🌿';
              break;
            case 'Settings':
              iconEmoji = '⚙️';
              break;
            default:
              iconEmoji = '📱';
          }
          
                     return (
             <Text style={{
               fontSize: iconSize,
               // Electric glow for active icons
               textShadowColor: focused ? '#a855f7' : 'transparent',
               textShadowOffset: { width: 0, height: 0 },
               textShadowRadius: focused ? 6 : 0,
               opacity: focused ? 1 : 0.7,
               marginBottom: getResponsiveValue(2, 4, 6), // Responsive margin
             }}>
               {iconEmoji}
             </Text>
           );
         },
         tabBarActiveTintColor: '#a855f7', // Electric purple for active tabs
         tabBarInactiveTintColor: '#64748b', // Darker slate for inactive tabs
        tabBarLabelStyle: {
          fontSize: getResponsiveFontSize(11), // Responsive font size: 9/11/12
          fontWeight: '600',
          marginBottom: getResponsiveValue(4, 6, 8), // Responsive margin
          marginTop: getResponsiveValue(6, 8, 10), // Responsive margin
          // Electric glow for active tab (will be applied via activeTintColor)
          textShadowColor: '#a855f7',
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 3,
        },
        tabBarStyle: {
          backgroundColor: '#0f172a', // Dark slate background
          borderTopColor: 'rgba(168,85,247,0.3)', // Stronger purple electric border
          borderTopWidth: 2, // Thicker border for more definition
          paddingBottom: getResponsiveValue(6, 8, 12), // Responsive padding
          paddingTop: getResponsiveValue(8, 12, 16), // Responsive padding
          height: getResponsiveValue(65, 75, 85), // Responsive height
          // Enhanced electric glow effect
          shadowColor: '#a855f7',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.2,
          shadowRadius: 12,
          elevation: 12,
          // Add subtle background gradient effect through border
          borderStyle: 'solid',
        },
        tabBarItemStyle: {
          backgroundColor: 'transparent',
          borderRadius: getResponsiveValue(8, 12, 16), // Responsive border radius
          marginHorizontal: getResponsiveValue(2, 4, 6), // Responsive margin
          paddingVertical: getResponsiveValue(4, 6, 8), // Responsive padding
          // Add subtle hover effect
          borderWidth: 1,
          borderColor: 'transparent',
        },
        // Active tab styling
        tabBarActiveBackgroundColor: 'rgba(168,85,247,0.15)', // Subtle purple background for active
        // Enhanced header styling
        headerStyle: {
          backgroundColor: '#0f172a', // Dark slate header
          borderBottomColor: 'rgba(168,85,247,0.3)', // Stronger purple border
          borderBottomWidth: 2, // Thicker border
          // Enhanced header glow
          shadowColor: '#a855f7',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
          elevation: 8,
          height: getResponsiveValue(85, 95, 105), // Responsive header height
        },
        headerTintColor: '#2eb8f2', // Frontend gradient-like color
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: getResponsiveFontSize(18), // Responsive: 16/18/19
          // Using same gradient-like color as frontend logo
          color: '#2eb8f2', // Calculated blend of cyan-400 and blue-500
          // Sophisticated multi-layer shadow system to simulate gradient
          textShadowColor: '#3b82f6', // Blue-500 shadow (gradient end)
          textShadowOffset: { width: 1, height: 1 },
          textShadowRadius: 6,
          // Additional electric glow layers
          shadowColor: '#22d3ee', // Cyan-400 outer glow (gradient start)
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.4,
          shadowRadius: 12,
          elevation: 8,
        },
        headerTitleAlign: 'center', // Center align titles
      })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={DashboardScreen}
        options={{
          title: 'Home',
          headerTitle: '🍄 DeepSoil AI',
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen 
        name="Soil" 
        component={SoilScreen}
        options={{
          title: 'Soil',
          headerTitle: '🔬 Soil Analysis',
          tabBarLabel: 'Soil',
        }}
      />
      <Tab.Screen 
        name="Compost" 
        component={CompostScreen}
        options={{
          title: 'Compost',
          headerTitle: '♻️ Compost Management',
          tabBarLabel: 'Compost',
        }}
      />
      <Tab.Screen 
        name="Plants" 
        component={PlantsScreen}
        options={{
          title: 'Plants',
          headerTitle: '🌿 Plant Management',
          tabBarLabel: 'Plants',
        }}
      />
      <Tab.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{
          title: 'Settings',
          headerTitle: '⚙️ Settings',
          tabBarLabel: 'Settings',
        }}
      />
    </Tab.Navigator>
  );
}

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
    color: '#94a3b8',
  },
  
  plantVariety: {
    fontSize: theme.typography.fontSizes.m,
    color: '#22c55e', // Lighter green
    marginBottom: theme.getResponsiveValue(12, 16, 20),
  },
  
  plantMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
}); 