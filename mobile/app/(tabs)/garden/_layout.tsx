/**
 * Garden tab stack navigator.
 */

import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function GardenLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Garden Beds' }} />
    </Stack>
  );
}
