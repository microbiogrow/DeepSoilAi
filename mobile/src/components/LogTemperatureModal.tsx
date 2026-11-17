/**
 * LogTemperatureModal — record 1-3 probe temperatures for a pile.
 * Writes through the backend API so stage/progress/alert evaluation runs server-side.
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
import { useLogTemperature } from '@/hooks/usePiles';

interface LogTemperatureModalProps {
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

export function LogTemperatureModal({
  pileId,
  onClose,
  onSaved,
}: LogTemperatureModalProps) {
  const logTemperature = useLogTemperature();

  const [date, setDate] = useState(new Date().toISOString());
  const [unit, setUnit] = useState<'F' | 'C'>('F');
  const [temp1, setTemp1] = useState('');
  const [temp2, setTemp2] = useState('');
  const [temp3, setTemp3] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Enter a valid date/time.');
      return;
    }

    const values = [parseProbe(temp1), parseProbe(temp2), parseProbe(temp3)];
    const provided = values.filter((v): v is number => v !== null);

    if (provided.length === 0) {
      setError('At least one temperature probe is required.');
      return;
    }

    const avg = provided.reduce((sum, value) => sum + value, 0) / provided.length;

    setError(null);
    logTemperature.mutate(
      {
        pileId,
        date: parsedDate.toISOString(),
        temperature_1: values[0],
        temperature_2: values[1],
        temperature_3: values[2],
        temperature_avg: Number(avg.toFixed(2)),
        unit,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          onSaved();
          onClose();
        },
        onError: (err) => {
          const message = err instanceof Error ? err.message : 'Failed to log temperature';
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
            <Text style={styles.title}>Log Temperature</Text>
            <Text style={styles.subtitle}>Enter one or more probe readings.</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Date/Time</Text>
              <TextInput
                style={styles.input}
                value={date}
                onChangeText={setDate}
                placeholder="ISO timestamp"
                placeholderTextColor={colors.textMuted}
                editable={!logTemperature.isPending}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Unit</Text>
              <View style={styles.unitRow}>
                {(['F', 'C'] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitButton, unit === u && styles.unitButtonActive]}
                    onPress={() => setUnit(u)}
                    disabled={logTemperature.isPending}
                  >
                    <Text
                      style={[styles.unitText, unit === u && styles.unitTextActive]}
                    >
                      {u === 'F' ? 'Fahrenheit' : 'Celsius'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.probeRow}>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 1</Text>
                <TextInput
                  style={styles.input}
                  value={temp1}
                  onChangeText={setTemp1}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 140"
                  placeholderTextColor={colors.textMuted}
                  editable={!logTemperature.isPending}
                />
              </View>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 2</Text>
                <TextInput
                  style={styles.input}
                  value={temp2}
                  onChangeText={setTemp2}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 155"
                  placeholderTextColor={colors.textMuted}
                  editable={!logTemperature.isPending}
                />
              </View>
              <View style={styles.probeField}>
                <Text style={styles.label}>Probe 3</Text>
                <TextInput
                  style={styles.input}
                  value={temp3}
                  onChangeText={setTemp3}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 150"
                  placeholderTextColor={colors.textMuted}
                  editable={!logTemperature.isPending}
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
                editable={!logTemperature.isPending}
                maxLength={500}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={logTemperature.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, logTemperature.isPending && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={logTemperature.isPending}
              >
                {logTemperature.isPending ? (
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
  unitRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  unitButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  unitButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  unitText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  unitTextActive: {
    color: colors.white,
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
