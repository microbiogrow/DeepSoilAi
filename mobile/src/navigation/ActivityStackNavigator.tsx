import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { ActivityStackParamList } from '../types';
import { ActivityScreen } from '../screens/activity/ActivityScreen';

const Stack = createStackNavigator<ActivityStackParamList>();

export function ActivityStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="ActivityList" 
        component={ActivityScreen} 
        options={{ title: 'Activity' }} 
      />
    </Stack.Navigator>
  );
}
