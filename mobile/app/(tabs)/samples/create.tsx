/**
 * Create a GPS-anchored sample. After creation the user is pushed to the
 * sample detail to capture the first core.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
  AppState,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useCreateSample } from '@/hooks/useSamples';
import { captureDeviceGps, DeviceGpsError } from '@/lib/location';
import {
  SAMPLE_TYPE_LABELS,
  SAMPLE_TYPE_CREATE_OPTIONS,
  type SampleType,
} from '@/types';

type GpsState = {
  latitude: number;
  longitude: number;
  accuracyM?: number;
  altitudeM?: number;
  capturedAt: string;
  device?: string;
};

export default function CreateSampleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    bedId?: string;
    bedName?: string;
    pileId?: string;
    pileName?: string;
    facilityId?: string;
    sampleType?: string;
  }>();

  const bedId = params.bedId;
  const pileId = params.pileId;
  const facilityId = params.facilityId;
  const defaultType = (params.sampleType as SampleType | undefined) ?? (pileId ? 'compost' : 'soil');

  const createSample = useCreateSample();

  const [name, setName] = useState(
    `${params.bedName || params.pileName || 'Sample'} ${new Date().toISOString().slice(0, 10)}`,
  );
  const [description, setDescription] = useState('');
  const [sampleType, setSampleType] = useState<SampleType>(defaultType);
  const [gps, setGps] = useState<GpsState | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [collectorMode, setCollectorMode] = useState<'owner' | 'ecosystem' | 'external'>('owner');
  const [collectorName, setCollectorName] = useState('');
  const [collectorEmail, setCollectorEmail] = useState('');

  const manualLatNum = Number(manualLat);
  const manualLngNum = Number(manualLng);
  const hasManual =
    manualLat.trim() !== '' &&
    manualLng.trim() !== '' &&
    Number.isFinite(manualLatNum) &&
    Number.isFinite(manualLngNum) &&
    manualLatNum >= -90 &&
    manualLatNum <= 90 &&
    manualLngNum >= -180 &&
    manualLngNum <= 180;

  const location = hasManual
    ? {
        latitude: manualLatNum,
        longitude: manualLngNum,
        accuracyM: undefined,
        altitudeM: undefined,
        capturedAt: new Date().toISOString(),
        device: 'manual',
        source: 'manual_entry' as const,
      }
    : gps
      ? {
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracyM: gps.accuracyM,
          altitudeM: gps.altitudeM,
          capturedAt: gps.capturedAt,
          device: gps.device,
          source: 'device_gps' as const,
        }
      : null;

  const captureGps = useCallback(async () => {
    setIsCapturing(true);
    setError(null);
    try {
      const result = await captureDeviceGps();
      setGps(result);
    } catch (err) {
      if (err instanceof DeviceGpsError) {
        const buttons: Array<{
          text: string;
          style?: 'cancel' | 'default' | 'destructive';
          onPress?: () => void;
        }> = [{ text: 'Cancel', style: 'cancel' }];
        if (err.code === 'permission_denied' || err.code === 'services_disabled') {
          buttons.push({ text: 'Open Settings', onPress: () => void Linking.openSettings() });
        }
        Alert.alert(
          err.code === 'services_disabled' ? 'Location Services are off' : 'Location permission needed',
          err.message,
          buttons,
        );
      } else {
        setError(err instanceof Error ? err.message : 'Could not capture GPS.');
      }
    } finally {
      setIsCapturing(false);
    }
  }, []);

  useEffect(() => {
    void captureGps();
  }, [captureGps]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !gps && !hasManual) {
        void captureGps();
      }
    });
    return () => subscription.remove();
  }, [captureGps, gps, hasManual]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Sample name is required.');
      return;
    }
    if (!location) {
      setError('GPS or manual coordinates are required before creating the sample.');
      return;
    }

    if (collectorMode === 'ecosystem' && collectorEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(collectorEmail.trim())) {
      setError('Collector email is invalid.');
      return;
    }

    setError(null);
    try {
      const created = await createSample.mutateAsync({
        name: trimmed,
        description: description.trim() || undefined,
        sample_type: sampleType,
        collection_date: new Date().toISOString(),
        bed_id: bedId || undefined,
        pile_id: pileId || undefined,
        facility_id: facilityId || undefined,
        location: `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`,
        latitude: location.latitude,
        longitude: location.longitude,
        gps_accuracy_m: location.accuracyM,
        gps_altitude_m: location.altitudeM,
        gps_captured_at: location.capturedAt,
        gps_capture_source: location.source,
        gps_capture_device: location.device ?? 'mobile',
        collected_by_kind: collectorMode === 'owner' ? 'owner' : collectorMode === 'ecosystem' ? 'ecosystem_user' : 'external_name',
        collected_by_name: collectorName.trim() || undefined,
        collected_by_email: collectorMode === 'ecosystem' ? collectorEmail.trim() || undefined : undefined,
      });

      router.replace(`/(tabs)/samples/${created.id}?captureCore=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the sample.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Capture Sample</Text>
        <Text style={styles.subtitle}>
          The sample is anchored to GPS first. Then you will be prompted to capture at least one core.
        </Text>

        {bedId && <Text style={styles.context}>Garden bed: {params.bedName || bedId}</Text>}
        {pileId && <Text style={styles.context}>Compost pile: {params.pileName || pileId}</Text>}

        <View style={styles.field}>
          <Text style={styles.label}>Sample name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g., North field plot 7" placeholderTextColor={colors.textMuted} editable={!createSample.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Sample type</Text>
          <View style={styles.typeRow}>
            {SAMPLE_TYPE_CREATE_OPTIONS.map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.typeButton, sampleType === type && styles.typeActive]}
                onPress={() => setSampleType(type)}
                disabled={createSample.isPending}
              >
                <Text style={styles.typeText}>{SAMPLE_TYPE_LABELS[type]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="What was pulled, depth, conditions..." placeholderTextColor={colors.textMuted} multiline numberOfLines={3} editable={!createSample.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Location *</Text>
          <Text style={styles.locationHint}>
            {gps
              ? `Device GPS: ${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}` +
                (gps.accuracyM != null ? ` · ${gps.accuracyM.toFixed(1)} m accuracy` : '')
              : 'No device GPS yet.'}
          </Text>
          <TouchableOpacity style={[styles.gpsButton, isCapturing && styles.disabled]} onPress={captureGps} disabled={isCapturing}>
            <Text style={styles.gpsButtonText}>{isCapturing ? 'Capturing GPS...' : 'Capture Device GPS'}</Text>
          </TouchableOpacity>
          <View style={styles.fieldRow}>
            <View style={styles.field}>
              <Text style={styles.label}>Latitude</Text>
              <TextInput style={styles.input} value={manualLat} onChangeText={setManualLat} keyboardType="numeric" placeholder="40.864327" placeholderTextColor={colors.textMuted} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Longitude</Text>
              <TextInput style={styles.input} value={manualLng} onChangeText={setManualLng} keyboardType="numeric" placeholder="-74.249916" placeholderTextColor={colors.textMuted} />
            </View>
          </View>
          <Text style={styles.hint}>Manual coordinates override device GPS.</Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Collector</Text>
          <View style={styles.typeRow}>
            {(['owner', 'ecosystem', 'external'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[styles.typeButton, collectorMode === mode && styles.typeActive]}
                onPress={() => setCollectorMode(mode)}
              >
                <Text style={styles.typeText}>
                  {mode === 'owner' ? 'Me' : mode === 'ecosystem' ? 'Ecosystem user' : 'External name'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {collectorMode !== 'owner' && (
            <>
              <TextInput style={styles.input} value={collectorName} onChangeText={setCollectorName} placeholder="Collector name" placeholderTextColor={colors.textMuted} />
              {collectorMode === 'ecosystem' && (
                <TextInput style={styles.input} value={collectorEmail} onChangeText={setCollectorEmail} placeholder="Collector email" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={colors.textMuted} />
              )}
            </>
          )}
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity style={[styles.submitButton, createSample.isPending && styles.disabled]} onPress={submit} disabled={createSample.isPending}>
          <Text style={styles.submitText}>{createSample.isPending ? 'Creating...' : 'Create Sample & Capture Core'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  heading: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  context: { ...typography.bodySmall, color: colors.primaryLight },
  field: { gap: spacing.xs },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  input: {
    ...typography.bodySmall,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
  },
  textArea: { minHeight: 80, paddingTop: spacing.sm },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  typeButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  typeActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  typeText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  locationHint: { ...typography.bodySmall, color: colors.primaryLight },
  gpsButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center', marginTop: spacing.xs },
  gpsButtonText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.bodySmall, color: colors.error },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  submitText: { ...typography.body, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
