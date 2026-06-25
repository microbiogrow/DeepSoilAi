/**
 * Garden beds list screen — fetches real data.
 */

import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useGardenBedList } from '@/hooks/useGarden';

export default function GardenListScreen() {
  const router = useRouter();
  const { data: beds, isLoading, isError, error, refetch } = useGardenBedList();

  const onRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading beds...</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load beds</Text>
        <Text style={styles.errorBody}>
          {error instanceof Error ? error.message : 'An unknown error occurred'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={beds ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={onRefresh} tintColor={colors.primary} />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push(`/(tabs)/garden/${item.id}`)}
          activeOpacity={0.7}
        >
          <View style={styles.cardContent}>
            <Text style={styles.bedName} numberOfLines={1}>{item.name}</Text>
            {item.description ? (
              <Text style={styles.bedDesc} numberOfLines={2}>{item.description}</Text>
            ) : null}
            <View style={styles.metaRow}>
              {item.type && <Text style={styles.meta}>{item.type}</Text>}
              {item.length && item.width && (
                <Text style={styles.meta}>{item.length}×{item.width} ft</Text>
              )}
              {item.sun_exposure && <Text style={styles.meta}>{item.sun_exposure}</Text>}
            </View>
          </View>
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No Garden Beds Yet</Text>
          <Text style={styles.emptyBody}>Tap + New to create your first bed.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  centered: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.background, padding: spacing.lg,
  },
  loadingText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.sm },
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  cardContent: { gap: spacing.xs },
  bedName: { ...typography.body, color: colors.text, fontWeight: '600' },
  bedDesc: { ...typography.bodySmall, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  meta: {
    ...typography.caption, color: colors.primary,
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.xs + 2, paddingVertical: 2, borderRadius: 4,
  },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl },
  emptyTitle: { ...typography.h3, color: colors.textSecondary },
  emptyBody: { ...typography.bodySmall, color: colors.textMuted, marginTop: spacing.xs },
});
