import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { SAMPLE_TYPE_LABELS, type SampleSummary } from '@/types';
import { SampleStatusBadge } from './SampleStatusBadge';

export function SampleCard({
  sample,
  onPress,
}: {
  sample: SampleSummary;
  onPress: () => void;
}) {
  const coords =
    sample.latitude != null && sample.longitude != null
      ? `${sample.latitude.toFixed(5)}, ${sample.longitude.toFixed(5)}`
      : 'No GPS';

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.header}>
        <Text style={styles.name} numberOfLines={2}>{sample.name}</Text>
        <Text style={styles.date}>
          {new Date(sample.collection_date).toLocaleDateString()}
        </Text>
      </View>
      {sample.description ? (
        <Text style={styles.description} numberOfLines={2}>{sample.description}</Text>
      ) : null}
      <SampleStatusBadge
        status={sample.status}
        locationStatus={sample.location_status}
        labStatus={sample.lab_status}
      />
      <View style={styles.metaRow}>
        <Text style={styles.meta}>{SAMPLE_TYPE_LABELS[sample.sample_type] ?? sample.sample_type}</Text>
        <Text style={styles.meta}>{coords}</Text>
      </View>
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
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  name: { ...typography.body, color: colors.text, fontWeight: '600', flex: 1 },
  date: { ...typography.caption, color: colors.textMuted },
  description: { ...typography.bodySmall, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  meta: {
    ...typography.caption,
    color: colors.primaryLight,
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 4,
  },
});
