/**
 * CFLT report viewer.
 */

import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Share } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useSampleReport } from '@/hooks/useReports';

export default function SampleReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const report = useSampleReport(id);

  const share = async () => {
    if (!report.data) return;
    await Share.share({ message: JSON.stringify(report.data, null, 2) });
  };

  if (report.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.meta}>Generating report...</Text>
      </View>
    );
  }

  if (report.isError || !report.data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Report unavailable</Text>
        <Text style={styles.errorBody}>
          {report.error instanceof Error ? report.error.message : 'Could not generate the report.'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => report.refetch()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const r = report.data;
  const framesWithData = r.mainAssessment?.grid.filter((cell) => cell.frame) ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>CFLT Report</Text>
      <Text style={styles.meta}>Generated {new Date(r.generatedAt).toLocaleString()} · v{r.version}</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sample</Text>
        <Text style={styles.body}>{r.sample.name ?? 'Unnamed sample'}</Text>
        <Text style={styles.meta}>Collected: {r.sample.collectionDate ?? '—'}</Text>
        <Text style={styles.meta}>Status: {r.sample.status} · Source: {r.sample.source ?? '—'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Chain of Custody</Text>
        {r.chainOfCustody ? (
          <>
            <Text style={styles.meta}>Boundary: {r.chainOfCustody.boundaryDefinition ?? '—'}</Text>
            <Text style={styles.meta}>Method: {r.chainOfCustody.collectionMethod ?? '—'}</Text>
            <Text style={styles.meta}>Grid: {r.chainOfCustody.gridStrategy ?? '—'}</Text>
            <Text style={styles.meta}>Shipping: {r.chainOfCustody.shippingMethod ?? '—'}</Text>
            <Text style={styles.meta}>Received: {r.chainOfCustody.receivedAt ?? '—'}</Text>
            <Text style={styles.meta}>Time to assessment: {r.chainOfCustody.timeToAssessmentHours ?? '—'} h</Text>
          </>
        ) : (
          <Text style={styles.meta}>No custody fields recorded.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dilutions ({r.dilutions.length})</Text>
        {r.dilutions.length > 0 ? r.dilutions.map((d) => (
          <Text key={d.id} style={styles.meta}>
            {d.label} · {d.dilutionFactorNumerator}:{d.dilutionFactorDenominator} · {d.waterSource ?? '—'}
          </Text>
        )) : <Text style={styles.meta}>No dilutions recorded.</Text>}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Main Assessment</Text>
        {r.mainAssessment ? (
          <>
            <Text style={styles.meta}>Completed: {r.mainAssessment.completedAt ?? '—'}</Text>
            <Text style={styles.meta}>Captured frames: {framesWithData.length}</Text>
            {r.mainAssessment.statistics.map((stat) => (
              <Text key={stat.organismType} style={styles.meta}>
                {stat.organismType.replaceAll('_', ' ')}: mean {stat.meanPerFov.toFixed(2)} · CV {stat.cvPct.toFixed(1)}% · {stat.reliability}
              </Text>
            ))}
          </>
        ) : (
          <Text style={styles.meta}>No main assessment.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nematode Scan</Text>
        {r.nematodeScan ? (
          r.nematodeScan.totals.map((row) => (
            <Text key={row.functionalGroup} style={styles.meta}>
              {row.functionalGroup}: {row.totalCount} ({row.pctOfTotal.toFixed(1)}%)
            </Text>
          ))
        ) : (
          <Text style={styles.meta}>No nematode scan.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contamination / Disposal</Text>
        <Text style={styles.meta}>Severity: {r.contamination.severity}</Text>
        <Text style={styles.meta}>Recommended disposal: {r.contamination.recommendedDisposal}</Text>
        <Text style={styles.meta}>Disposal status: {r.disposalStatus ?? '—'}</Text>
        {r.contamination.clientNotificationDraft && (
          <Text style={styles.body}>{r.contamination.clientNotificationDraft}</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Assessor</Text>
        <Text style={styles.meta}>User: {r.assessor.userId}</Text>
        <Text style={styles.meta}>CLT code: {r.assessor.cltCode ?? '—'}</Text>
        <Text style={styles.meta}>Cert: {r.assessor.certStatus ?? '—'} · expires {r.assessor.certExpiresAt ?? '—'}</Text>
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={share}>
        <Text style={styles.primaryText}>Share Report JSON</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: spacing.lg },
  title: { ...typography.h2, color: colors.text },
  body: { ...typography.bodySmall, color: colors.text },
  section: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  meta: { ...typography.caption, color: colors.textSecondary },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm },
  primaryText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },
});
