/**
 * Compost tab stack navigator.
 */

import { Stack, router } from 'expo-router';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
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
      <Stack.Screen
        name="index"
        options={{
          title: 'Compost Piles',
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/compost/create')}
              style={headerStyles.button}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={headerStyles.buttonText}>+ New</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Pile Detail' }} />
      <Stack.Screen
        name="create"
        options={{
          title: 'New Pile',
          presentation: 'modal',
          headerBackTitle: 'Cancel',
        }}
      />
    </Stack>
  );
}

const headerStyles = StyleSheet.create({
  button: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});
