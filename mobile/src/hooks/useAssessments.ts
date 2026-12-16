import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { assessmentsApi, queryKeys } from '@/lib/api';
import type { CreateAssessmentPayload, CreateNematodeScanPayload } from '@/types';

export function useAssessments(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assessments.list(sampleId ?? ''),
    queryFn: () => assessmentsApi.fetchAssessments(sampleId!),
    enabled: !!sampleId,
  });
}

export function useCreateAssessment(sampleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAssessmentPayload) =>
      assessmentsApi.createAssessment(sampleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assessments.list(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
    },
  });
}

export function useCreateNematodeScan(sampleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNematodeScanPayload) =>
      assessmentsApi.createNematodeScan(sampleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assessments.list(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
    },
  });
}

export function useAssessmentDetail(assessmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assessments.detail(assessmentId ?? ''),
    queryFn: () => assessmentsApi.fetchAssessment(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useAssessmentStatistics(assessmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assessments.stats(assessmentId ?? ''),
    queryFn: () => assessmentsApi.fetchAssessmentStatistics(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useAssessmentGrid(assessmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assessments.grid(assessmentId ?? ''),
    queryFn: () => assessmentsApi.fetchAssessmentGrid(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useNematodeTotals(assessmentId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.assessments.nematodeTotals(assessmentId ?? ''),
    queryFn: () => assessmentsApi.fetchNematodeTotals(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useCompleteAssessment(sampleId: string, assessmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => assessmentsApi.completeAssessment(assessmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.assessments.list(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.assessments.detail(assessmentId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
    },
  });
}
