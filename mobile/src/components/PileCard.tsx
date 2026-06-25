/**
 * PileCard — summary card for the compost pile list view.
 * Shows pile name, stage badge, last turn date, and turn severity indicator.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { PileDetails } from '@/types';
import { StageBadge } from './StageBadge';

interface PileCardProps {
  pile: PileDetails;
  onPress: () => void;
}

export function PileCard({ pile, onPress }: PileCardProps) {
  const lastTurned = pile.last_turned_timestamp || pile.last_turned_at;
  const formattedDate = lastTurned
    ? new Date(lastTurned).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
    : null;

  const severityColor =
    pile.turn_severity === 'danger' ? colors.error :
    pile.turn_severity === 'overdue' ? colors.warning :
    pile.turn_severity === 'due' ? colors.secondary :
    pile.turn_severity === 'due-soon' ? colors.info :
    undefined;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.topRow}>
        <Text style={styles.name} numberOfLines={1}>
          {pile.name}
        </Text>
        <StageBadge stage={pile.current_stage} size="sm" />
      </View>

      {pile.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {pile.description}
        </Text>
      ) : null}

      <View style={styles.bottomRow}>
        {formattedDate ? (
          <Text style={styles.meta}>Last turned: {formattedDate}</Text>
        ) : (
          <Text style={styles.meta}>Not yet turned</Text>
        )}

        {severityColor && pile.turn_severity && (
          <View style={[styles.severityDot, { backgroundColor: severityColor }]}>
            <Text style={styles.severityText}>
              {pile.turn_severity.replace('-', ' ')}
            </Text>
          </View>
        )}
      </View>

      {pile.safety_flag && (
        <View style={styles.safetyRow}>
          <Text style={styles.safetyText}>
            ⚠️ {pile.safety_flag === 'overheat-danger' ? 'Overheat Danger' : 'Overheat Warning'}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs + 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
    flex: 1,
  },
  description: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  severityDot: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  severityText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.white,
    textTransform: 'uppercase',
  },
  safetyRow: {
    backgroundColor: colors.warning + '20',
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  safetyText: {
    ...typography.caption,
    color: colors.warning,
    fontWeight: '600',
  },
});
