/**
 * Inventory lot detail — edit amount/unit/readiness, view bucket equivalent.
 */

import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useInventoryLot, useUpdateInventoryLot, useDeleteInventoryLot } from '@/hooks/useInventory';
import type { InventoryReadiness } from '@/types';

function fmt(n: number | null | undefined, digits = 2): string {
  if (n == null) return '—';
  return Number(n).toFixed(digits);
}

export default function InventoryLotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const lot = useInventoryLot(id);
  const update = useUpdateInventoryLot();
  const remove = useDeleteInventoryLot();

  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('');
  const [readiness, setReadiness] = useState<InventoryReadiness>('ready');
  const [notes, setNotes] = useState('');

  const data = lot.data;

  useEffect(() => {
    if (!data) return;
    setAmount(String(data.amount));
    setUnit(data.unit);
    setReadiness(data.readiness);
    setNotes(data.notes ?? '');
  }, [data]);

  if (lot.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading lot...</Text>
      </View>
    );
  }

  if (lot.isError || !data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Lot not found</Text>
        <Text style={styles.errorBody}>
          {lot.error instanceof Error ? lot.error.message : 'Unknown error'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => lot.refetch()}>
          <Text style={styles.retryText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleSave = () => {
    const parsed = Number(amount);
    const trimmedUnit = unit.trim();
    if (!Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Invalid amount', 'Enter a positive amount.');
      return;
    }
    if (!trimmedUnit) {
      Alert.alert('Invalid unit', 'Enter a unit.');
      return;
    }
    update.mutate(
      { id, patch: { amount: parsed, unit: trimmedUnit, readiness, notes: notes.trim() || null } },
      {
        onSuccess: () => Alert.alert('Saved', 'Inventory lot updated.'),
        onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Update failed'),
      },
    );
  };

  const handleDelete = () => {
    Alert.alert('Delete lot', 'This removes the lot from inventory.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove.mutate(id, {
            onSuccess: () => router.back(),
            onError: (err) => Alert.alert('Error', err instanceof Error ? err.message : 'Delete failed'),
          });
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Text style={styles.name}>{data.material_name}</Text>
        <Text style={styles.bucket}>{fmt(data.bucket_equiv)} bucket equivalents</Text>
        <View style={styles.badges}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{data.effective_category}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{data.readiness}</Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{data.status}</Text>
          </View>
        </View>
        <View style={styles.meta}>
          {data.mass_kg != null && (
            <Text style={styles.metaText}>
              {fmt(data.mass_kg)} kg{data.mass_is_estimate ? ' (est.)' : ''}
            </Text>
          )}
          {data.cn_ratio != null && <Text style={styles.metaText}>C:N {fmt(data.cn_ratio, 1)}:1</Text>}
          <Text style={styles.metaText}>Input: {fmt(data.amount)} {data.unit}</Text>
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Amount</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          editable={!update.isPending}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Unit</Text>
        <TextInput
          style={styles.input}
          value={unit}
          onChangeText={setUnit}
          editable={!update.isPending}
          maxLength={30}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Readiness</Text>
        <View style={styles.row}>
          {(['ready', 'needs_dry_down', 'processed'] as InventoryReadiness[]).map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.pill, readiness === r && styles.pillActive]}
              onPress={() => setReadiness(r)}
              disabled={update.isPending}
            >
              <Text style={[styles.pillText, readiness === r && styles.pillTextActive]}>
                {r === 'needs_dry_down' ? 'dry-down' : r}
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
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          editable={!update.isPending}
          maxLength={500}
        />
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
          disabled={update.isPending}
        >
          <Text style={styles.cancelText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveButton, update.isPending && styles.disabled]}
          onPress={handleSave}
          disabled={update.isPending}
        >
          {update.isPending ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.deleteButton} onPress={handleDelete} disabled={remove.isPending}>
        <Text style={styles.deleteText}>{remove.isPending ? 'Deleting…' : 'Delete lot'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  loadingText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.error,
  },
  errorBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  retryText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  name: {
    ...typography.h2,
    color: colors.text,
  },
  bucket: {
    ...typography.body,
    color: colors.primaryLight,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaText: {
    ...typography.caption,
    color: colors.textMuted,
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
    minHeight: 80,
    paddingTop: spacing.sm + 4,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    backgroundColor: colors.surface,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  pillTextActive: {
    color: colors.white,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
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
  disabled: {
    opacity: 0.7,
  },
  saveText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  deleteText: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '600',
  },
});
