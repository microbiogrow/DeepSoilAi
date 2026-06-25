/**
 * React Query hooks for garden beds, plantings, and samples.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gardenApi, plantingsApi, samplesApi, queryKeys } from '@/lib/api';
import type {
  GardenBed,
  CreateGardenBedPayload,
  UpdateGardenBedPayload,
  PlantingInstance,
  CreatePlantingPayload,
  SoilSample,
  CreateSamplePayload,
} from '@/types';

// ── Garden Beds ──────────────────────────────────────────────────────────────

export function useGardenBedList() {
  return useQuery({
    queryKey: queryKeys.garden.list(),
    queryFn: gardenApi.fetchGardenBeds,
    staleTime: 1000 * 60 * 2,
  });
}

export function useGardenBedDetail(bedId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.garden.detail(bedId!),
    queryFn: () => gardenApi.fetchGardenBed(bedId!),
    enabled: !!bedId,
    staleTime: 1000 * 60,
  });
}

export function useCreateGardenBed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateGardenBedPayload) => gardenApi.createGardenBed(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.all });
    },
  });
}

export function useUpdateGardenBed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & UpdateGardenBedPayload) =>
      gardenApi.updateGardenBed(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.list() });
    },
  });
}

export function useDeleteGardenBed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gardenApi.deleteGardenBed(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.all });
    },
  });
}

// ── Plants in Bed ────────────────────────────────────────────────────────────

export function usePlantsInBed(bedId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.garden.all, 'plants', bedId] as const,
    queryFn: () => gardenApi.fetchPlantsInBed(bedId!),
    enabled: !!bedId,
  });
}

// ── Plantings ────────────────────────────────────────────────────────────────

export function usePlantingList(bedId?: string) {
  return useQuery({
    queryKey: queryKeys.plantings.list(bedId),
    queryFn: plantingsApi.fetchPlantings,
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreatePlanting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePlantingPayload) => plantingsApi.createPlanting(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plantings.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.all });
    },
  });
}

// ── Samples ──────────────────────────────────────────────────────────────────

export function useSampleList() {
  return useQuery({
    queryKey: queryKeys.samples.list(),
    queryFn: samplesApi.fetchSamples,
    staleTime: 1000 * 60 * 2,
  });
}

export function useSampleDetail(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.samples.detail(sampleId!),
    queryFn: () => samplesApi.fetchSample(sampleId!),
    enabled: !!sampleId,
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
