/**
 * LogBuildoutModal — record when the pile construction/assembly was completed.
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
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useLogBuildout } from '@/hooks/usePiles';

interface LogBuildoutModalProps {
  pileId: string;
  onClose: () => void;
  onSaved: () => void;
}

export function LogBuildoutModal({ pileId, onClose, onSaved }: LogBuildoutModalProps) {
  const logBuildout = useLogBuildout();
  const [buildoutDate, setBuildoutDate] = useState(new Date().toISOString());
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const parsed = new Date(buildoutDate);
    if (Number.isNaN(parsed.getTime())) {
      setError('Enter a valid date/time.');
      return;
    }

    setError(null);
    logBuildout.mutate(
      { id: pileId, buildout_date: parsed.toISOString() },
      {
        onSuccess: () => {
          onSaved();
          onClose();
        },
        onError: (err) => {
          const message = err instanceof Error ? err.message : 'Failed to log buildout';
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
          <View style={styles.content}>
            <Text style={styles.title}>Log Buildout</Text>
            <Text style={styles.subtitle}>Record when the pile was physically assembled.</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Buildout Date/Time</Text>
              <TextInput
                style={styles.input}
                value={buildoutDate}
                onChangeText={setBuildoutDate}
                placeholder="YYYY-MM-DD or ISO timestamp"
                placeholderTextColor={colors.textMuted}
                editable={!logBuildout.isPending}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={logBuildout.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, logBuildout.isPending && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={logBuildout.isPending}
              >
                {logBuildout.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.saveText}>Save Buildout</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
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
