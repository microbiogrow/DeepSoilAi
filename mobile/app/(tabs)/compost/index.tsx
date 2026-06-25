/**
 * Compost pile list screen.
 */

import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { colors, spacing, typography } from '@/theme';
import type { PileDetails } from '@/types';

// Placeholder data for UI scaffolding
const PLACEHOLDER_PILES: PileDetails[] = [
  {
    id: '1', user_id: '', name: 'Backyard Pile',
    current_stage: 'Active', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  },
  {
    id: '2', user_id: '', name: 'Garden Mix',
    current_stage: 'Thermophilic', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  },
];

export default function CompostListScreen() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
  };

  return (
    <FlatList
      data={PLACEHOLDER_PILES}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push(`/(tabs)/compost/${item.id}`)}
        >
          <Text style={styles.pileName}>{item.name}</Text>
          <Text style={styles.pileStage}>{item.current_stage}</Text>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No Compost Piles Yet</Text>
          <Text style={styles.emptyBody}>Tap + to create your first pile.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pileName: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  pileStage: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textSecondary,
  },
  emptyBody: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
