/**
 * Inventory stack inside the Compost tab.
 */

import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function InventoryLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Materials Inventory' }} />
      <Stack.Screen name="[lotId]" options={{ title: 'Inventory Lot' }} />
    </Stack>
  );
}
