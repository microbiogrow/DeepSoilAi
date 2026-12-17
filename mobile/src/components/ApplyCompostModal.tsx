import { useState } from 'react';
import {
  Modal, View, Text, TextInput, StyleSheet, TouchableOpacity,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { usePileList } from '@/hooks/usePiles';
import { useCreateCompostApplication } from '@/hooks/useCompostApplications';
import type { CompostUnit } from '@/types';

export function ApplyCompostModal({
  bedId,
  onClose,
}: {
  bedId: string;
  onClose: () => void;
}) {
  const pilesQuery = usePileList();
  const createApplication = useCreateCompostApplication(bedId);

  const [pileId, setPileId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<CompostUnit>('kg');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const units: CompostUnit[] = ['kg', 'g', 'lb', 'oz', 'cubic_meters', 'cubic_feet', 'liters', 'gallons'];

  const submit = async () => {
    if (!pileId) {
      setError('Choose a compost pile.');
      return;
    }
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be a positive number.');
      return;
    }

    setError(null);
    try {
      await createApplication.mutateAsync({
        pile_id: pileId,
        application_date: new Date().toISOString(),
        amount: parsedAmount,
        unit,
        target_type: 'bed',
        notes: notes.trim() || undefined,
      });
      Alert.alert('Compost applied', 'The application was recorded for this bed.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the application.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Apply compost to bed</Text>
            <Text style={styles.subtitle}>Record which pile, amount, and unit were used.</Text>

            <Text style={styles.label}>Compost pile</Text>
            {pilesQuery.isLoading ? (
              <Text style={styles.hint}>Loading piles...</Text>
            ) : pilesQuery.data && pilesQuery.data.length > 0 ? (
              <View style={styles.chipRow}>
                {pilesQuery.data.map((pile) => (
                  <TouchableOpacity
                    key={pile.id}
                    style={[styles.chip, pileId === pile.id && styles.chipActive]}
                    onPress={() => setPileId(pile.id)}
                    disabled={createApplication.isPending}
                  >
                    <Text style={styles.chipText}>{pile.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.hint}>No compost piles yet.</Text>
            )}

            <View style={styles.fieldRow}>
              <View style={styles.field}>
                <Text style={styles.label}>Amount</Text>
                <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="10" placeholderTextColor={colors.textMuted} />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Unit</Text>
                <View style={styles.chipRow}>
                  {units.map((u) => (
                    <TouchableOpacity key={u} style={[styles.chip, unit === u && styles.chipActive]} onPress={() => setUnit(u)}>
                      <Text style={styles.chipText}>{u}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Optional application notes" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} />
            </View>

            {error && <Text style={styles.error}>{error}</Text>}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={createApplication.isPending}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.submitButton, createApplication.isPending && styles.disabled]} onPress={submit} disabled={createApplication.isPending}>
                <Text style={styles.submitText}>{createApplication.isPending ? 'Recording...' : 'Record Application'}</Text>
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
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '90%', borderWidth: 1, borderColor: colors.border },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { flex: 1, minWidth: 100, gap: spacing.xs },
  input: { ...typography.bodySmall, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text },
  textArea: { minHeight: 80, paddingTop: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  hint: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.bodySmall, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  submitText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
