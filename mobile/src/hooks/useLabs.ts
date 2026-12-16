import { useQuery } from '@tanstack/react-query';
import { labsApi, queryKeys } from '@/lib/api';

export function useMyLabs() {
  return useQuery({
    queryKey: queryKeys.labs.list(),
    queryFn: labsApi.fetchMyLabs,
    staleTime: 1000 * 60 * 5,
  });
}
