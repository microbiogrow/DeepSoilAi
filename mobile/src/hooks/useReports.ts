import { useQuery } from '@tanstack/react-query';
import { reportsApi, queryKeys } from '@/lib/api';

export function useSampleReport(sampleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.reports.sample(sampleId ?? ''),
    queryFn: () => reportsApi.fetchSampleReport(sampleId!),
    enabled: !!sampleId,
    staleTime: 1000 * 60,
  });
}
