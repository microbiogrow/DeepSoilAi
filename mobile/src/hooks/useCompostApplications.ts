import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { compostApplicationsApi, queryKeys } from '@/lib/api';
import type { CreateCompostApplicationPayload } from '@/types';

export function useAllCompostApplications() {
  return useQuery({
    queryKey: queryKeys.compostApplications.all,
    queryFn: compostApplicationsApi.fetchAllCompostApplications,
    staleTime: 1000 * 60,
  });
}

export function useCompostApplications(bedId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.compostApplications.list(bedId ?? ''),
    queryFn: () => compostApplicationsApi.fetchCompostApplications(bedId!),
    enabled: !!bedId,
  });
}

export function useCreateCompostApplication(bedId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCompostApplicationPayload) =>
      compostApplicationsApi.createCompostApplication(bedId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.compostApplications.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.compostApplications.list(bedId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.garden.detail(bedId) });
    },
  });
}
