/**
 * Add planting to a garden bed form (modal).
 */

import { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useCreatePlanting } from '@/hooks/useGarden';
import { usePlantSpeciesList } from '@/hooks/usePlantSpecies';

export default function AddPlantingScreen() {
  const { bedId } = useLocalSearchParams<{ bedId?: string }>();
  const router = useRouter();
  const createPlanting = useCreatePlanting();
  const speciesQuery = usePlantSpeciesList();

  const [cropName, setCropName] = useState('');
  const [variety, setVariety] = useState('');
  const [speciesId, setSpeciesId] = useState<string | null>(null);
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [datePlanted, setDatePlanted] = useState(new Date().toISOString().split('T')[0]);

  const handleCreate = () => {
    const trimmed = cropName.trim();
    if (!trimmed) {
      Alert.alert('Required', 'Please enter a crop name.');
      return;
    }

    createPlanting.mutate(
      {
        crop_name: trimmed,
        plant_species_id: speciesId,
        variety: variety.trim() || null,
        date_planted: datePlanted,
        source: source.trim() || null,
        notes: notes.trim() || null,
        garden_bed_id: bedId || null,
      },
      {
        onSuccess: () => router.back(),
        onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Failed to add planting'),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Add Planting</Text>
        {bedId && <Text style={styles.subtitle}>Adding to garden bed</Text>}

        <View style={styles.field}>
          <Text style={styles.label}>Crop Name *</Text>
          <TextInput style={styles.input} value={cropName} onChangeText={setCropName} placeholder="e.g., Brandywine Tomato" placeholderTextColor={colors.textMuted} autoFocus editable={!createPlanting.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Variety</Text>
          <TextInput style={styles.input} value={variety} onChangeText={setVariety} placeholder="e.g., Heirloom" placeholderTextColor={colors.textMuted} editable={!createPlanting.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Species (optional)</Text>
          <TextInput
            style={styles.input}
            value={speciesSearch}
            onChangeText={setSpeciesSearch}
            placeholder="Search species..."
            placeholderTextColor={colors.textMuted}
            editable={!createPlanting.isPending}
          />
          {speciesQuery.isLoading ? (
            <Text style={styles.hint}>Loading species...</Text>
          ) : (
            <View style={styles.chipRow}>
              {(speciesQuery.data ?? [])
                .filter((species) =>
                  `${species.name} ${species.species_name ?? ''}`.toLowerCase().includes(speciesSearch.toLowerCase()),
                )
                .slice(0, 12)
                .map((species) => (
                  <TouchableOpacity
                    key={species.id}
                    style={[styles.chip, speciesId === species.id && styles.chipActive]}
                    onPress={() => setSpeciesId(species.id)}
                    disabled={createPlanting.isPending}
                  >
                    <Text style={styles.chipText}>{species.name}</Text>
                  </TouchableOpacity>
                ))}
            </View>
          )}
          {speciesId && (
            <Text style={styles.hint}>
              Selected: {speciesQuery.data?.find((s) => s.id === speciesId)?.name ?? speciesId}
            </Text>
          )}
          {!speciesId && <Text style={styles.hint}>No species selected; crop name alone is allowed.</Text>}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Date Planted</Text>
          <TextInput style={styles.input} value={datePlanted} onChangeText={setDatePlanted} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted} editable={!createPlanting.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Source</Text>
          <TextInput style={styles.input} value={source} onChangeText={setSource} placeholder="e.g., Local Nursery" placeholderTextColor={colors.textMuted} editable={!createPlanting.isPending} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Notes</Text>
          <TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Any special notes..." placeholderTextColor={colors.textMuted} multiline numberOfLines={3} textAlignVertical="top" editable={!createPlanting.isPending} />
        </View>

        <TouchableOpacity style={[styles.button, createPlanting.isPending && styles.buttonDisabled]} onPress={handleCreate} disabled={createPlanting.isPending}>
          {createPlanting.isPending ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>Add Planting</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  heading: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary, marginTop: -spacing.md },
  field: { gap: spacing.xs },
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
