/**
 * Facilities hooks.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { facilitiesApi, queryKeys } from '@/lib/api';
import type { CreateFacilityPayload, UpdateFacilityPayload } from '@/types';

export function useFacilityList() {
  return useQuery({
    queryKey: queryKeys.facilities.list(),
    queryFn: facilitiesApi.fetchFacilities,
    staleTime: 1000 * 60 * 2,
  });
}

export function useFacilityDetail(facilityId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.facilities.detail(facilityId ?? ''),
    queryFn: () => facilitiesApi.fetchFacility(facilityId!),
    enabled: !!facilityId,
  });
}

export function useCreateFacility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateFacilityPayload) => facilitiesApi.createFacility(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.facilities.all }),
  });
}

export function useUpdateFacility(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateFacilityPayload) => facilitiesApi.updateFacility(facilityId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.facilities.detail(facilityId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.facilities.list() });
    },
  });
}

export function useDeleteFacility(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => facilitiesApi.deleteFacility(facilityId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.facilities.all }),
  });
}
