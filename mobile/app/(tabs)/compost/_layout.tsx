/**
 * Compost tab stack navigator.
 */

import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function CompostLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Compost Piles' }} />
      <Stack.Screen name="[id]" options={{ title: 'Pile Detail' }} />
    </Stack>
  );
}
