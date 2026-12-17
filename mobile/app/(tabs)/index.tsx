/**
 * Dashboard — summary of all farm activity with real data.
 */

import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useAuth } from '@/lib/auth';
import { useDashboardData } from '@/hooks/useDashboard';
import { usePileList } from '@/hooks/usePiles';
import { useGardenBedList } from '@/hooks/useGarden';
import { useInventoryList } from '@/hooks/useInventory';
import { useSampleList } from '@/hooks/useSamples';

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, entitlements, isLoading, isError: dashboardError, refresh } = useDashboardData();
  const pilesQuery = usePileList();
  const bedsQuery = useGardenBedList();
  const inventoryQuery = useInventoryList();
  const samplesQuery = useSampleList();
  const piles = pilesQuery.data;
  const beds = bedsQuery.data;
  const inventory = inventoryQuery.data;
  const samples = samplesQuery.data;
  const isError = dashboardError || pilesQuery.isError || bedsQuery.isError || inventoryQuery.isError || samplesQuery.isError;

  const onRefresh = useCallback(async () => {
    await Promise.all([
      refresh(),
      pilesQuery.refetch(),
      bedsQuery.refetch(),
      inventoryQuery.refetch(),
      samplesQuery.refetch(),
    ]);
  }, [refresh, pilesQuery, bedsQuery, inventoryQuery, samplesQuery]);

  const greeting = user?.email?.split('@')[0] || 'there';

  // Compute stats
  const activePiles = piles?.filter((p) =>
    ['Active', 'Thermophilic', 'Mesophilic', 'Maturation'].includes(p.current_stage),
  ).length ?? 0;
  const totalPiles = piles?.length ?? 0;
  const totalBeds = beds?.length ?? 0;
  const totalSamples = samples?.length ?? 0;
  const bankedTokens = entitlements.data?.ai_credits_banked ?? 0;
  const monthlyRemaining = entitlements.data?.ai_credits_remaining_monthly ?? 0;

  if (isLoading && !piles && !beds) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isLoading || pilesQuery.isFetching || bedsQuery.isFetching || inventoryQuery.isFetching || samplesQuery.isFetching}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* Greeting */}
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome, {greeting}</Text>
        {profile.data?.user_role && (
          <Text style={styles.role}>
            {profile.data.user_role === 'admin' ? '🔧 Admin' : ''}
            {profile.data.user_role === 'consultant' ? '🌱 Consultant' : ''}
          </Text>
        )}
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalPiles}</Text>
          <Text style={styles.statLabel}>Piles</Text>
          {activePiles > 0 && (
            <Text style={styles.statSub}>{activePiles} active</Text>
          )}
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalBeds}</Text>
          <Text style={styles.statLabel}>Garden Beds</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalSamples}</Text>
          <Text style={styles.statLabel}>Samples</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {Number(inventory?.totals?.buckets ?? 0).toFixed(1)}
          </Text>
          <Text style={styles.statLabel}>Inventory</Text>
          <Text style={styles.statSub}>bucket equivalents</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{(bankedTokens + monthlyRemaining).toLocaleString()}</Text>
          <Text style={styles.statLabel}>Tokens</Text>
          {entitlements.data?.plan_name && (
            <Text style={styles.statSub}>{entitlements.data.plan_name}</Text>
          )}
        </View>
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/compost/create')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>🌱</Text>
          <Text style={styles.actionLabel}>New Pile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/garden/create')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>🏡</Text>
          <Text style={styles.actionLabel}>New Bed</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/xylo')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>🤖</Text>
          <Text style={styles.actionLabel}>Ask Xylo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/compost')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>📋</Text>
          <Text style={styles.actionLabel}>View Piles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/compost/inventory')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>🧺</Text>
          <Text style={styles.actionLabel}>Inventory</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/samples')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>🧪</Text>
          <Text style={styles.actionLabel}>Samples</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/(tabs)/samples/create')}
          activeOpacity={0.7}
        >
          <Text style={styles.actionIcon}>📍</Text>
          <Text style={styles.actionLabel}>Capture Sample</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Piles */}
      {piles && piles.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Recent Piles</Text>
          {piles.slice(0, 3).map((pile) => (
            <TouchableOpacity
              key={pile.id}
              style={styles.recentRow}
              onPress={() => router.push(`/(tabs)/compost/${pile.id}`)}
              activeOpacity={0.7}
            >
              <View style={styles.pileSwatch} />
              <View style={styles.recentContent}>
                <Text style={styles.recentName}>{pile.name}</Text>
                <Text style={styles.recentMeta}>{pile.current_stage}</Text>
              </View>
              {pile.safety_flag && <Text style={styles.safetyIcon}>⚠️</Text>}
            </TouchableOpacity>
          ))}
        </>
      )}

      {/* Error state */}
      {isError && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>Couldn't load some data. Pull to retry.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  centered: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.background, padding: spacing.lg,
  },
  loadingText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.sm },

  header: { gap: spacing.xs },
  greeting: { ...typography.h2, color: colors.text },
  role: { ...typography.bodySmall, color: colors.primary, fontWeight: '600' },

  // Stats
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statCard: {
    flex: 1, minWidth: 100, backgroundColor: colors.surface, borderRadius: 12,
    padding: spacing.md, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center',
  },
  statValue: { ...typography.h2, color: colors.primary, fontSize: 24 },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  statSub: { ...typography.caption, color: colors.textMuted, fontSize: 10 },

  // Quick Actions
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0, marginTop: spacing.sm },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionCard: {
    flex: 1, minWidth: 100, backgroundColor: colors.surface, borderRadius: 12,
    padding: spacing.md, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', gap: spacing.xs,
  },
  actionIcon: { fontSize: 24 },
  actionLabel: { ...typography.caption, color: colors.text, fontWeight: '600' },

  // Recent
  recentRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surface, borderRadius: 12,
    padding: spacing.md, borderWidth: 1, borderColor: colors.border,
    gap: spacing.sm,
  },
  pileSwatch: {
    width: 8, height: 32, borderRadius: 4, backgroundColor: colors.primary,
  },
  recentContent: { flex: 1 },
  recentName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  recentMeta: { ...typography.caption, color: colors.textMuted },
  safetyIcon: { fontSize: 16 },

  errorCard: {
    backgroundColor: colors.error + '10',
    borderRadius: 8, padding: spacing.md,
    borderWidth: 1, borderColor: colors.error + '30',
  },
  errorText: { ...typography.bodySmall, color: colors.error },
});
