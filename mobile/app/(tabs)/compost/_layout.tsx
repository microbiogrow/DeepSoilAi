/**
 * Compost tab stack navigator.
 */

import { Stack, router } from 'expo-router';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { colors } from '@/theme';

export default function CompostLayout() {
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
          title: 'Compost Piles',
          headerRight: () => (
            <View style={headerStyles.row}>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/compost/inventory')}
                style={headerStyles.button}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={headerStyles.buttonText}>Inventory</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/compost/create')}
                style={headerStyles.button}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={headerStyles.buttonText}>+ New</Text>
              </TouchableOpacity>
            </View>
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
      <Stack.Screen name="inventory" options={{ headerShown: false }} />
    </Stack>
  );
}

const headerStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  buttonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
});
