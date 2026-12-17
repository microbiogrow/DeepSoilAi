/**
 * Materials Inventory screen — lots, bucket totals, readiness, and build.
 */

import { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import {
  useInventoryList,
  useInventoryReadiness,
  usePreviewBatch,
} from '@/hooks/useInventory';
import { InventoryLotCard, AddInventoryItemModal, BatchReadinessPanel, BuildBatchModal } from '@/components';

function fmt(n: number | null | undefined, digits = 2): string {
  if (n == null) return '—';
  return Number(n).toFixed(digits);
}

export default function InventoryScreen() {
  const router = useRouter();

  const list = useInventoryList();
  const readiness = useInventoryReadiness();
  const preview = usePreviewBatch();

  const [addOpen, setAddOpen] = useState(false);
  const [buildOpen, setBuildOpen] = useState(false);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [plan, setPlan] = useState(readiness.data ?? null);

  const onRefresh = useCallback(() => {
    list.refetch();
    readiness.refetch();
  }, [list, readiness]);

  const handlePreview = async () => {
    try {
      const result = await preview.mutateAsync({ targetBuckets: readiness.data?.targetBuckets ?? 50 });
      setBatchId(result.batch.id);
      setPlan(result.plan);
      setBuildOpen(true);
    } catch (err) {
      Alert.alert('Preview failed', err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handleBuilt = (pileId: string) => {
    if (pileId) router.push(`/(tabs)/compost/${pileId}`);
  };

  const lots = list.data?.lots ?? [];
  const totals = list.data?.totals;

  if (list.isLoading && !list.data) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading inventory...</Text>
      </View>
    );
  }

  if (list.isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load inventory</Text>
        <Text style={styles.errorBody}>
          {list.error instanceof Error ? list.error.message : 'Unknown error'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => list.refetch()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={list.isFetching} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Totals */}
      <View style={styles.totalBar}>
        <View style={styles.totalBlock}>
          <Text style={styles.totalValue}>{fmt(totals?.buckets)}</Text>
          <Text style={styles.totalLabel}>Total buckets</Text>
        </View>
        {(totals?.byCategory && Object.keys(totals.byCategory).length > 0) && (
          <View style={styles.categoryTotals}>
            {Object.entries(totals.byCategory).map(([cat, value]) => (
              <View key={cat} style={styles.categoryTotal}>
                <Text style={styles.categoryTotalLabel}>{cat}</Text>
                <Text style={styles.categoryTotalValue}>{fmt(value)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <TouchableOpacity style={styles.addButton} onPress={() => setAddOpen(true)}>
        <Text style={styles.addButtonText}>+ Add Material</Text>
      </TouchableOpacity>

      {readiness.data && (
        <BatchReadinessPanel
          plan={readiness.data}
          onPreview={handlePreview}
          previewing={preview.isPending}
        />
      )}

      {/* Lots */}
      <Text style={styles.sectionTitle}>Inventory Lots</Text>
      {lots.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No materials yet</Text>
          <Text style={styles.emptyBody}>
            Add kitchen, garden, or farm feedstock to start building a pile.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {lots.map((lot) => (
            <InventoryLotCard
              key={lot.id}
              lot={lot}
              onPress={() => router.push(`/(tabs)/compost/inventory/${lot.id}`)}
            />
          ))}
        </View>
      )}

      {/* Modals */}
      <AddInventoryItemModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={onRefresh}
      />

      {batchId && plan && (
        <BuildBatchModal
          batchId={batchId}
          plan={plan}
          visible={buildOpen}
          onClose={() => setBuildOpen(false)}
          onBuilt={handleBuilt}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  loadingText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.error,
  },
  errorBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  retryText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  totalBar: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  totalBlock: {
    gap: 2,
  },
  totalValue: {
    ...typography.h1,
    color: colors.primaryLight,
  },
  totalLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  categoryTotals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  categoryTotal: {
    gap: 2,
  },
  categoryTotalLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  categoryTotalValue: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  addButtonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.sm,
  },
  list: {
    gap: spacing.sm,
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
    textAlign: 'center',
  },
});
