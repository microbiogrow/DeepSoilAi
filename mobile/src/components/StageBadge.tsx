/**
 * StageBadge — colored pill showing the current compost pile stage.
 * Each of the 8 stages has a distinct color.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '@/theme';
import type { PileStage } from '@/types';
import { PILE_STAGE_LABELS } from '@/types';

const stageColors: Record<PileStage, string> = {
  New: colors.stageNew,
  Prep: colors.stagePrep,
  Active: colors.stageActive,
  Thermophilic: colors.stageThermophilic,
  Mesophilic: colors.stageMesophilic,
  Maturation: colors.stageMaturation,
  Finished: colors.stageFinished,
};

interface StageBadgeProps {
  stage: PileStage;
  size?: 'sm' | 'md';
}

export function StageBadge({ stage, size = 'md' }: StageBadgeProps) {
  const bgColor = stageColors[stage] ?? colors.stageNew;
  const label = PILE_STAGE_LABELS[stage] ?? stage;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bgColor },
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
      ]}
    >
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeMd: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  text: {
    color: colors.white,
    fontWeight: '600',
  },
  textSm: {
    fontSize: 11,
  },
  textMd: {
    fontSize: 13,
  },
});
