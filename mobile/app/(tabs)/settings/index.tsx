/**
 * Settings screen — profile, tokens, plan, sign out.
 */

import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { colors, spacing, typography } from '@/theme';
import { useDashboardData } from '@/hooks/useDashboard';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { entitlements, profile } = useDashboardData();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const tokens = entitlements.data;
  const userProfile = profile.data;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Account */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{user?.email ?? 'Not signed in'}</Text>
        </View>
        {userProfile?.user_role && (
          <View style={styles.row}>
            <Text style={styles.label}>Role</Text>
            <Text style={styles.value}>{userProfile.user_role}</Text>
          </View>
        )}
        {userProfile?.created_at && (
          <View style={styles.row}>
            <Text style={styles.label}>Member since</Text>
            <Text style={styles.value}>
              {new Date(userProfile.created_at).toLocaleDateString()}
            </Text>
          </View>
        )}
      </View>

      {/* Plan & Tokens */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Plan & Tokens</Text>
        {tokens?.plan_name ? (
          <View style={styles.row}>
            <Text style={styles.label}>Plan</Text>
            <Text style={styles.value}>{tokens.plan_name}</Text>
          </View>
        ) : null}
        {tokens?.subscription_status && (
          <View style={styles.row}>
            <Text style={styles.label}>Status</Text>
            <Text style={styles.value}>{tokens.subscription_status}</Text>
          </View>
        )}
        {tokens?.ai_credits_remaining_monthly != null && (
          <View style={styles.row}>
            <Text style={styles.label}>Monthly</Text>
            <Text style={styles.value}>
              {tokens.ai_credits_remaining_monthly.toLocaleString()} / {tokens.ai_credits_monthly_allowance?.toLocaleString() ?? '—'}
            </Text>
          </View>
        )}
        {tokens?.ai_credits_banked != null && tokens.ai_credits_banked > 0 && (
          <View style={styles.row}>
            <Text style={styles.label}>Banked</Text>
            <Text style={[styles.value, styles.banked]}>
              {tokens.ai_credits_banked.toLocaleString()}
            </Text>
          </View>
        )}
      </View>

      {/* App */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>App</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Version</Text>
          <Text style={styles.value}>1.0.0</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Build</Text>
          <Text style={styles.value}>Expo SDK 56</Text>
        </View>
      </View>

      {!user && (
        <TouchableOpacity
          style={styles.signInButton}
          onPress={() => router.replace('/(auth)/login')}
        >
          <Text style={styles.signInText}>Sign In</Text>
        </TouchableOpacity>
      )}

      {/* Sign Out */}
      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>DeepSoilAI © 2026</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  section: {
    backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  sectionTitle: {
    ...typography.label, color: colors.textSecondary,
    marginBottom: spacing.md, textTransform: 'none', letterSpacing: 0,
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  label: { ...typography.body, color: colors.text },
  value: { ...typography.body, color: colors.textSecondary },
  banked: { color: colors.success, fontWeight: '600' },
  signInButton: {
    backgroundColor: colors.primary, borderRadius: 8,
    paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.md,
  },
  signInText: { ...typography.body, color: colors.white, fontWeight: '600' },
  signOutButton: {
    backgroundColor: colors.error, borderRadius: 8,
    paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.md,
  },
  signOutText: { ...typography.body, color: colors.white, fontWeight: '600' },
  footer: {
    ...typography.caption, color: colors.textMuted,
    textAlign: 'center', marginTop: spacing.md,
  },
});
