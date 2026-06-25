/**
 * TurnLogItem — a single row in the turn history list.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { CompostTurn } from '@/types';

interface TurnLogItemProps {
  turn: CompostTurn;
  index: number;
}

export function TurnLogItem({ turn, index }: TurnLogItemProps) {
  const date = turn.date || turn.turn_timestamp;
  const formattedDate = date
    ? new Date(date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Unknown date';

  const formattedTime = date
    ? new Date(date).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <View style={styles.row}>
      <View style={styles.dotColumn}>
        <View style={styles.dot} />
        {index > 0 && <View style={styles.line} />}
      </View>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.date}>{formattedDate}</Text>
          {formattedTime && <Text style={styles.time}>{formattedTime}</Text>}
        </View>
        {turn.temperature_at_turn != null && (
          <Text style={styles.temp}>{turn.temperature_at_turn}°F at turn</Text>
        )}
        {turn.notes ? (
          <Text style={styles.notes} numberOfLines={3}>
            {turn.notes}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 40,
  },
  dotColumn: {
    alignItems: 'center',
    width: 20,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginTop: 4,
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
  },
  content: {
    flex: 1,
    paddingBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '600',
  },
  time: {
    ...typography.caption,
    color: colors.textMuted,
  },
  temp: {
    ...typography.caption,
    color: colors.error,
    marginTop: 2,
  },
  notes: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
  },
});
