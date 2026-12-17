/**
 * Farm overview: facilities group beds; beds link to plantings and samples.
 */

import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useGardenBedList, usePlantingList } from '@/hooks/useGarden';
import { useFacilityList } from '@/hooks/useFacilities';
import { useAllPlantSets } from '@/hooks/usePlantSets';
import { useAllSystems } from '@/hooks/useSystems';
import { useAllCompostApplications } from '@/hooks/useCompostApplications';

export default function FarmOverviewScreen() {
  const router = useRouter();
  const bedsQuery = useGardenBedList();
  const facilitiesQuery = useFacilityList();
  const plantingsQuery = usePlantingList();
  const plantSetsQuery = useAllPlantSets();
  const systemsQuery = useAllSystems();
  const compostApplicationsQuery = useAllCompostApplications();

  const beds = bedsQuery.data ?? [];
  const facilities = facilitiesQuery.data ?? [];
  const plantings = plantingsQuery.data ?? [];
  const plantSets = plantSetsQuery.data ?? [];
  const systems = systemsQuery.data ?? [];
  const compostApplications = compostApplicationsQuery.data ?? [];

  const isLoading =
    bedsQuery.isLoading ||
    facilitiesQuery.isLoading ||
    plantingsQuery.isLoading ||
    plantSetsQuery.isLoading ||
    systemsQuery.isLoading ||
    compostApplicationsQuery.isLoading;
  const isFetching =
    bedsQuery.isFetching ||
    facilitiesQuery.isFetching ||
    plantingsQuery.isFetching ||
    plantSetsQuery.isFetching ||
    systemsQuery.isFetching ||
    compostApplicationsQuery.isFetching;
  const isError =
    bedsQuery.isError ||
    facilitiesQuery.isError ||
    plantingsQuery.isError ||
    plantSetsQuery.isError ||
    systemsQuery.isError ||
    compostApplicationsQuery.isError;
  const error =
    bedsQuery.error ??
    facilitiesQuery.error ??
    plantingsQuery.error ??
    plantSetsQuery.error ??
    systemsQuery.error ??
    compostApplicationsQuery.error;

  const onRefresh = useCallback(async () => {
    await Promise.all([
      bedsQuery.refetch(),
      facilitiesQuery.refetch(),
      plantingsQuery.refetch(),
      plantSetsQuery.refetch(),
      systemsQuery.refetch(),
      compostApplicationsQuery.refetch(),
    ]);
  }, [bedsQuery, facilitiesQuery, plantingsQuery, plantSetsQuery, systemsQuery, compostApplicationsQuery]);

  const countsForBed = (bedId: string) => ({
    plantings: plantings.filter((planting) => planting.garden_bed_id === bedId).length,
    sets: plantSets.filter((set) => set.bed_id === bedId).length,
    systems: systems.filter((system) => system.garden_bed_id === bedId).length,
    compost: compostApplications.filter((application) => application.bed_id === bedId).length,
  });

  const totalsForBeds = (facilityBeds: typeof beds) =>
    facilityBeds.reduce(
      (totals, bed) => {
        const counts = countsForBed(bed.id);
        return {
          plantings: totals.plantings + counts.plantings,
          sets: totals.sets + counts.sets,
          systems: totals.systems + counts.systems,
          compost: totals.compost + counts.compost,
        };
      },
      { plantings: 0, sets: 0, systems: 0, compost: 0 },
    );

  const bedsByFacility = new Map<string, typeof beds>();
  for (const bed of beds) {
    const key = bed.facility_id ?? 'unassigned';
    const list = bedsByFacility.get(key) ?? [];
    list.push(bed);
    bedsByFacility.set(key, list);
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading farm...</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load farm</Text>
        <Text style={styles.errorBody}>
          {error instanceof Error ? error.message : 'An unknown error occurred'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={[]}
      keyExtractor={() => 'header'}
      renderItem={() => null}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={isFetching} onRefresh={onRefresh} tintColor={colors.primary} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Farm Overview</Text>
          <Text style={styles.subtitle}>
            {facilities.length} facilit{facilities.length === 1 ? 'y' : 'ies'} · {beds.length} beds
          </Text>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/(tabs)/garden/facility/create')}>
              <Text style={styles.actionText}>+ Facility</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/(tabs)/garden/create')}>
              <Text style={styles.actionText}>+ Bed</Text>
            </TouchableOpacity>
          </View>
        </View>
      }
      ListEmptyComponent={
        <View>
          {facilities.map((facility) => {
            const facilityBeds = bedsByFacility.get(facility.id) ?? [];
            const facilityTotals = totalsForBeds(facilityBeds);
            return (
              <View key={facility.id} style={styles.facilityCard}>
                <View style={styles.facilityHeader}>
                  <Text style={styles.facilityName}>{facility.name}</Text>
                  <Text style={styles.meta}>{facilityBeds.length} bed{facilityBeds.length === 1 ? '' : 's'}</Text>
                </View>
                <Text style={styles.facilitySummary}>
                  {facilityTotals.plantings} plantings · {facilityTotals.sets} plant sets · {facilityTotals.systems} systems · {facilityTotals.compost} compost applications
                </Text>
                {facility.description && <Text style={styles.description}>{facility.description}</Text>}
                {facility.location && <Text style={styles.meta}>📍 {facility.location}</Text>}
                {facilityBeds.map((bed) => (
                  <TouchableOpacity
                    key={bed.id}
                    style={styles.bedRow}
                    onPress={() => router.push(`/(tabs)/garden/${bed.id}`)}
                  >
                    <View style={styles.bedContent}>
                      <Text style={styles.bedName}>{bed.name}</Text>
                      {bed.description && <Text style={styles.bedDesc} numberOfLines={1}>{bed.description}</Text>}
                      <Text style={styles.bedStats}>
                        {countsForBed(bed.id).plantings} plantings · {countsForBed(bed.id).sets} sets · {countsForBed(bed.id).systems} systems · {countsForBed(bed.id).compost} compost
                      </Text>
                    </View>
                    {bed.type && <Text style={styles.meta}>{bed.type}</Text>}
                  </TouchableOpacity>
                ))}
                {facilityBeds.length === 0 && (
                  <Text style={styles.emptyText}>No beds in this facility yet.</Text>
                )}
              </View>
            );
          })}

          {/* Beds without a facility */}
          {(() => {
            const unassignedBeds = bedsByFacility.get('unassigned');
            if (!unassignedBeds) return null;
            const unassignedTotals = totalsForBeds(unassignedBeds);
            return (
              <View style={styles.facilityCard}>
                <Text style={styles.facilityName}>Beds without a facility</Text>
                <Text style={styles.facilitySummary}>
                  {unassignedTotals.plantings} plantings · {unassignedTotals.sets} plant sets · {unassignedTotals.systems} systems · {unassignedTotals.compost} compost applications
                </Text>
                {unassignedBeds.map((bed) => (
                  <TouchableOpacity
                    key={bed.id}
                    style={styles.bedRow}
                    onPress={() => router.push(`/(tabs)/garden/${bed.id}`)}
                  >
                    <View style={styles.bedContent}>
                      <Text style={styles.bedName}>{bed.name}</Text>
                      <Text style={styles.bedStats}>
                        {countsForBed(bed.id).plantings} plantings · {countsForBed(bed.id).sets} sets · {countsForBed(bed.id).systems} systems · {countsForBed(bed.id).compost} compost
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            );
          })()}

          {facilities.length === 0 && beds.length === 0 && (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No Farm Data Yet</Text>
              <Text style={styles.emptyBody}>Create a facility, then add a garden bed.</Text>
            </View>
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.sm, marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm },
  actionButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  actionText: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  facilityCard: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm, marginBottom: spacing.md },
  facilityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  facilityName: { ...typography.body, color: colors.text, fontWeight: '600' },
  facilitySummary: { ...typography.bodySmall, color: colors.primaryLight },
  bedStats: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  description: { ...typography.bodySmall, color: colors.textSecondary },
  bedRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, gap: spacing.sm },
  bedContent: { flex: 1 },
  bedName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  bedDesc: { ...typography.caption, color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textMuted },
  emptyText: { ...typography.caption, color: colors.textMuted },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl },
  emptyTitle: { ...typography.h3, color: colors.textSecondary },
  emptyBody: { ...typography.bodySmall, color: colors.textMuted, marginTop: spacing.xs },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: spacing.lg },
  loadingText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.sm },
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },
});
