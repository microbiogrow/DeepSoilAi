/**
 * BuildBatchModal — confirm an inventory batch and create the pile.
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
import { useBuildBatch } from '@/hooks/useInventory';
import type { BatchPlan } from '@/types';

interface BuildBatchModalProps {
  batchId: string;
  plan: BatchPlan;
  visible: boolean;
  onClose: () => void;
  onBuilt?: (pileId: string) => void;
}

function fmt(n: number, digits = 2): string {
  return Number(n).toFixed(digits);
}

export function BuildBatchModal({ batchId, plan, visible, onClose, onBuilt }: BuildBatchModalProps) {
  const buildBatch = useBuildBatch();

  const [pileName, setPileName] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const total = plan.allocation.reduce((sum, line) => sum + line.bucketEquiv, 0);

  async function handleBuild() {
    setError(null);

    if (pileName.trim().length < 2) {
      setError('Pile name must be at least 2 characters.');
      return;
    }
    if (!location.trim()) {
      setError('Location is required.');
      return;
    }

    try {
      const result = await buildBatch.mutateAsync({
        batchId,
        pileName: pileName.trim(),
        location: location.trim(),
        description: description.trim() || undefined,
      });

      const pileId = result.pile?.id;
      Alert.alert(
        'Pile built from inventory',
        `Created "${pileName.trim()}" from ${fmt(total)} bucket equivalents.`,
      );
      onBuilt?.(pileId ?? '');
      onClose();
      setPileName('');
      setLocation('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build pile.');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Build pile from inventory</Text>
            <Text style={styles.subtitle}>
              Confirms the allocation and consumes the inventory lots.
            </Text>

            <View style={styles.summaryRow}>
              <View style={styles.summaryPill}>
                <Text style={styles.summaryText}>Total {fmt(total)} bkt</Text>
              </View>
              <View style={styles.summaryPill}>
                <Text style={styles.summaryText}>Hi-N {fmt(plan.hiNBuckets)}</Text>
              </View>
              <View style={styles.summaryPill}>
                <Text style={styles.summaryText}>Green {fmt(plan.greenBuckets)}</Text>
              </View>
              <View style={styles.summaryPill}>
                <Text style={styles.summaryText}>Woody {fmt(plan.woodyBuckets)}</Text>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Pile name *</Text>
              <TextInput
                style={styles.input}
                value={pileName}
                onChangeText={setPileName}
                placeholder="e.g., Spring garden pile"
                placeholderTextColor={colors.textMuted}
                editable={!buildBatch.isPending}
                maxLength={100}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Location *</Text>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="e.g., North compost bay"
                placeholderTextColor={colors.textMuted}
                editable={!buildBatch.isPending}
                maxLength={120}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Optional"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                editable={!buildBatch.isPending}
                maxLength={500}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={buildBatch.isPending}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.buildButton, buildBatch.isPending && styles.buttonDisabled]}
                onPress={handleBuild}
                disabled={buildBatch.isPending}
              >
                {buildBatch.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.buildText}>Build Pile</Text>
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
    maxHeight: '85%',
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
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  summaryPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.surface,
  },
  summaryText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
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
  buildButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buildText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
});
