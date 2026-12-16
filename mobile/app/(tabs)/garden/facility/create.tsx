/**
 * Create a facility (farm project/area).
 */

import { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert, Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useCreateFacility } from '@/hooks/useFacilities';
import { captureDeviceGps, DeviceGpsError } from '@/lib/location';

export default function CreateFacilityScreen() {
  const router = useRouter();
  const createFacility = useCreateFacility();

  const [name, setName] = useState('');
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [depth, setDepth] = useState('');
  const [units, setUnits] = useState('feet');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const captureGps = async () => {
    setIsCapturing(true);
    try {
      const gps = await captureDeviceGps();
      setLat(String(gps.latitude));
      setLng(String(gps.longitude));
    } catch (err) {
      if (err instanceof DeviceGpsError) {
        Alert.alert(
          err.code === 'services_disabled' ? 'Location Services are off' : 'Location permission needed',
          err.message,
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Open Settings', onPress: () => void Linking.openSettings() }],
        );
      } else {
        setError(err instanceof Error ? err.message : 'Could not capture GPS.');
      }
    } finally {
      setIsCapturing(false);
    }
  };

  const submit = async () => {
    if (!name.trim()) {
      setError('Facility name is required.');
      return;
    }
    setError(null);
    try {
      await createFacility.mutateAsync({
        name: name.trim(),
        type: type.trim() || null,
        description: description.trim() || null,
        location: location.trim() || null,
        length: length ? parseFloat(length) : null,
        width: width ? parseFloat(width) : null,
        depth: depth ? parseFloat(depth) : null,
        dimension_units: units,
        latitude: lat ? parseFloat(lat) : null,
        longitude: lng ? parseFloat(lng) : null,
      });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the facility.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>New Facility</Text>
        <Text style={styles.subtitle}>A facility groups beds: field, greenhouse, grow room, or section.</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g., North Field" placeholderTextColor={colors.textMuted} autoFocus />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Type</Text>
          <TextInput style={styles.input} value={type} onChangeText={setType} placeholder="e.g., Farm, Greenhouse, Home Garden" placeholderTextColor={colors.textMuted} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="What is grown here?" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} />
        </View>
        <View style={styles.fieldRow}>
          <View style={styles.field}>
            <Text style={styles.label}>Length</Text>
            <TextInput style={styles.input} value={length} onChangeText={setLength} keyboardType="numeric" placeholder="100" placeholderTextColor={colors.textMuted} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Width</Text>
            <TextInput style={styles.input} value={width} onChangeText={setWidth} keyboardType="numeric" placeholder="50" placeholderTextColor={colors.textMuted} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Depth</Text>
            <TextInput style={styles.input} value={depth} onChangeText={setDepth} keyboardType="numeric" placeholder="0.5" placeholderTextColor={colors.textMuted} />
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Dimension units</Text>
          <View style={styles.typeRow}>
            {['feet', 'inches', 'meters', 'miles', 'mm'].map((unit) => (
              <TouchableOpacity key={unit} style={[styles.typeButton, units === unit && styles.typeActive]} onPress={() => setUnits(unit)}>
                <Text style={styles.typeText}>{unit}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Location label</Text>
          <TextInput style={styles.input} value={location} onChangeText={setLocation} placeholder="e.g., Behind the barn" placeholderTextColor={colors.textMuted} />
        </View>
        <View style={styles.fieldRow}>
          <View style={styles.field}>
            <Text style={styles.label}>Latitude</Text>
            <TextInput style={styles.input} value={lat} onChangeText={setLat} keyboardType="numeric" placeholder="40.864327" placeholderTextColor={colors.textMuted} />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Longitude</Text>
            <TextInput style={styles.input} value={lng} onChangeText={setLng} keyboardType="numeric" placeholder="-74.249916" placeholderTextColor={colors.textMuted} />
          </View>
        </View>
        <TouchableOpacity style={[styles.gpsButton, isCapturing && styles.disabled]} onPress={captureGps} disabled={isCapturing}>
          <Text style={styles.gpsText}>{isCapturing ? 'Capturing...' : 'Capture Device GPS'}</Text>
        </TouchableOpacity>

        {error && <Text style={styles.error}>{error}</Text>}
        <TouchableOpacity style={[styles.button, createFacility.isPending && styles.disabled]} onPress={submit} disabled={createFacility.isPending}>
          <Text style={styles.buttonText}>{createFacility.isPending ? 'Creating...' : 'Create Facility'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  heading: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  field: { gap: spacing.xs },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  input: { ...typography.bodySmall, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text },
  textArea: { minHeight: 80, paddingTop: spacing.sm },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  typeButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  typeActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  typeText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  gpsButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  gpsText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  error: { ...typography.bodySmall, color: colors.error },
  button: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  buttonText: { ...typography.body, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
