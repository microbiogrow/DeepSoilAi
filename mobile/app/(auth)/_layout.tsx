/**
 * Auth group layout — unauthenticated screens (login, signup).
 */

import { Redirect, Stack } from 'expo-router';
import { colors } from '@/theme';
import { useAuth } from '@/lib/auth';

export default function AuthLayout() {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'fade',
      }}
    >
      <Stack.Screen name="login" />
    </Stack>
  );
}
