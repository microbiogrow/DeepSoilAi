import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Alert, ActivityIndicator } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import {
  useAssessmentStatistics, useAssessmentGrid, useNematodeTotals, useCompleteAssessment,
} from '@/hooks/useAssessments';
import {
  ASSESSMENT_TYPE_LABELS, ASSESSMENT_PATTERN_LABELS, RELIABILITY_LABELS,
  type SampleAssessment,
} from '@/types';

export function AssessmentDetailModal({
  sampleId,
  assessment,
  onClose,
}: {
  sampleId: string;
  assessment: SampleAssessment;
  onClose: () => void;
}) {
  const stats = useAssessmentStatistics(assessment.id);
  const grid = useAssessmentGrid(assessment.id);
  const nematode = useNematodeTotals(assessment.id);
  const complete = useCompleteAssessment(sampleId, assessment.id);
  const frameCount = grid.data?.frames.length ?? 0;
  const canComplete = assessment.status !== 'complete' && frameCount > 0 && !complete.isPending;

  const handleComplete = async () => {
    try {
      await complete.mutateAsync();
      Alert.alert('Assessment complete', 'The session is marked complete.');
      onClose();
    } catch (err) {
      Alert.alert('Could not complete', err instanceof Error ? err.message : 'No frames or access error.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>{ASSESSMENT_TYPE_LABELS[assessment.assessmentType]}</Text>
            <Text style={styles.subtitle}>
              {ASSESSMENT_PATTERN_LABELS[assessment.pattern]} · {assessment.status}
              {assessment.completedAt ? ` · completed ${new Date(assessment.completedAt).toLocaleDateString()}` : ''}
            </Text>

            {stats.isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : stats.isError ? (
              <Text style={styles.error}>Could not load statistics.</Text>
            ) : stats.data && stats.data.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Statistics</Text>
                {stats.data.map((row) => (
                  <View key={row.organismType} style={styles.statRow}>
                    <Text style={styles.statName}>{row.organismType.replaceAll('_', ' ')}</Text>
                    <Text style={styles.meta}>
                      mean {row.meanPerFov.toFixed(2)} · SD {row.stdDev.toFixed(2)} · CV {row.cvPct.toFixed(1)}% · {RELIABILITY_LABELS[row.reliability]}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.meta}>No statistics yet.</Text>
            )}

            {assessment.assessmentType === 'nematode_scan' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Nematode Totals</Text>
                {nematode.isLoading ? (
                  <Text style={styles.meta}>Loading nematode totals...</Text>
                ) : nematode.isError ? (
                  <Text style={styles.error}>Could not load nematode totals.</Text>
                ) : nematode.data && nematode.data.length > 0 ? (
                  nematode.data.map((row) => (
                    <Text key={row.functionalGroup} style={styles.meta}>
                      {row.functionalGroup}: {row.totalCount} ({row.pctOfTotal.toFixed(1)}%)
                    </Text>
                  ))
                ) : (
                  <Text style={styles.meta}>No nematode totals yet.</Text>
                )}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Frame Grid</Text>
              {grid.isLoading ? (
                <Text style={styles.meta}>Loading...</Text>
              ) : grid.isError ? (
                <Text style={styles.error}>Could not load frame grid.</Text>
              ) : grid.data && grid.data.frames.length > 0 ? (
                grid.data.frames.map((frame) => (
                  <Text key={frame.id} style={styles.meta}>
                    {frame.frameCoordinate} · reading {frame.readingNumber ?? '—'} · FOV {frame.fovIndex ?? '—'}
                  </Text>
                ))
              ) : (
                <Text style={styles.meta}>No frames yet. Desktop/lab must capture frames before completion.</Text>
              )}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                <Text style={styles.cancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, !canComplete && styles.disabled]}
                onPress={handleComplete}
                disabled={!canComplete}
              >
                <Text style={styles.primaryText}>{complete.isPending ? 'Completing...' : 'Mark Complete'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '90%', borderWidth: 1, borderColor: colors.border },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  section: { backgroundColor: colors.surface, borderRadius: 10, padding: spacing.md, gap: spacing.xs, borderWidth: 1, borderColor: colors.border },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  statRow: { borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.xs },
  statName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  meta: { ...typography.caption, color: colors.textSecondary },
  error: { ...typography.caption, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  primaryText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
