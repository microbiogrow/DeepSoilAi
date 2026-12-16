import { useState } from 'react';
import {
  Modal, View, Text, TextInput, StyleSheet, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { colors, spacing, typography } from '@/theme';
import { useCreateAssessment, useCreateNematodeScan } from '@/hooks/useAssessments';
import { ASSESSMENT_TYPE_LABELS, type AssessmentType } from '@/types';

const MAGNIFICATIONS = [4, 10, 20, 40, 60, 100];

export function CreateAssessmentModal({
  sampleId,
  onClose,
}: {
  sampleId: string;
  onClose: () => void;
}) {
  const createAssessment = useCreateAssessment(sampleId);
  const createNematode = useCreateNematodeScan(sampleId);

  const [assessmentType, setAssessmentType] = useState<AssessmentType>('main');
  const [readings, setReadings] = useState('5');
  const [fovs, setFovs] = useState('5');
  const [magnification, setMagnification] = useState(10);
  const [lanes, setLanes] = useState('');
  const [fullCoverslip, setFullCoverslip] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pending = createAssessment.isPending || createNematode.isPending;

  const submit = async () => {
    setError(null);
    try {
      if (assessmentType === 'nematode_scan') {
        await createNematode.mutateAsync({
          scanMagnification: magnification,
          scanLanes: lanes ? Number(lanes) : undefined,
          isFullCoverslip: fullCoverslip,
        });
      } else {
        const expectedReadings = Number(readings);
        const expectedFovs = Number(fovs);
        if (!Number.isInteger(expectedReadings) || expectedReadings < 1) {
          setError('Expected readings must be a positive integer.');
          return;
        }
        if (!Number.isInteger(expectedFovs) || expectedFovs < 1) {
          setError('Expected FOVs must be a positive integer.');
          return;
        }
        await createAssessment.mutateAsync({
          assessmentType,
          pattern:
            assessmentType === 'main'
              ? 'five_face_die'
              : assessmentType === 'bacterial_count'
                ? 'swimming_lanes'
                : 'custom',
          expectedReadings,
          expectedFovs,
        });
      }
      Alert.alert('Assessment created', 'The session is ready for desktop/lab frame capture.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the assessment.');
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>New Assessment</Text>
            <Text style={styles.subtitle}>
              Create the session now; desktop/lab creates the slide frames.
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Assessment type</Text>
              <View style={styles.chipRow}>
                {(Object.keys(ASSESSMENT_TYPE_LABELS) as AssessmentType[]).map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.chip, assessmentType === type && styles.chipActive]}
                    onPress={() => setAssessmentType(type)}
                    disabled={pending}
                  >
                    <Text style={styles.chipText}>{ASSESSMENT_TYPE_LABELS[type]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {assessmentType === 'nematode_scan' ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Scan magnification</Text>
                  <View style={styles.chipRow}>
                    {MAGNIFICATIONS.map((mag) => (
                      <TouchableOpacity
                        key={mag}
                        style={[styles.chip, magnification === mag && styles.chipActive]}
                        onPress={() => setMagnification(mag)}
                      >
                        <Text style={styles.chipText}>{mag}×</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={styles.fieldRow}>
                  <View style={styles.field}>
                    <Text style={styles.label}>Lanes</Text>
                    <TextInput style={styles.input} value={lanes} onChangeText={setLanes} keyboardType="numeric" placeholder="optional" placeholderTextColor={colors.textMuted} />
                  </View>
                  <View style={styles.field}>
                    <Text style={styles.label}>Full coverslip</Text>
                    <TouchableOpacity style={[styles.chip, fullCoverslip && styles.chipActive]} onPress={() => setFullCoverslip(!fullCoverslip)}>
                      <Text style={styles.chipText}>{fullCoverslip ? 'Yes' : 'No'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.fieldRow}>
                <View style={styles.field}>
                  <Text style={styles.label}>Expected readings</Text>
                  <TextInput style={styles.input} value={readings} onChangeText={setReadings} keyboardType="numeric" placeholder="5" placeholderTextColor={colors.textMuted} />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Expected FOVs</Text>
                  <TextInput style={styles.input} value={fovs} onChangeText={setFovs} keyboardType="numeric" placeholder="5" placeholderTextColor={colors.textMuted} />
                </View>
              </View>
            )}

            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={pending}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.submitButton, pending && styles.disabled]} onPress={submit} disabled={pending}>
                <Text style={styles.submitText}>{pending ? 'Creating...' : 'Create Assessment'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '90%', borderWidth: 1, borderColor: colors.border },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textSecondary },
  field: { gap: spacing.xs },
  fieldRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { ...typography.label, color: colors.textSecondary, textTransform: 'none', letterSpacing: 0 },
  input: { ...typography.bodySmall, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primaryLight },
  chipText: { ...typography.caption, color: colors.text, fontWeight: '600' },
  error: { ...typography.bodySmall, color: colors.error },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  cancelButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  cancelText: { ...typography.bodySmall, color: colors.textSecondary, fontWeight: '600' },
  submitButton: { backgroundColor: colors.primary, borderRadius: 8, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  submitText: { ...typography.bodySmall, color: colors.white, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
