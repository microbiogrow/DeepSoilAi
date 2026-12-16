/**
 * Dilution builder for a sample.
 */

import { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useSampleDetail, useSampleDilutions, useCreateSampleDilution } from '@/hooks/useSamples';

const PRESETS = [
  { label: '1:5', numerator: 1, denominator: 5 },
  { label: '1:10', numerator: 1, denominator: 10 },
  { label: '1:50', numerator: 1, denominator: 50 },
  { label: '1:100', numerator: 1, denominator: 100 },
  { label: '1:500', numerator: 1, denominator: 500 },
];

export default function DilutionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useSampleDetail(id);
  const dilutions = useSampleDilutions(id);
  const createDilution = useCreateSampleDilution(id);

  const [label, setLabel] = useState('MAIN_1_5');
  const [numerator, setNumerator] = useState('1');
  const [denominator, setDenominator] = useState('5');
  const [parentId, setParentId] = useState<string | null>(null);
  const [waterSource, setWaterSource] = useState('distilled water');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: typeof PRESETS[number]) => {
    setLabel(`MAIN_${preset.label.replace(':', '_')}`);
    setNumerator(String(preset.numerator));
    setDenominator(String(preset.denominator));
  };

  const submit = async () => {
    const num = Number(numerator);
    const den = Number(denominator);
    if (!label.trim()) {
      setError('Dilution label is required.');
      return;
    }
    if (!Number.isInteger(num) || num <= 0 || !Number.isInteger(den) || den <= 0 || den < num) {
      setError('Ratio must be positive whole numbers with denominator >= numerator.');
      return;
    }

    setError(null);
    try {
      await createDilution.mutateAsync({
        label: label.trim(),
        dilutionFactorNumerator: num,
        dilutionFactorDenominator: den,
        parentDilutionId: parentId,
        prepDate: new Date().toISOString(),
        prepNotes: notes.trim() || undefined,
        waterSource: waterSource.trim() || undefined,
      });
      Alert.alert('Dilution saved', `${label.trim()} is now available for slide prep.`);
      setParentId(null);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the dilution.');
    }
  };

  if (detail.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Dilution Builder</Text>
        <Text style={styles.subtitle}>
          {detail.data?.sampleName || detail.data?.name || id}
        </Text>

        <View style={styles.chipRow}>
          {PRESETS.map((preset) => (
            <TouchableOpacity key={preset.label} style={styles.chip} onPress={() => applyPreset(preset)}>
              <Text style={styles.chipText}>{preset.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Label</Text>
          <TextInput style={styles.input} value={label} onChangeText={setLabel} placeholder="MAIN_1_5" placeholderTextColor={colors.textMuted} />
        </View>
        <View style={styles.fieldRow}>
          <View style={styles.field}>
            <Text style={styles.label}>Numerator</Text>
            <TextInput style={styles.input} value={numerator} onChangeText={setNumerator} keyboardType="numeric" />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Denominator</Text>
            <TextInput style={styles.input} value={denominator} onChangeText={setDenominator} keyboardType="numeric" />
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Parent dilution</Text>
          <View style={styles.chipRow}>
            <TouchableOpacity
              style={[styles.chip, parentId === null && styles.chipActive]}
              onPress={() => setParentId(null)}
            >
              <Text style={styles.chipText}>Base</Text>
            </TouchableOpacity>
            {(dilutions.data ?? []).map((dilution) => (
              <TouchableOpacity
                key={dilution.id}
                style={[styles.chip, parentId === dilution.id && styles.chipActive]}
                onPress={() => setParentId(dilution.id)}
              >
                <Text style={styles.chipText}>{dilution.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Water source</Text>
          <TextInput style={styles.input} value={waterSource} onChangeText={setWaterSource} placeholder="distilled water" placeholderTextColor={colors.textMuted} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Prep notes</Text>
          <TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Mix order, tubes, operator notes" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        <TouchableOpacity style={[styles.primaryButton, createDilution.isPending && styles.disabled]} onPress={submit} disabled={createDilution.isPending}>
          <Text style={styles.primaryText}>{createDilution.isPending ? 'Saving...' : 'Save Dilution'}</Text>
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dilution History ({dilutions.data?.length ?? 0})</Text>
          {dilutions.isLoading ? (
            <Text style={styles.meta}>Loading...</Text>
          ) : dilutions.data && dilutions.data.length > 0 ? (
            dilutions.data.map((dilution) => (
              <View key={dilution.id} style={styles.historyRow}>
                <Text style={styles.meta}>{dilution.label}</Text>
                <Text style={styles.meta}>
                  {dilution.dilutionFactorNumerator}:{dilution.dilutionFactorDenominator} · {new Date(dilution.prepDate).toLocaleString()}
                </Text>
                {dilution.parentDilutionId && (
                  <Text style={styles.meta}>Parent: {dilution.parentDilutionId.slice(0, 8)}</Text>
                )}
              </View>
            ))
          ) : (
            <Text style={styles.meta}>No dilutions yet.</Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  field: { gap: spacing.xs },
  fieldRow: { flexDirection: 'row', gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  input: { ...typography.bodySmall, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text },
  textArea: { minHeight: 80, paddingTop: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center' },
  primaryText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
  error: { ...typography.bodySmall, color: colors.error },
  section: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.sm, marginTop: spacing.md },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  historyRow: { borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.xs, gap: spacing.xs },
  meta: { ...typography.caption, color: colors.textSecondary },
});
