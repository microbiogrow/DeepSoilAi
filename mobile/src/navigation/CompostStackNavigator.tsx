import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { CompostScreen } from '../screens/compost/CompostScreen';
import { CompostDetailScreen } from '../screens/compost/CompostDetailScreen';

const Stack = createStackNavigator();

export function CompostStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="CompostList" component={CompostScreen} options={{ title: 'Compost Piles' }} />
      <Stack.Screen name="CompostDetail" component={CompostDetailScreen} />
    </Stack.Navigator>
  );
} 