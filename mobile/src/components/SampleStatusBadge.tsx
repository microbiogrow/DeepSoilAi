import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import {
  SAMPLE_STATUS_LABELS,
  SAMPLE_LOCATION_LABELS,
  type SampleStatus,
  type SampleLocationStatus,
  type LabStatus,
} from '@/types';

export function SampleStatusBadge({
  status,
  locationStatus,
  labStatus,
  labName,
}: {
  status: SampleStatus;
  locationStatus?: SampleLocationStatus | null;
  labStatus?: LabStatus;
  labName?: string | null;
}) {
  const statusColor =
    status === 'analysis_complete' || status === 'complete'
      ? colors.success
      : status === 'analysis_in_progress' || status === 'in_progress'
        ? colors.info
        : status === 'analysis_failed'
          ? colors.error
          : colors.secondary;

  return (
    <View style={styles.row}>
      <View style={[styles.badge, { borderColor: statusColor }]}>
        <Text style={[styles.badgeText, { color: statusColor }]}>
          {SAMPLE_STATUS_LABELS[status] ?? status}
        </Text>
      </View>
      {locationStatus && (
        <View style={styles.badgeSubtle}>
          <Text style={styles.subtleText}>
            GPS: {SAMPLE_LOCATION_LABELS[locationStatus] ?? locationStatus}
          </Text>
        </View>
      )}
      {labStatus && (
        <View style={styles.badgeSubtle}>
          <Text style={styles.subtleText}>
            {labName ?? 'Lab'}: {labStatus === 'complete' ? 'Complete' : labStatus === 'in_progress' ? 'In Progress' : 'Pending'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  badge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { ...typography.caption, fontWeight: '600' },
  badgeSubtle: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  subtleText: { ...typography.caption, color: colors.textSecondary },
});
