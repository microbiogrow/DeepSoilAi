/**
 * InventoryLotCard — one feedstock lot with bucket equivalent and category.
 */

import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { InventoryLot } from '@/types';

interface InventoryLotCardProps {
  lot: InventoryLot;
  onPress?: () => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Hi-Nitrogen': colors.warning,
  Greens: colors.success,
  Woody: colors.info,
};

const READINESS_LABELS: Record<string, string> = {
  needs_dry_down: 'Needs dry-down',
  ready: 'Ready',
  processed: 'Processed',
};

function fmt(n: number | null, digits = 2): string {
  if (n == null) return '—';
  return Number(n).toFixed(digits);
}

export function InventoryLotCard({ lot, onPress }: InventoryLotCardProps) {
  const categoryColor = CATEGORY_COLORS[lot.effective_category] ?? colors.textSecondary;
  const inputLabel =
    lot.unit === 'piece'
      ? `${fmt(lot.piece_count, 0)} pieces`
      : `${fmt(lot.amount)} ${lot.unit}`;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <View style={styles.headerRow}>
        <View style={styles.nameBlock}>
          <Text style={styles.name} numberOfLines={2}>
            {lot.material_name}
          </Text>
          <Text style={styles.input}>{inputLabel}</Text>
        </View>
        <Text style={styles.buckets}>{fmt(lot.bucket_equiv)} bkt</Text>
      </View>

      <View style={styles.badges}>
        <View style={[styles.badge, { borderColor: categoryColor }]}>
          <Text style={[styles.badgeText, { color: categoryColor }]}>
            {lot.effective_category}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{READINESS_LABELS[lot.readiness] ?? lot.readiness}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{lot.status}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        {lot.mass_kg != null && (
          <Text style={styles.meta}>
            {fmt(lot.mass_kg)} kg{lot.mass_is_estimate ? ' (est.)' : ''}
          </Text>
        )}
        {lot.cn_ratio != null && <Text style={styles.meta}>C:N {fmt(lot.cn_ratio, 1)}:1</Text>}
        {lot.source && <Text style={styles.meta}>{lot.source}</Text>}
        {lot.location && (
          <Text style={styles.meta} numberOfLines={1}>
            {lot.location}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nameBlock: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  input: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  buckets: {
    ...typography.h3,
    color: colors.primaryLight,
    fontWeight: '700',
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
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
