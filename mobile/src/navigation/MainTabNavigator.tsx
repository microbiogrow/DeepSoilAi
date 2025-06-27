import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, Platform } from 'react-native';
import { theme } from '../theme';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { SoilScreen } from '../screens/soil/SoilScreen';
import { CompostScreen } from '../screens/compost/CompostScreen';
import { PlantsScreen } from '../screens/plants/PlantsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { MainTabParamList } from '../types';
import { SampleStackNavigator } from './SampleStackNavigator';

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.cardBackground,
          borderTopColor: theme.colors.borderPrimary,
          paddingTop: theme.getResponsiveValue(6, 8, 10),
          paddingBottom: Platform.OS === 'ios' ? 20 : 10,
          height: Platform.OS === 'ios' ? 90 : 70,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName = '';
          if (route.name === 'Dashboard') iconName = '📊';
          else if (route.name === 'Soil') iconName = '🔬';
          else if (route.name === 'Compost') iconName = '♻️';
          else if (route.name === 'Plants') iconName = '🌿';
          else if (route.name === 'Samples') iconName = '🧪';
          else if (route.name === 'Settings') iconName = '⚙️';

          return (
            <Text
              style={{
                fontSize: focused ? 28 : 24,
                opacity: focused ? 1 : 0.6,
                textShadowColor: focused ? theme.colors.primary : 'transparent',
                textShadowRadius: 8,
              }}
            >
              {iconName}
            </Text>
          );
        },
        tabBarLabel: ({ focused, color }) => {
          return (
            <Text
              style={{
                color: focused ? theme.colors.textAccent : theme.colors.textSecondary,
                fontSize: theme.typography.fontSizes.xs,
                fontWeight: focused
                  ? theme.typography.fontWeights.semiBold as '600'
                  : theme.typography.fontWeights.normal as '400',
              }}
            >
              {route.name}
            </Text>
          );
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Soil" component={SoilScreen} />
      <Tab.Screen name="Compost" component={CompostScreen} />
      <Tab.Screen name="Plants" component={PlantsScreen} />
      <Tab.Screen name="Samples" component={SampleStackNavigator} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
} 