/**
 * BatchReadinessPanel — 50-bucket readiness, category saturation, warnings.
 */

import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { BatchPlan } from '@/types';

interface BatchReadinessPanelProps {
  plan: BatchPlan;
  onPreview?: () => void;
  previewing?: boolean;
}

function fmt(n: number | null | undefined, digits = 2): string {
  if (n == null) return '—';
  return Number(n).toFixed(digits);
}

function statusStyle(status: BatchPlan['status']) {
  switch (status) {
    case 'ready':
      return { color: colors.success, label: 'Ready' };
    case 'ready_with_warnings':
      return { color: colors.warning, label: 'Ready (warnings)' };
    case 'insufficient':
      return { color: colors.error, label: 'Insufficient' };
    default:
      return { color: colors.error, label: 'Composition warning' };
  }
}

export function BatchReadinessPanel({ plan, onPreview, previewing }: BatchReadinessPanelProps) {
  const badge = statusStyle(plan.status);
  const hiNSat = plan.adjusted.hiN > 0 ? (plan.hiNBuckets / plan.adjusted.hiN) * 100 : 0;
  const greenSat = plan.adjusted.green > 0 ? (plan.greenBuckets / plan.adjusted.green) * 100 : 0;
  const wooSat = plan.adjusted.woody > 0 ? (plan.woodyBuckets / plan.adjusted.woody) * 100 : 0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Batch Readiness</Text>
          <Text style={styles.subtitle}>
            Target: {fmt(plan.targetBuckets, 0)} buckets ({plan.bucketSizeGal} gal each)
          </Text>
        </View>
        <View style={[styles.statusBadge, { borderColor: badge.color }]}>
          <Text style={[styles.statusText, { color: badge.color }]}>{badge.label}</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Available</Text>
          <Text style={styles.gridValue}>{fmt(plan.availableBuckets)} bkt</Text>
        </View>
        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Used in plan</Text>
          <Text style={styles.gridValue}>{fmt(plan.totalBucketsUsed)} bkt</Text>
        </View>
        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Blended C:N</Text>
          <Text style={styles.gridValue}>{fmt(plan.blendedCnRatio, 1)}:1</Text>
        </View>
        <View style={styles.gridItem}>
          <Text style={styles.gridLabel}>Guideline base</Text>
          <Text style={styles.gridValue}>
            {fmt(plan.guideline.hiN, 0)}/{fmt(plan.guideline.green, 0)}/{fmt(plan.guideline.woody, 0)}
          </Text>
        </View>
      </View>

      <CategoryBar
        label="Hi-Nitrogen"
        used={plan.hiNBuckets}
        target={plan.adjusted.hiN}
        pct={hiNSat}
        color={colors.warning}
      />
      <CategoryBar
        label="Greens"
        used={plan.greenBuckets}
        target={plan.adjusted.green}
        pct={greenSat}
        color={colors.success}
      />
      <CategoryBar
        label="Woody"
        used={plan.woodyBuckets}
        target={plan.adjusted.woody}
        pct={wooSat}
        color={colors.info}
      />

      {plan.warnings.length > 0 && (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>Warnings</Text>
          {plan.warnings.map((w) => (
            <Text key={w} style={styles.warningText}>• {w}</Text>
          ))}
        </View>
      )}

      <Text style={styles.note}>
        Adjusted allocation: {fmt(plan.adjusted.hiN)} Hi-N / {fmt(plan.adjusted.green)} Green /{' '}
        {fmt(plan.adjusted.woody)} Woody. The 1/3/6 guideline is adjusted by C:N and green heat.
      </Text>

      {onPreview && (
        <TouchableOpacity
          style={[styles.previewButton, (previewing || plan.status === 'insufficient') && styles.buttonDisabled]}
          onPress={onPreview}
          disabled={previewing || plan.status === 'insufficient'}
        >
          <Text style={styles.previewText}>
            {previewing ? 'Creating preview…' : 'Preview batch'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function CategoryBar({
  label,
  used,
  target,
  pct,
  color,
}: {
  label: string;
  used: number;
  target: number;
  pct: number;
  color: string;
}) {
  const width = Math.min(100, Math.max(0, pct));
  return (
    <View style={styles.barBlock}>
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barValue}>
          {fmt(used)} / {fmt(target)} bkt
        </Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${width}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.body,
    color: colors.text,
    fontWeight: '700',
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  statusText: {
    ...typography.caption,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  gridItem: {
    flex: 1,
    minWidth: 80,
    gap: 2,
  },
  gridLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  gridValue: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '600',
  },
  barBlock: {
    gap: spacing.xs,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  barValue: {
    ...typography.caption,
    color: colors.textMuted,
  },
  barTrack: {
    height: 6,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
  warningBox: {
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 8,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  warningTitle: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '700',
  },
  warningText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
  },
  previewButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  previewText: {
    ...typography.bodySmall,
    color: colors.white,
    fontWeight: '600',
  },
});
