/**
 * Samples tab stack navigator.
 */

import { Stack, router } from 'expo-router';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { colors } from '@/theme';

export default function SamplesLayout() {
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
          title: 'Samples',
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/samples/create')}
              style={headerStyles.button}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={headerStyles.buttonText}>+ New</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <Stack.Screen name="create" options={{ title: 'Capture Sample', presentation: 'modal', headerBackTitle: 'Cancel' }} />
      <Stack.Screen name="[id]" options={{ title: 'Sample Detail' }} />
      <Stack.Screen name="dilutions/[id]" options={{ title: 'Dilutions' }} />
      <Stack.Screen name="report/[id]" options={{ title: 'CFLT Report' }} />
    </Stack>
  );
}

const headerStyles = StyleSheet.create({
  button: { paddingHorizontal: 4, paddingVertical: 4 },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '600' },
});
