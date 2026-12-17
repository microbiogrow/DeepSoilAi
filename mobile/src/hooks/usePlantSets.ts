import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { plantSetsApi, queryKeys } from '@/lib/api';
import type { CreatePlantSetPayload } from '@/types/plantSet';

export function useAllPlantSets() {
  return useQuery({
    queryKey: queryKeys.plantSets.all,
    queryFn: plantSetsApi.fetchPlantSets,
    staleTime: 1000 * 60,
  });
}

export function usePlantSetsForBed(bedId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.plantSets.list(bedId ?? ''),
    queryFn: () => plantSetsApi.fetchPlantSetsForBed(bedId!),
    enabled: !!bedId,
  });
}

export function useCreatePlantSet(bedId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePlantSetPayload) => plantSetsApi.createPlantSet(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.list(bedId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.detail(bedId) });
    },
  });
}

export function useAssignPlantSetToSystem(bedId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ plantSetId, systemId }: { plantSetId: string; systemId: string | null }) =>
      plantSetsApi.assignPlantSetToSystem(plantSetId, systemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.systems.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.list(bedId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.systems.list(bedId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.detail(bedId) });
    },
  });
}

export function useDeletePlantSet(bedId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plantSetId: string) => plantSetsApi.deletePlantSet(plantSetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.plantSets.list(bedId) });
    },
  });
}
