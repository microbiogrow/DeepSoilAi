/**
 * Create garden bed form (modal).
 */

import { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useCreateGardenBed } from '@/hooks/useGarden';
import { useFacilityList } from '@/hooks/useFacilities';

export default function CreateGardenBedScreen() {
  const router = useRouter();
  const createBed = useCreateGardenBed();
  const facilitiesQuery = useFacilityList();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bedType, setBedType] = useState('');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [soilType, setSoilType] = useState('');
  const [sunExposure, setSunExposure] = useState('');
  const [facilityId, setFacilityId] = useState<string | null>(null);

  const handleCreate = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Required', 'Please enter a bed name.');
      return;
    }

    createBed.mutate(
      {
        name: trimmedName,
        description: description.trim() || null,
        type: bedType.trim() || null,
        facility_id: facilityId,
        length: length ? parseFloat(length) : null,
        width: width ? parseFloat(width) : null,
        unit: 'ft',
        soil_type: soilType.trim() || null,
        sun_exposure: sunExposure.trim() || null,
      },
      {
        onSuccess: () => router.back(),
        onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create bed'),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Create a garden bed</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g., Raised Bed 1" placeholderTextColor={colors.textMuted} autoFocus editable={!createBed.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="What's in this bed?" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} textAlignVertical="top" editable={!createBed.isPending} />
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Length (ft)</Text>
            <TextInput style={styles.input} value={length} onChangeText={setLength} placeholder="8" placeholderTextColor={colors.textMuted} keyboardType="numeric" editable={!createBed.isPending} />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Width (ft)</Text>
            <TextInput style={styles.input} value={width} onChangeText={setWidth} placeholder="4" placeholderTextColor={colors.textMuted} keyboardType="numeric" editable={!createBed.isPending} />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Facility</Text>
          {facilitiesQuery.data && facilitiesQuery.data.length > 0 ? (
            <View style={styles.chipRow}>
              {facilitiesQuery.data.map((facility) => (
                <TouchableOpacity
                  key={facility.id}
                  style={[styles.chip, facilityId === facility.id && styles.chipActive]}
                  onPress={() => setFacilityId(facility.id)}
                  disabled={createBed.isPending}
                >
                  <Text style={styles.chipText}>{facility.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.hint}>No facilities yet. Create one from Farm Overview.</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Type</Text>
          <TextInput style={styles.input} value={bedType} onChangeText={setBedType} placeholder="e.g., Raised Bed, In-Ground" placeholderTextColor={colors.textMuted} editable={!createBed.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Soil Type</Text>
          <TextInput style={styles.input} value={soilType} onChangeText={setSoilType} placeholder="e.g., Sandy Loam" placeholderTextColor={colors.textMuted} editable={!createBed.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Sun Exposure</Text>
          <TextInput style={styles.input} value={sunExposure} onChangeText={setSunExposure} placeholder="e.g., Full Sun, Partial Shade" placeholderTextColor={colors.textMuted} editable={!createBed.isPending} />
        </View>

        <TouchableOpacity style={[styles.button, createBed.isPending && styles.buttonDisabled]} onPress={handleCreate} disabled={createBed.isPending}>
          {createBed.isPending ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>Create Bed</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.text },
  field: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  label: { ...typography.label, color: colors.text, textTransform: 'none', letterSpacing: 0 },
  input: { ...typography.body, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 4, color: colors.text },
  textArea: { minHeight: 80, paddingTop: spacing.sm + 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  hint: { ...typography.caption, color: colors.textMuted },
  button: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { ...typography.body, color: colors.white, fontWeight: '600' },
});
