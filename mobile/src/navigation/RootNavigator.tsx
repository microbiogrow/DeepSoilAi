import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { NavigationContainer } from '@react-navigation/native';
import React from 'react';

import { LoginScreen } from '../screens/auth/LoginScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { CompostScreen } from '../screens/compost/CompostScreen';
import { SoilScreen } from '../screens/soil/SoilScreen';
import { PlantsScreen } from '../screens/plants/PlantsScreen';
import { SamplesScreen } from '../screens/samples/SamplesScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { useAuth } from '../auth/AuthContext';
import { LoadingScreen } from '../screens/auth/LoadingScreen';
import { ChatStackNavigator } from './ChatStackNavigator';
import { CompostStackNavigator } from './CompostStackNavigator';
import { ArTestScreen } from '../screens/ar/ArTestScreen';

// Define our stack and tab navigators
const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * Main application tabs for authenticated users.
 */
function MainTabs() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Compost" component={CompostStackNavigator} />
      <Tab.Screen name="Soil" component={SoilScreen} />
      <Tab.Screen name="Plants" component={PlantsScreen} />
      <Tab.Screen name="Samples" component={SamplesScreen} />
      <Tab.Screen name="Chat" component={ChatStackNavigator} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

/**
 * The root navigator manages the overall navigation flow of the app.
 * It displays the loading screen, authentication flow, or the main app
 * based on the user's authentication state.
 */
export function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  // if (isLoading) {
  //   // Show a loading screen while we check for an existing token
  //   return <LoadingScreen />;
  // }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Temporarily disabling auth flow to test AR screen */}
        <Stack.Screen name="ArTest" component={ArTestScreen} />
        {/* {isAuthenticated ? (
          // User is signed in, show the main app
          <Stack.Screen name="Main" component={MainTabs} />
        ) : (
          // User is not signed in, show the login screen
          <Stack.Screen name="Auth" component={LoginScreen} />
        )} */}
      </Stack.Navigator>
    </NavigationContainer>
  );
} 