/**
 * LogTurnModal — record a pile turn with optional start time, temperature, and notes.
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
import { useLogTurn } from '@/hooks/usePiles';

interface LogTurnModalProps {
  pileId: string;
  onClose: () => void;
  onSaved: () => void;
}

const parseOptionalNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

export function LogTurnModal({ pileId, onClose, onSaved }: LogTurnModalProps) {
  const logTurn = useLogTurn();

  const [turnDate, setTurnDate] = useState(new Date().toISOString());
  const [turnStartedAt, setTurnStartedAt] = useState('');
  const [temperatureAtTurn, setTemperatureAtTurn] = useState('');
  const [temperatureUnit, setTemperatureUnit] = useState<'F' | 'C'>('F');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const parsedTurnDate = new Date(turnDate);
    if (Number.isNaN(parsedTurnDate.getTime())) {
      setError('Enter a valid turn date/time.');
      return;
    }

    let parsedStartedAt: string | null = null;
    if (turnStartedAt.trim()) {
      const started = new Date(turnStartedAt);
      if (Number.isNaN(started.getTime())) {
        setError('Enter a valid start time.');
        return;
      }
      parsedStartedAt = started.toISOString();
    }

    setError(null);
    logTurn.mutate(
      {
        pileId,
        turn_date: parsedTurnDate.toISOString(),
        turn_started_at: parsedStartedAt,
        temperature_at_turn: parseOptionalNumber(temperatureAtTurn),
        temperature_unit:
          parseOptionalNumber(temperatureAtTurn) != null
            ? temperatureUnit
            : null,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          onSaved();
          onClose();
        },
        onError: (err) => {
          const message = err instanceof Error ? err.message : 'Failed to log turn';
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
            <Text style={styles.title}>Log Turn</Text>
            <Text style={styles.subtitle}>Record the turn completion time.</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Turn Date/Time *</Text>
              <TextInput
                style={styles.input}
                value={turnDate}
                onChangeText={setTurnDate}
                placeholder="ISO timestamp"
                placeholderTextColor={colors.textMuted}
                editable={!logTurn.isPending}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Turn Started At</Text>
              <TextInput
                style={styles.input}
                value={turnStartedAt}
                onChangeText={setTurnStartedAt}
                placeholder="Optional start timestamp"
                placeholderTextColor={colors.textMuted}
                editable={!logTurn.isPending}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Temperature at Turn</Text>
              <TextInput
                style={styles.input}
                value={temperatureAtTurn}
                onChangeText={setTemperatureAtTurn}
                placeholder="Optional temperature"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                editable={!logTurn.isPending}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Temperature Unit</Text>
              <View style={styles.unitRow}>
                {(['F', 'C'] as const).map((u) => (
                  <TouchableOpacity
                    key={u}
                    style={[styles.unitButton, temperatureUnit === u && styles.unitButtonActive]}
                    onPress={() => setTemperatureUnit(u)}
                    disabled={logTurn.isPending}
                  >
                    <Text
                      style={[styles.unitText, temperatureUnit === u && styles.unitTextActive]}
                    >
                      {u === 'F' ? 'Fahrenheit' : 'Celsius'}
                    </Text>
                  </TouchableOpacity>
                ))}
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
                editable={!logTurn.isPending}
                maxLength={2000}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={logTurn.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, logTurn.isPending && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={logTurn.isPending}
              >
                {logTurn.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.saveText}>Save Turn</Text>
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
  unitRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  unitButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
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
});
