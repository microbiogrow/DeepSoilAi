import { useEffect, useState } from 'react';
import {
  Modal,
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
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useAddCore } from '@/hooks/useSamples';
import { samplesApi } from '@/lib/api';
import { captureDeviceGps, DeviceGpsError, type DeviceGps } from '@/lib/location';
import type { SampleDetail, UpdateCorePayload } from '@/types';

type CaptureMode = 'sample' | 'device' | 'manual';

export function CaptureCoreModal({
  sample,
  onClose,
  onCreated,
}: {
  sample: SampleDetail;
  onClose: () => void;
  onCreated: () => void;
}) {
  const addCore = useAddCore(sample.id);
  const [mode, setMode] = useState<CaptureMode>('sample');
  const [lat, setLat] = useState(
    sample.latitude != null ? String(sample.latitude) : '',
  );
  const [lng, setLng] = useState(
    sample.longitude != null ? String(sample.longitude) : '',
  );
  const [notes, setNotes] = useState('');
  const [depthCm, setDepthCm] = useState('');
  const [diameterCm, setDiameterCm] = useState('');
  const [position, setPosition] = useState('');
  const [replicateIndex, setReplicateIndex] = useState('');
  const [deviceGps, setDeviceGps] = useState<DeviceGps | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLat(sample.latitude != null ? String(sample.latitude) : '');
    setLng(sample.longitude != null ? String(sample.longitude) : '');
  }, [sample.latitude, sample.longitude]);

  const parseNumber = (value: string, fallback: number | null = null) => {
    if (!value.trim()) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const captureDevice = async () => {
    setIsCapturing(true);
    setError(null);
    try {
      const gps = await captureDeviceGps();
      setDeviceGps(gps);
      setLat(String(gps.latitude));
      setLng(String(gps.longitude));
      setMode('device');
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
  };

  const submit = async () => {
    const latitude = parseNumber(lat);
    const longitude = parseNumber(lng);
    if (latitude == null || longitude == null) {
      setError('Latitude and longitude are required for a core.');
      return;
    }
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      setError('Coordinates are out of range.');
      return;
    }

    const allowedPositions = [
      'stem_to_dripline',
      'grid_cell',
      'compost_subsample',
      'edge_exclusion',
      'custom',
    ];
    if (position.trim() && !allowedPositions.includes(position.trim())) {
      setError(`Position must be one of: ${allowedPositions.join(', ')}`);
      return;
    }

    setError(null);
    try {
      const core = await addCore.mutateAsync({
        latitude,
        longitude,
        notes: notes.trim() || `Sample Core ${sample.soilSampleCores.length + 1}`,
        accuracy_m:
          mode === 'sample'
            ? sample.gpsAccuracyM ?? undefined
            : mode === 'device'
              ? deviceGps?.accuracyM
              : undefined,
        altitude_m:
          mode === 'sample'
            ? sample.gpsAltitudeM ?? undefined
            : mode === 'device'
              ? deviceGps?.altitudeM
              : undefined,
        captured_at:
          mode === 'sample'
            ? sample.gpsCapturedAt ?? new Date().toISOString()
            : new Date().toISOString(),
        capture_source:
          mode === 'sample'
            ? (sample.gpsCaptureSource as 'device_gps' | 'manual_entry' | 'imported' | null) ?? 'manual_entry'
            : mode === 'device'
              ? 'device_gps'
              : 'manual_entry',
        capture_device:
          mode === 'device' ? 'mobile' : sample.gpsCaptureDevice ?? undefined,
      });

      const details: UpdateCorePayload = {};
      const depth = parseNumber(depthCm);
      const diameter = parseNumber(diameterCm);
      const replicate = parseNumber(replicateIndex);

      if (depthCm.trim() && (depth == null || depth <= 0)) {
        setError('Depth must be a positive number.');
        return;
      }
      if (diameterCm.trim() && (diameter == null || diameter <= 0)) {
        setError('Core diameter must be a positive number.');
        return;
      }
      if (replicateIndex.trim() && (replicate == null || !Number.isInteger(replicate) || replicate < 1)) {
        setError('Replicate number must be a positive integer.');
        return;
      }

      if (depth != null) details.depth_cm = depth;
      if (diameter != null) details.core_diameter_cm = diameter;
      if (replicate != null) details.replicate_index = replicate;
      if (position.trim()) details.sample_position = position.trim() as UpdateCorePayload['sample_position'];

      let detailWarning: string | null = null;
      if (Object.keys(details).length > 0) {
        try {
          await samplesApi.updateCoreDetails(sample.id, core.id, details);
        } catch (detailErr) {
          detailWarning = detailErr instanceof Error ? detailErr.message : 'Core details could not be saved.';
        }
      }

      Alert.alert(
        'Core captured',
        detailWarning
          ? `The core is linked to this sample, but details were not saved: ${detailWarning}`
          : 'The core is now linked to this sample.',
      );
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the core.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Capture a sample core</Text>
            <Text style={styles.subtitle}>
              Confirm the GPS point where the physical core was pulled. Every sample should have
              at least one core before lab submission.
            </Text>

            <View style={styles.modeRow}>
              <TouchableOpacity
                style={[styles.modeButton, mode === 'sample' && styles.modeActive]}
                onPress={() => {
                  setMode('sample');
                  setLat(sample.latitude != null ? String(sample.latitude) : '');
                  setLng(sample.longitude != null ? String(sample.longitude) : '');
                }}
              >
                <Text style={styles.modeText}>Use sample location</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeButton, mode === 'device' && styles.modeActive]}
                onPress={captureDevice}
                disabled={isCapturing}
              >
                <Text style={styles.modeText}>
                  {isCapturing ? 'Capturing...' : 'Recapture GPS'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeButton, mode === 'manual' && styles.modeActive]}
                onPress={() => setMode('manual')}
              >
                <Text style={styles.modeText}>Manual</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.field}>
                <Text style={styles.label}>Latitude</Text>
                <TextInput
                  style={styles.input}
                  value={lat}
                  onChangeText={setLat}
                  keyboardType="numeric"
                  placeholder="40.864327"
                  placeholderTextColor={colors.textMuted}
                  editable={!addCore.isPending}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Longitude</Text>
                <TextInput
                  style={styles.input}
                  value={lng}
                  onChangeText={setLng}
                  keyboardType="numeric"
                  placeholder="-74.249916"
                  placeholderTextColor={colors.textMuted}
                  editable={!addCore.isPending}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Core notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="e.g., core near oak tree, 8 cm depth"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                editable={!addCore.isPending}
              />
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.field}>
                <Text style={styles.label}>Depth (cm)</Text>
                <TextInput style={styles.input} value={depthCm} onChangeText={setDepthCm} keyboardType="numeric" placeholder="8" placeholderTextColor={colors.textMuted} />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Diameter (cm)</Text>
                <TextInput style={styles.input} value={diameterCm} onChangeText={setDiameterCm} keyboardType="numeric" placeholder="2.5" placeholderTextColor={colors.textMuted} />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Replicate #</Text>
                <TextInput style={styles.input} value={replicateIndex} onChangeText={setReplicateIndex} keyboardType="numeric" placeholder="1" placeholderTextColor={colors.textMuted} />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Sample position</Text>
              <TextInput style={styles.input} value={position} onChangeText={setPosition} placeholder="grid_cell, compost_subsample, stem_to_dripline..." placeholderTextColor={colors.textMuted} />
            </View>

            {error && <Text style={styles.error}>{error}</Text>}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={addCore.isPending}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, addCore.isPending && styles.disabled]}
                onPress={submit}
                disabled={addCore.isPending}
              >
                <Text style={styles.submitText}>
                  {addCore.isPending ? 'Saving...' : 'Save Core'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  modeButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  modeActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  modeText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { flex: 1, minWidth: 100, gap: spacing.xs },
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
  error: { ...typography.bodySmall, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  submitText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
