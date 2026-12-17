import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { systemsApi, queryKeys } from '@/lib/api';
import type { CreateSystemPayload } from '@/types/system';

export function useAllSystems() {
  return useQuery({
    queryKey: queryKeys.systems.all,
    queryFn: systemsApi.fetchSystems,
    staleTime: 1000 * 60,
  });
}

export function useSystemsForBed(bedId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.systems.list(bedId ?? ''),
    queryFn: () => systemsApi.fetchSystemsForBed(bedId!),
    enabled: !!bedId,
  });
}

export function useCreateSystem(bedId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSystemPayload) => systemsApi.createSystem(bedId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.systems.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.systems.list(bedId) });
    },
  });
}
