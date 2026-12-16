/**
 * React Query hooks for sample list, detail, cores, media, custody, and lab actions.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { samplesApi, queryKeys } from '@/lib/api';
import type {
  CreateSamplePayload,
  AddCorePayload,
  UpdateCorePayload,
  SampleMedia,
  CreateDilutionPayload,
} from '@/types/sample';

export function useSampleList() {
  return useQuery({
    queryKey: queryKeys.samples.list(),
    queryFn: samplesApi.fetchSamples,
    staleTime: 1000 * 60 * 2,
  });
}

export function useSampleDetail(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.samples.detail(sampleId ?? ''),
    queryFn: () => samplesApi.fetchSampleDetail(sampleId!),
    enabled: !!sampleId,
    staleTime: 1000 * 60,
  });
}

export function useSampleCustody(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.samples.custody(sampleId ?? ''),
    queryFn: () => samplesApi.fetchCustody(sampleId!),
    enabled: !!sampleId,
    staleTime: 1000 * 60,
  });
}

export function useSampleDilutions(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.samples.dilutions(sampleId ?? ''),
    queryFn: () => samplesApi.listSampleDilutions(sampleId!),
    enabled: !!sampleId,
    staleTime: 1000 * 60,
  });
}

export function useCreateSampleDilution(sampleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDilutionPayload) =>
      samplesApi.createSampleDilution(sampleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.dilutions(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
    },
  });
}

export function useCreateSample() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateSamplePayload) => samplesApi.createSample(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
    },
  });
}

export function useAddCore(sampleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AddCorePayload) => samplesApi.addCore(sampleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.custody(sampleId) });
    },
  });
}

export function useUpdateCore(sampleId: string, coreId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateCorePayload) =>
      samplesApi.updateCoreDetails(sampleId, coreId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.custody(sampleId) });
    },
  });
}

export function useUploadCoreMedia(sampleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { coreId: string; asset: { uri: string; fileName?: string; mimeType?: string } }) =>
      samplesApi.uploadCoreMedia(input.coreId, input.asset),
    onSuccess: (_media: SampleMedia[]) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.custody(sampleId) });
    },
  });
}

export function useSubmitSampleForAnalysis(sampleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => samplesApi.submitSampleForAnalysis(sampleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.custody(sampleId) });
    },
  });
}

export function useAssignSampleLab(sampleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (labId: string) => samplesApi.assignSampleLab(sampleId, labId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.list() });
    },
  });
}

export function useUpdateSample(sampleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { name?: string; description?: string }) =>
      samplesApi.updateSample(sampleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(sampleId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.list() });
    },
  });
}
