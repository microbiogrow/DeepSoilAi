/**
 * Sample detail: GPS header, cores, core media, custody, lab status, slides.
 * After creation, `?captureCore=1` opens the core capture modal.
 */

import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator,
  TouchableOpacity, RefreshControl, Alert, Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { colors, spacing, typography } from '@/theme';
import {
  useSampleDetail, useSampleCustody, useUploadCoreMedia, useSubmitSampleForAnalysis,
  useAssignSampleLab, useSampleDilutions,
} from '@/hooks/useSamples';
import { useMyLabs } from '@/hooks/useLabs';
import { useAssessments } from '@/hooks/useAssessments';
import {
  CaptureCoreModal, CoreCard, SampleStatusBadge,
  CreateAssessmentModal, AssessmentDetailModal,
} from '@/components';
import { SAMPLE_TYPE_LABELS, ASSESSMENT_TYPE_LABELS, type SampleCore, type SampleAssessment } from '@/types';

export default function SampleDetailScreen() {
  const params = useLocalSearchParams<{ id: string; captureCore?: string }>();
  const router = useRouter();
  const sampleId = params.id;

  const detail = useSampleDetail(sampleId);
  const custody = useSampleCustody(sampleId);
  const dilutions = useSampleDilutions(sampleId);
  const uploadMedia = useUploadCoreMedia(sampleId);
  const submit = useSubmitSampleForAnalysis(sampleId);
  const assignLab = useAssignSampleLab(sampleId);
  const labsQuery = useMyLabs();
  const assessmentsQuery = useAssessments(sampleId);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [showCreateAssessment, setShowCreateAssessment] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<string | null>(null);
  const [showCaptureCore, setShowCaptureCore] = useState(false);
  const [uploadingCoreId, setUploadingCoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sample = detail.data;
  const cores = sample?.soilSampleCores ?? [];

  useEffect(() => {
    if (params.captureCore === '1' && sample && cores.length === 0) {
      setShowCaptureCore(true);
    }
  }, [params.captureCore, sample, cores.length]);

  useEffect(() => {
    if (sample && !selectedLabId) {
      setSelectedLabId(sample.processingLabId ?? sample.submittedToLabId ?? sample.ownerLabId ?? null);
    }
  }, [sample, selectedLabId]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        detail.refetch(),
        custody.refetch(),
        dilutions.refetch(),
        assessmentsQuery.refetch(),
        labsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleAddCorePhoto = async (core: SampleCore) => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera permission needed',
          'Allow camera access to add a core photo, or open Settings.',
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Open Settings', onPress: () => void Linking.openSettings() }],
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: false,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      setUploadingCoreId(core.id);
      await uploadMedia.mutateAsync({
        coreId: core.id,
        asset: {
          uri: asset.uri,
          fileName: asset.fileName ?? 'core-photo.jpg',
          mimeType: asset.mimeType ?? 'image/jpeg',
          fileSize: asset.fileSize,
        },
      });
      await detail.refetch();
    } catch (err) {
      Alert.alert('Photo upload failed', err instanceof Error ? err.message : 'Could not upload the photo.');
    } finally {
      setUploadingCoreId(null);
    }
  };

  const handleSubmit = async () => {
    if (cores.length === 0) {
      Alert.alert('Core required', 'Capture at least one core before submitting the sample for analysis.');
      return;
    }
    setError(null);
    try {
      await submit.mutateAsync();
      Alert.alert('Submitted for analysis', 'This sample is now awaiting analysis.');
      await detail.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit the sample.');
    }
  };

  const handleAssignLab = async () => {
    if (!selectedLabId) {
      Alert.alert('Choose a lab', 'Select a lab before assigning.');
      return;
    }
    try {
      await assignLab.mutateAsync(selectedLabId);
      Alert.alert('Lab assigned', 'The sample processing lab was updated.');
      await detail.refetch();
    } catch (err) {
      Alert.alert('Lab assignment failed', err instanceof Error ? err.message : 'Could not assign the lab.');
    }
  };

  if (detail.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (detail.isError || !sample) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Failed to load sample</Text>
        <Text style={styles.errorBody}>
          {detail.error instanceof Error ? detail.error.message : 'Not found'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => detail.refetch()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const coords =
    sample.latitude != null && sample.longitude != null
      ? `${sample.latitude.toFixed(6)}, ${sample.longitude.toFixed(6)}`
      : 'No GPS';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <Text style={styles.name}>{sample.sampleName || sample.name}</Text>
      {sample.description && <Text style={styles.description}>{sample.description}</Text>}

      <SampleStatusBadge
        status={sample.status}
        locationStatus={sample.locationStatus}
        labStatus={sample.labStatus}
        labName={sample.processingLabName || sample.submittedToLabName || sample.ownerLabName}
      />

      <View style={styles.metaGrid}>
        <Text style={styles.meta}>Type: {SAMPLE_TYPE_LABELS[sample.sampleType] ?? sample.sampleType}</Text>
        <Text style={styles.meta}>Collected: {new Date(sample.collectionDate).toLocaleString()}</Text>
        <Text style={styles.meta}>GPS: {coords}</Text>
        <Text style={styles.meta}>
          Accuracy: {sample.gpsAccuracyM != null ? `${sample.gpsAccuracyM.toFixed(1)} m` : 'unknown'}
        </Text>
        <Text style={styles.meta}>Collector: {sample.collectedByName || sample.collectedByKind || 'owner'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Cores ({cores.length})</Text>
        {cores.length === 0 ? (
          <View style={styles.coreWarning}>
            <Text style={styles.warningText}>
              This sample has no core yet. Capture at least one GPS core before lab submission.
            </Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setShowCaptureCore(true)}>
              <Text style={styles.primaryText}>Capture First Core</Text>
            </TouchableOpacity>
          </View>
        ) : (
          cores.map((core, index) => (
            <CoreCard
              key={core.id}
              core={core}
              index={index}
              onAddPhoto={() => void handleAddCorePhoto(core)}
              isUploading={uploadingCoreId === core.id}
            />
          ))
        )}
        {cores.length > 0 && (
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setShowCaptureCore(true)}>
            <Text style={styles.secondaryText}>Add Another Core</Text>
          </TouchableOpacity>
        )}
      </View>

      {sample.slides && sample.slides.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Lab Slides / Results</Text>
          {sample.slides.map((slide) => {
            const summary = slide.analysisSummary;
            return (
              <View key={slide.id} style={styles.slideCard}>
                <Text style={styles.slideTitle}>
                  {slide.name || `Slide #${slide.slideNumber}`}
                </Text>
                <Text style={styles.meta}>Status: {slide.analysisStatus || slide.status}</Text>
                {summary && (
                  <Text style={styles.meta}>
                    Bacteria {summary.bacteriaTotal ?? 0} · Fungi {summary.fungiTotal ?? 0} ·
                    Actinobacteria {summary.actinobacteriaTotal ?? 0} · Media {summary.analyzedMediaCount ?? 0}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dilutions (lab-set)</Text>
        <Text style={styles.meta}>The lab tech sets these when preparing slide media; mobile only displays them.</Text>
        {dilutions.isLoading ? (
          <Text style={styles.meta}>Loading dilutions...</Text>
        ) : dilutions.isError ? (
          <Text style={styles.inlineError}>Could not load dilutions.</Text>
        ) : dilutions.data && dilutions.data.length > 0 ? (
          dilutions.data.map((dilution) => (
            <View key={dilution.id} style={styles.dilutionRow}>
              <Text style={styles.meta}>{dilution.label}</Text>
              <Text style={styles.meta}>
                {dilution.dilutionFactorNumerator}:{dilution.dilutionFactorDenominator} · {dilution.waterSource ?? '—'}
              </Text>
              <Text style={styles.meta}>
                Prep: {new Date(dilution.prepDate).toLocaleString()}
                {dilution.parentDilutionId ? ` · parent ${dilution.parentDilutionId.slice(0, 8)}` : ''}
              </Text>
              {dilution.prepNotes && <Text style={styles.meta}>{dilution.prepNotes}</Text>}
            </View>
          ))
        ) : (
          <Text style={styles.meta}>No dilution records yet. The lab sets them at slide prep.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Assessments ({assessmentsQuery.data?.length ?? 0})</Text>
        {assessmentsQuery.isLoading ? (
          <Text style={styles.meta}>Loading assessments...</Text>
        ) : assessmentsQuery.isError ? (
          <Text style={styles.inlineError}>Could not load assessments.</Text>
        ) : assessmentsQuery.data && assessmentsQuery.data.length > 0 ? (
          assessmentsQuery.data.map((assessment) => (
            <TouchableOpacity
              key={assessment.id}
              style={styles.assessmentRow}
              onPress={() => setSelectedAssessment(assessment.id)}
            >
              <Text style={styles.assessmentName}>{ASSESSMENT_TYPE_LABELS[assessment.assessmentType]}</Text>
              <Text style={styles.meta}>
                {assessment.status} · {assessment.expectedReadings} readings × {assessment.expectedFovs} FOVs
              </Text>
              <Text style={styles.meta}>Created {new Date(assessment.createdAt).toLocaleDateString()}</Text>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.meta}>No assessments yet.</Text>
        )}
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setShowCreateAssessment(true)}>
          <Text style={styles.secondaryText}>New Assessment</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Lab Assignment</Text>
        <Text style={styles.meta}>Default GrowLab: {sample.ownerLabName || 'GrowLab'}</Text>
        <Text style={styles.meta}>
          Current: {sample.processingLabName || sample.submittedToLabName || sample.ownerLabName || 'GrowLab'} · {sample.labStatus || 'pending'}
        </Text>
        {labsQuery.isLoading ? (
          <Text style={styles.meta}>Loading labs...</Text>
        ) : labsQuery.isError ? (
          <Text style={styles.inlineError}>Could not load labs.</Text>
        ) : labsQuery.data && labsQuery.data.length > 0 ? (
          <View style={styles.chipRow}>
            {labsQuery.data.map((lab) => (
              <TouchableOpacity
                key={lab.id}
                style={[styles.chip, selectedLabId === lab.id && styles.chipActive]}
                onPress={() => setSelectedLabId(lab.id)}
              >
                <Text style={styles.chipText}>{lab.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Text style={styles.meta}>No labs available.</Text>
        )}
        <TouchableOpacity
          style={[styles.secondaryButton, assignLab.isPending && styles.disabled]}
          onPress={handleAssignLab}
          disabled={assignLab.isPending || !selectedLabId}
        >
          <Text style={styles.secondaryText}>
            {assignLab.isPending ? 'Assigning...' : 'Assign Lab'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Chain of Custody</Text>
        {custody.isLoading ? (
          <Text style={styles.meta}>Loading custody...</Text>
        ) : custody.isError ? (
          <Text style={styles.inlineError}>Could not load custody.</Text>
        ) : custody.data && custody.data.length > 0 ? (
          custody.data.map((event) => (
            <View key={event.id} style={styles.custodyRow}>
              <Text style={styles.custodyType}>{event.eventType}</Text>
              <Text style={styles.meta}>{new Date(event.occurredAt).toLocaleString()}</Text>
              {event.notes && <Text style={styles.meta}>{event.notes}</Text>}
            </View>
          ))
        ) : (
          <Text style={styles.meta}>No custody events yet.</Text>
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.push(`/(tabs)/samples/report/${sampleId}`)}
        >
          <Text style={styles.secondaryText}>CFLT Report</Text>
        </TouchableOpacity>
        {(() => {
          const canSubmit = cores.length > 0 && ['draft', 'pending', 'collected'].includes(sample.status);
          return (
            <TouchableOpacity
              style={[styles.primaryButton, (!canSubmit || submit.isPending) && styles.disabled]}
              onPress={handleSubmit}
              disabled={!canSubmit || submit.isPending}
            >
              <Text style={styles.primaryText}>
                {submit.isPending ? 'Submitting...' : 'Submit for Analysis'}
              </Text>
            </TouchableOpacity>
          );
        })()}
        {cores.length > 0 && !['draft', 'pending', 'collected'].includes(sample.status) && (
          <Text style={styles.meta}>Already submitted or analysed.</Text>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {showCaptureCore && (
        <CaptureCoreModal
          sample={sample}
          onClose={() => setShowCaptureCore(false)}
          onCreated={() => void detail.refetch()}
        />
      )}
      {showCreateAssessment && (
        <CreateAssessmentModal sampleId={sampleId} onClose={() => setShowCreateAssessment(false)} />
      )}
      {selectedAssessment && (() => {
        const assessment: SampleAssessment | undefined = assessmentsQuery.data?.find((a) => a.id === selectedAssessment);
        return assessment ? (
          <AssessmentDetailModal
            sampleId={sampleId}
            assessment={assessment}
            onClose={() => setSelectedAssessment(null)}
          />
        ) : null;
      })()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: spacing.lg },
  name: { ...typography.h2, color: colors.text },
  description: { ...typography.bodySmall, color: colors.textSecondary },
  metaGrid: { gap: spacing.xs },
  meta: { ...typography.caption, color: colors.textSecondary },
  inlineError: { ...typography.caption, color: colors.error },
  section: { backgroundColor: colors.surface, borderRadius: 12, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  coreWarning: { gap: spacing.sm, backgroundColor: colors.surfaceVariant, borderRadius: 8, padding: spacing.md },
  warningText: { ...typography.bodySmall, color: colors.warning },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  primaryText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  secondaryButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, alignItems: 'center' },
  secondaryText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  slideCard: { backgroundColor: colors.surfaceVariant, borderRadius: 8, padding: spacing.md, gap: spacing.xs },
  slideTitle: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  dilutionRow: { borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.xs, gap: spacing.xs },
  assessmentRow: { backgroundColor: colors.surfaceVariant, borderRadius: 8, padding: spacing.md, gap: spacing.xs },
  assessmentName: { ...typography.bodySmall, color: colors.text, fontWeight: '600' },
  custodyRow: { borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: spacing.xs },
  custodyType: { ...typography.caption, color: colors.primaryLight, fontWeight: '600' },
  actions: { marginTop: spacing.sm, gap: spacing.sm },
  disabled: { opacity: 0.6 },
  error: { ...typography.bodySmall, color: colors.error },
  errorTitle: { ...typography.h3, color: colors.error },
  errorBody: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  retryButton: { marginTop: spacing.md, backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 8 },
  retryText: { ...typography.body, color: colors.white, fontWeight: '600' },
});
