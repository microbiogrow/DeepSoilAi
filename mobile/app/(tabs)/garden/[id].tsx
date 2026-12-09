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
  Linking,
  AppState,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { colors, spacing, typography } from '@/theme';
import { useGardenBedDetail, usePlantsInBed, useDeleteGardenBed, useCreateSample } from '@/hooks/useGarden';
import { captureDeviceGps, DeviceGpsError } from '@/lib/location';

export default function GardenBedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const { data: bed, isLoading, isError, error, refetch } = useGardenBedDetail(id);
  const { data: plants } = usePlantsInBed(id);
  const deleteBed = useDeleteGardenBed();
  const createSample = useCreateSample();
  const [isCapturingSample, setIsCapturingSample] = useState(false);
  const shouldRetryGps = useRef(false);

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

  const handleCaptureSample = async () => {
    if (!bed) return;
    setIsCapturingSample(true);
    try {
      const gps = await captureDeviceGps();
      const sample = await createSample.mutateAsync({
        name: `${bed.name} sample ${new Date().toISOString().slice(0, 10)}`,
        sample_type: 'soil',
        collection_date: new Date().toISOString(),
        bed_id: bed.id,
        facility_id: bed.facility_id ?? null,
        location: `${gps.latitude.toFixed(6)},${gps.longitude.toFixed(6)}`,
        latitude: gps.latitude,
        longitude: gps.longitude,
        gps_accuracy_m: gps.accuracyM ?? null,
        gps_altitude_m: gps.altitudeM ?? null,
        gps_captured_at: gps.capturedAt,
        gps_capture_source: 'device_gps',
        gps_capture_device: gps.device ?? 'mobile',
      });
      Alert.alert(
        'Sample captured',
        `Created ${sample.name} at ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}.` +
          (typeof gps.accuracyM === 'number' && gps.accuracyM > 30
            ? `\n\nGPS accuracy is ${gps.accuracyM.toFixed(0)} m. Move outdoors or recapture for a better fix.`
            : '')
      );
    } catch (err) {
      if (err instanceof DeviceGpsError) {
        const buttons: Array<{
          text: string;
          style?: 'cancel' | 'default' | 'destructive';
          onPress?: () => void;
        }> = [{ text: 'Cancel', style: 'cancel' }];

        if (err.code === 'permission_denied' || err.code === 'services_disabled') {
          buttons.push({
            text: 'Open Settings',
            onPress: () => {
              shouldRetryGps.current = true;
              void Linking.openSettings();
            },
          });
        }

        Alert.alert(
          err.code === 'services_disabled'
            ? 'Location Services are off'
            : 'Location permission needed',
          err.message,
          buttons
        );
      } else {
        Alert.alert(
          'Capture failed',
          err instanceof Error ? err.message : 'Could not capture the sample.'
        );
      }
    } finally {
      setIsCapturingSample(false);
    }
  };

  // When the user returns from Settings, retry the capture automatically.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && shouldRetryGps.current) {
        shouldRetryGps.current = false;
        void handleCaptureSample();
      }
    });
    return () => subscription.remove();
  }, [handleCaptureSample]);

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

      {/* Sampling — auto-captures the phone's GPS and links to this bed/facility */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sampling</Text>
        <Text style={styles.emptyText}>
          Capture a soil sample at your current location. The GPS reading is stored with the
          sample and linked to this bed.
        </Text>
        <TouchableOpacity
          style={[styles.captureButton, isCapturingSample && styles.buttonDisabled]}
          onPress={handleCaptureSample}
          disabled={isCapturingSample || createSample.isPending}
        >
          {isCapturingSample ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.captureButtonText}>Capture Sample GPS</Text>
          )}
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

  captureButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  buttonDisabled: { opacity: 0.7 },
  captureButtonText: { ...typography.body, color: colors.white, fontWeight: '600' },

  dangerZone: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  deleteButton: { borderWidth: 1, borderColor: colors.error, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  deleteButtonText: { ...typography.body, color: colors.error, fontWeight: '600' },
});
