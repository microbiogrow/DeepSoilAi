/**
 * Garden bed detail screen — shows bed info, plantings, and sets.
 */

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useGardenBedDetail, usePlantsInBed, useDeleteGardenBed } from '@/hooks/useGarden';

export default function GardenBedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const { data: bed, isLoading, isError, error, refetch } = useGardenBedDetail(id);
  const { data: plants } = usePlantsInBed(id);
  const deleteBed = useDeleteGardenBed();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const handleDelete = () => {
    if (!bed) return;
    Alert.alert(
      'Delete Bed',
      `Delete "${bed.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteBed.mutate(bed.id, {
              onSuccess: () => router.back(),
            });
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError || !bed) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load bed</Text>
        <Text style={styles.errorBody}>{error instanceof Error ? error.message : 'Not found'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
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
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      <Text style={styles.name}>{bed.name}</Text>
      {bed.description && <Text style={styles.description}>{bed.description}</Text>}

      <View style={styles.stats}>
        {bed.type && <Text style={styles.stat}>Type: {bed.type}</Text>}
        {bed.length && bed.width && (
          <Text style={styles.stat}>
            Size: {bed.length}×{bed.width} {bed.unit || 'ft'}
          </Text>
        )}
        {bed.sun_exposure && <Text style={styles.stat}>Sun: {bed.sun_exposure}</Text>}
        {bed.soil_type && <Text style={styles.stat}>Soil: {bed.soil_type}</Text>}
        {bed.soil_ph != null && <Text style={styles.stat}>pH: {bed.soil_ph}</Text>}
      </View>

      {/* Plantings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Plantings{plants ? ` (${plants.length})` : ''}
        </Text>
        {plants && plants.length > 0 ? (
          plants.map((plant) => (
            <View key={plant.id} style={styles.plantRow}>
              <View>
                <Text style={styles.plantName}>{plant.crop_name}</Text>
                {plant.variety && <Text style={styles.plantMeta}>var. {plant.variety}</Text>}
              </View>
              {plant.status && (
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{plant.status}</Text>
                </View>
              )}
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No plantings yet.</Text>
        )}
      </View>

      {/* Danger zone */}
      <View style={styles.dangerZone}>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
          disabled={deleteBed.isPending}
        >
          <Text style={styles.deleteButtonText}>
            {deleteBed.isPending ? 'Deleting...' : 'Delete Bed'}
          </Text>
        </TouchableOpacity>
      </View>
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
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },

  name: { ...typography.h2, color: colors.text },
  description: { ...typography.body, color: colors.textSecondary },
  stats: { gap: spacing.xs },
  stat: { ...typography.bodySmall, color: colors.text },

  section: {
    backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0, marginBottom: spacing.sm },
  plantRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: spacing.xs + 2, borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  plantName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  plantMeta: { ...typography.caption, color: colors.textMuted },
  statusBadge: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 6,
  },
  statusText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  emptyText: { ...typography.bodySmall, color: colors.textMuted },

  dangerZone: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  deleteButton: { borderWidth: 1, borderColor: colors.error, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  deleteButtonText: { ...typography.body, color: colors.error, fontWeight: '600' },
});
