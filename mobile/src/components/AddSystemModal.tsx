import { useState } from 'react';
import {
  Modal, View, Text, TextInput, StyleSheet, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useCreateSystem } from '@/hooks/useSystems';

const SYSTEM_TYPES = [
  'Guild', 'Polyculture', 'Cover Crop Mix', 'Succession Planting',
  'Tree Guild', 'Food Forest', 'Companion Planting', 'Monoculture',
  'Experimental', 'Other',
];

export function AddSystemModal({
  bedId,
  onClose,
}: {
  bedId: string;
  onClose: () => void;
}) {
  const createSystem = useCreateSystem(bedId);
  const [name, setName] = useState('');
  const [systemType, setSystemType] = useState<string | null>(null);
  const [objective, setObjective] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) {
      setError('System name is required.');
      return;
    }
    setError(null);
    try {
      await createSystem.mutateAsync({
        garden_bed_id: bedId,
        name: name.trim(),
        system_type: systemType,
        objective: objective.trim() || null,
        description: description.trim() || null,
        management_notes: notes.trim() || null,
      });
      Alert.alert('System created', 'The ecological grouping is linked to this bed.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the system.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>New Garden System</Text>
            <Text style={styles.subtitle}>Group plant sets by ecological function within this bed.</Text>
            <View style={styles.field}>
              <Text style={styles.label}>Name *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g., Three Sisters Guild" placeholderTextColor={colors.textMuted} autoFocus />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>System type</Text>
              <View style={styles.chipRow}>
                {SYSTEM_TYPES.map((type) => (
                  <TouchableOpacity key={type} style={[styles.chip, systemType === type && styles.chipActive]} onPress={() => setSystemType(type)}>
                    <Text style={styles.chipText}>{type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Objective</Text>
              <TextInput style={styles.input} value={objective} onChangeText={setObjective} placeholder="e.g., corn structure + beans nitrogen + squash cover" placeholderTextColor={colors.textMuted} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="Environmental context" placeholderTextColor={colors.textMuted} multiline numberOfLines={3} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Management notes</Text>
              <TextInput style={[styles.input, styles.textArea]} value={notes} onChangeText={setNotes} placeholder="Planting order, spacing, care" placeholderTextColor={colors.textMuted} multiline numberOfLines={2} />
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={createSystem.isPending}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.submitButton, createSystem.isPending && styles.disabled]} onPress={submit} disabled={createSystem.isPending}>
                <Text style={styles.submitText}>{createSystem.isPending ? 'Creating...' : 'Create System'}</Text>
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  error: { ...typography.bodySmall, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  submitText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
