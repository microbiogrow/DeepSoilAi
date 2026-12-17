/**
 * Garden tab stack navigator.
 */

import { Stack, router } from 'expo-router';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { colors } from '@/theme';

export default function GardenLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Garden Beds',
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/garden/create')}
              style={headerStyles.button}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={headerStyles.buttonText}>+ New</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Bed Detail' }} />
      <Stack.Screen
        name="create"
        options={{
          title: 'New Bed',
          presentation: 'modal',
          headerBackTitle: 'Cancel',
        }}
      />
      <Stack.Screen
        name="facility/create"
        options={{
          title: 'New Facility',
          presentation: 'modal',
          headerBackTitle: 'Cancel',
        }}
      />
      <Stack.Screen
        name="add-plant"
        options={{
          title: 'Add Planting',
          presentation: 'modal',
          headerBackTitle: 'Cancel',
        }}
      />
    </Stack>
  );
}

const headerStyles = StyleSheet.create({
  button: { paddingHorizontal: 4, paddingVertical: 4 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
});
