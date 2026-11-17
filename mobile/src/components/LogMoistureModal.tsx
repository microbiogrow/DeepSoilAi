/**
 * LogMoistureModal — record 1-3 moisture probe percentages for a pile.
 * Backend computes the average and moisture status.
 */

import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useLogMoisture } from '@/hooks/usePiles';

interface LogMoistureModalProps {
  pileId: string;
  onClose: () => void;
  onSaved: () => void;
}

const parseProbe = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

export function LogMoistureModal({
  pileId,
  onClose,
  onSaved,
}: LogMoistureModalProps) {
  const logMoisture = useLogMoisture();

  const [readingDate, setReadingDate] = useState(new Date().toISOString());
  const [moisture1, setMoisture1] = useState('');
  const [moisture2, setMoisture2] = useState('');
  const [moisture3, setMoisture3] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const parsedDate = new Date(readingDate);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Enter a valid date/time.');
      return;
    }

    const values = [parseProbe(moisture1), parseProbe(moisture2), parseProbe(moisture3)];
    const provided = values.filter((v): v is number => v !== null);

    if (provided.length === 0) {
      setError('At least one moisture probe is required.');
      return;
    }

    setError(null);
    logMoisture.mutate(
      {
        pileId,
        reading_date: parsedDate.toISOString(),
        moisture_1: values[0],
        moisture_2: values[1],
        moisture_3: values[2],
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          onSaved();
          onClose();
        },
        onError: (err) => {
          const message = err instanceof Error ? err.message : 'Failed to log moisture';
          setError(message);
          Alert.alert('Error', message);
        },
      },
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Log Moisture</Text>
            <Text style={styles.subtitle}>Enter one or more moisture percentages.</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Date/Time</Text>
              <TextInput
                style={styles.input}
                value={readingDate}
                onChangeText={setReadingDate}
                placeholder="ISO timestamp"
                placeholderTextColor={colors.textMuted}
                editable={!logMoisture.isPending}
              />
            </View>

            <View style={styles.probeRow}>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 1 (%)</Text>
                <TextInput
                  style={styles.input}
                  value={moisture1}
                  onChangeText={setMoisture1}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 45"
                  placeholderTextColor={colors.textMuted}
                  editable={!logMoisture.isPending}
                />
              </View>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 2 (%)</Text>
                <TextInput
                  style={styles.input}
                  value={moisture2}
                  onChangeText={setMoisture2}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 50"
                  placeholderTextColor={colors.textMuted}
                  editable={!logMoisture.isPending}
                />
              </View>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 3 (%)</Text>
                <TextInput
                  style={styles.input}
                  value={moisture3}
                  onChangeText={setMoisture3}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 55"
                  placeholderTextColor={colors.textMuted}
                  editable={!logMoisture.isPending}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional notes"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                editable={!logMoisture.isPending}
                maxLength={500}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={logMoisture.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, logMoisture.isPending && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={logMoisture.isPending}
              >
                {logMoisture.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.saveText}>Save Reading</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.black + '55',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '90%',
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
    textTransform: 'none',
    letterSpacing: 0,
  },
  input: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    color: colors.text,
  },
  textArea: {
    minHeight: 60,
    paddingTop: spacing.sm + 4,
  },
  probeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  probeField: {
    flex: 1,
    gap: spacing.xs,
  },
  error: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  cancelText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
});
