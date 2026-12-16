import { useState } from 'react';
import {
  Modal, View, Text, TextInput, StyleSheet, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useCreatePlantSet } from '@/hooks/usePlantSets';

export function AddPlantSetModal({
  bedId,
  facilityId,
  onClose,
}: {
  bedId: string;
  facilityId?: string | null;
  onClose: () => void;
}) {
  const createSet = useCreatePlantSet(bedId);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [datePlanted, setDatePlanted] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) {
      setError('Plant set name is required.');
      return;
    }
    setError(null);
    try {
      await createSet.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        notes_sfw: notes.trim() || null,
        bed_id: bedId,
        facility_id: facilityId ?? null,
        date_planted: datePlanted,
      });
      Alert.alert('Plant set created', 'The set is linked to this bed.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the plant set.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>New Plant Set</Text>
            <Text style={styles.subtitle}>Group plants in this bed by purpose, tray, or guild.</Text>
            <View style={styles.field}>
              <Text style={styles.label}>Name *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g., Spring tomato tray" placeholderTextColor={colors.textMuted} autoFocus />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="What is grouped here?" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Management notes" placeholderTextColor={colors.textMuted} multiline numberOfLines={2} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Date planted</Text>
              <TextInput style={styles.input} value={datePlanted} onChangeText={setDatePlanted} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted} />
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={createSet.isPending}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.submitButton, createSet.isPending && styles.disabled]} onPress={submit} disabled={createSet.isPending}>
                <Text style={styles.submitText}>{createSet.isPending ? 'Creating...' : 'Create Set'}</Text>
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
  field: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  input: { ...typography.bodySmall, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text },
  textArea: { minHeight: 80, paddingTop: spacing.sm },
  error: { ...typography.bodySmall, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  submitText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
