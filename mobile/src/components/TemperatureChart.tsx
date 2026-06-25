/**
 * TemperatureChart — line chart for pile temperature history.
 * Uses react-native-gifted-charts for smooth rendering.
 */

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { colors, spacing, typography } from '@/theme';
import type { TemperatureReading } from '@/types';

interface TemperatureChartProps {
  readings: TemperatureReading[];
  title?: string;
}

const CHART_WIDTH = Dimensions.get('window').width - spacing.lg * 2 - spacing.md * 2;

export function TemperatureChart({ readings, title = 'Temperature' }: TemperatureChartProps) {
  const chartData = useMemo(() => {
    if (!readings.length) return { data: [], max: 100 };

    const sorted = [...readings].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    const values = sorted.map((r) => r.temperature_avg);
    const max = Math.max(...values, 80);

    return {
      data: sorted.map((r) => ({
        value: r.temperature_avg,
        label: new Date(r.date).toLocaleDateString('en-US', {
          month: 'numeric',
          day: 'numeric',
        }),
        dataPointText: `${Math.round(r.temperature_avg)}°`,
      })),
      max: Math.ceil(max / 20) * 20 + 20,
    };
  }, [readings]);

  if (!readings.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No temperature data yet</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <LineChart
        data={chartData.data}
        width={CHART_WIDTH}
        height={180}
        color={colors.error}
        thickness={2}
        startFillColor={colors.error + '20'}
        endFillColor={colors.error + '02'}
        startOpacity={0.6}
        endOpacity={0.1}
        dataPointsColor={colors.error}
        textColor={colors.textMuted}
        textFontSize={10}
        yAxisColor={colors.border}
        xAxisColor={colors.border}
        yAxisTextStyle={{ color: colors.textMuted, fontSize: 10 }}
        maxValue={chartData.max}
        noOfSections={4}
        spacing={readings.length > 8 ? 40 : 50}
        initialSpacing={10}
        curved
        showDataPointOnFocus
        pointerConfig={{
          pointerStripHeight: 160,
          pointerStripColor: colors.border,
          pointerStripWidth: 1,
          pointerColor: colors.error,
          radius: 5,
          pointerLabelWidth: 100,
          pointerLabelHeight: 90,
          activatePointersOnLongPress: true,
          autoAdjustPointerLabelPosition: true,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    ...typography.label,
    color: colors.textSecondary,
    textTransform: 'none',
    letterSpacing: 0,
    marginBottom: spacing.sm,
  },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.bodySmall,
    color: colors.textMuted,
  },
});
