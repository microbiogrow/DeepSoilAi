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
import { useGardenBedDetail, usePlantsInBed, useDeleteGardenBed, useUpdatePlanting } from '@/hooks/useGarden';
import { useCompostApplications } from '@/hooks/useCompostApplications';
import { usePlantSetsForBed, useAssignPlantSetToSystem } from '@/hooks/usePlantSets';
import { useSystemsForBed } from '@/hooks/useSystems';
import { ApplyCompostModal, AddPlantSetModal, AddSystemModal } from '@/components';

export default function GardenBedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const { data: bed, isLoading, isError, error, refetch } = useGardenBedDetail(id);
  const plantsQuery = usePlantsInBed(id);
  const plants = plantsQuery.data;
  const deleteBed = useDeleteGardenBed();
  const compostQuery = useCompostApplications(id);
  const plantSetsQuery = usePlantSetsForBed(id);
  const systemsQuery = useSystemsForBed(id);
  const assignSet = useAssignPlantSetToSystem(id);
  const updatePlanting = useUpdatePlanting();
  const [showApplyCompost, setShowApplyCompost] = useState(false);
  const [showAddPlantSet, setShowAddPlantSet] = useState(false);
  const [showAddSystem, setShowAddSystem] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetch(),
        plantsQuery.refetch(),
        compostQuery.refetch(),
        plantSetsQuery.refetch(),
        systemsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refetch, plantsQuery, compostQuery, plantSetsQuery, systemsQuery]);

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

  const handleCaptureSample = () => {
    if (!bed) return;
    const qs = [
      `bedId=${encodeURIComponent(bed.id)}`,
      `bedName=${encodeURIComponent(bed.name)}`,
      `sampleType=soil`,
      bed.facility_id ? `facilityId=${encodeURIComponent(bed.facility_id)}` : '',
    ].filter(Boolean).join('&');
    router.push(`/(tabs)/samples/create?${qs}`);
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
        {bed.facilities?.name && <Text style={styles.stat}>Facility: {bed.facilities.name}</Text>}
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
        {plantsQuery.isLoading ? (
          <Text style={styles.emptyText}>Loading plantings...</Text>
        ) : plantsQuery.isError ? (
          <Text style={styles.errorText}>Could not load plantings.</Text>
        ) : plants && plants.length > 0 ? (
          plants.map((plant) => {
            const assignedSet = plantSetsQuery.data?.find((set) => set.id === plant.plant_set_id);
            return (
              <View key={plant.id} style={styles.plantRow}>
                <View style={styles.plantMain}>
                  <Text style={styles.plantName}>{plant.crop_name}</Text>
                  {plant.variety && <Text style={styles.plantMeta}>var. {plant.variety}</Text>}
                  <Text style={styles.plantMeta}>
                    Set: {assignedSet?.name ?? 'Unassigned'}
                  </Text>
                </View>
                {plant.status && (
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusText}>{plant.status}</Text>
                  </View>
                )}
                <View style={styles.chipRow}>
                  {plantSetsQuery.data?.map((set) => (
                    <TouchableOpacity
                      key={set.id}
                      style={[styles.chip, plant.plant_set_id === set.id && styles.chipActive]}
                      onPress={() => updatePlanting.mutate({ id: plant.id, plant_set_id: set.id })}
                      disabled={updatePlanting.isPending}
                    >
                      <Text style={styles.chipText}>{set.name}</Text>
                    </TouchableOpacity>
                  ))}
                  {plant.plant_set_id && (
                    <TouchableOpacity
                      style={styles.chip}
                      onPress={() => updatePlanting.mutate({ id: plant.id, plant_set_id: null })}
                      disabled={updatePlanting.isPending}
                    >
                      <Text style={styles.chipText}>Unassign</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No plantings yet.</Text>
        )}
        <TouchableOpacity
          style={styles.captureButton}
          onPress={() => router.push(`/(tabs)/garden/add-plant?bedId=${encodeURIComponent(id)}`)}
        >
          <Text style={styles.captureButtonText}>Add Planting</Text>
        </TouchableOpacity>
      </View>

      {/* Plant sets */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Plant Sets</Text>
        {plantSetsQuery.isLoading ? (
          <Text style={styles.emptyText}>Loading plant sets...</Text>
        ) : plantSetsQuery.isError ? (
          <Text style={styles.errorText}>Could not load plant sets.</Text>
        ) : plantSetsQuery.data && plantSetsQuery.data.length > 0 ? (
          plantSetsQuery.data.map((set) => {
            const assignedSystem = systemsQuery.data?.find((system) => system.id === set.system_id);
            return (
              <View key={set.id} style={styles.plantRow}>
                <View style={styles.plantMain}>
                  <Text style={styles.plantName}>{set.name}</Text>
                  {set.description && <Text style={styles.plantMeta}>{set.description}</Text>}
                  <Text style={styles.plantMeta}>
                    System: {assignedSystem?.name ?? 'None'}
                  </Text>
                </View>
                <View style={styles.chipRow}>
                  {systemsQuery.data?.map((system) => (
                    <TouchableOpacity
                      key={system.id}
                      style={[styles.chip, set.system_id === system.id && styles.chipActive]}
                      onPress={() => assignSet.mutate({ plantSetId: set.id, systemId: system.id })}
                      disabled={assignSet.isPending}
                    >
                      <Text style={styles.chipText}>{system.name}</Text>
                    </TouchableOpacity>
                  ))}
                  {set.system_id && (
                    <TouchableOpacity
                      style={styles.chip}
                      onPress={() => assignSet.mutate({ plantSetId: set.id, systemId: null })}
                      disabled={assignSet.isPending}
                    >
                      <Text style={styles.chipText}>Move to bed</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No plant sets yet.</Text>
        )}
        <TouchableOpacity style={styles.captureButton} onPress={() => setShowAddPlantSet(true)}>
          <Text style={styles.captureButtonText}>Add Plant Set</Text>
        </TouchableOpacity>
      </View>

      {/* Systems */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Garden Systems</Text>
        {systemsQuery.isLoading ? (
          <Text style={styles.emptyText}>Loading systems...</Text>
        ) : systemsQuery.isError ? (
          <Text style={styles.errorText}>Could not load systems.</Text>
        ) : systemsQuery.data && systemsQuery.data.length > 0 ? (
          systemsQuery.data.map((system) => {
            const setCount = plantSetsQuery.data?.filter((set) => set.system_id === system.id).length ?? 0;
            return (
              <View key={system.id} style={styles.plantRow}>
                <View>
                  <Text style={styles.plantName}>{system.name}</Text>
                  {system.system_type && <Text style={styles.plantMeta}>{system.system_type}</Text>}
                  {system.objective && <Text style={styles.plantMeta}>{system.objective}</Text>}
                  <Text style={styles.plantMeta}>{setCount} plant set{setCount === 1 ? '' : 's'}</Text>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No systems yet.</Text>
        )}
        <TouchableOpacity style={styles.captureButton} onPress={() => setShowAddSystem(true)}>
          <Text style={styles.captureButtonText}>Add System</Text>
        </TouchableOpacity>
      </View>

      {/* Sampling — auto-captures the phone's GPS and links to this bed/facility */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sampling</Text>
        <Text style={styles.emptyText}>
          Capture a soil sample at your current location. The GPS reading is stored with the
          sample and linked to this bed.
        </Text>
        <TouchableOpacity style={styles.captureButton} onPress={handleCaptureSample}>
          <Text style={styles.captureButtonText}>Capture Sample</Text>
        </TouchableOpacity>
      </View>

      {/* Compost applications */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Compost Applications</Text>
        {compostQuery.isLoading ? (
          <Text style={styles.emptyText}>Loading applications...</Text>
        ) : compostQuery.isError ? (
          <Text style={styles.errorText}>Could not load compost applications.</Text>
        ) : compostQuery.data && compostQuery.data.length > 0 ? (
          compostQuery.data.map((application) => (
            <View key={application.id} style={styles.plantRow}>
              <View>
                <Text style={styles.plantName}>{application.piles?.name ?? 'Compost pile'}</Text>
                <Text style={styles.plantMeta}>
                  {application.amount} {application.unit} · {new Date(application.application_date).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No compost applications recorded yet.</Text>
        )}
        <TouchableOpacity style={styles.captureButton} onPress={() => setShowApplyCompost(true)}>
          <Text style={styles.captureButtonText}>Apply Compost</Text>
        </TouchableOpacity>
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

      {showApplyCompost && (
        <ApplyCompostModal bedId={id} onClose={() => setShowApplyCompost(false)} />
      )}
      {showAddPlantSet && (
        <AddPlantSetModal
          bedId={id}
          facilityId={bed.facility_id}
          onClose={() => setShowAddPlantSet(false)}
        />
      )}
      {showAddSystem && (
        <AddSystemModal bedId={id} onClose={() => setShowAddSystem(false)} />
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
    flexDirection: 'column', gap: spacing.sm,
    paddingVertical: spacing.xs + 2, borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  plantMain: { gap: spacing.xs },
  plantName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  plantMeta: { ...typography.caption, color: colors.textMuted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs + 2 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  statusBadge: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 6,
  },
  statusText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  emptyText: { ...typography.bodySmall, color: colors.textMuted },
  errorText: { ...typography.bodySmall, color: colors.error },

  captureButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  buttonDisabled: { opacity: 0.7 },
  captureButtonText: { ...typography.body, color: colors.white, fontWeight: '600' },

  dangerZone: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  deleteButton: { borderWidth: 1, borderColor: colors.error, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  deleteButtonText: { ...typography.body, color: colors.error, fontWeight: '600' },
});
