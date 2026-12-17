/**
 * Dashboard and user profile hooks.
 */

import { useQuery } from '@tanstack/react-query';
import { userApi, queryKeys } from '@/lib/api';

export function useDashboardData() {
  const profile = useQuery({
    queryKey: queryKeys.user.me(),
    queryFn: userApi.fetchUserProfile,
    staleTime: 1000 * 60 * 5,
  });

  const entitlements = useQuery({
    queryKey: queryKeys.user.entitlements(),
    queryFn: userApi.fetchUserEntitlements,
    staleTime: 1000 * 60 * 5,
  });

  return {
    profile,
    entitlements,
    isLoading: profile.isLoading || entitlements.isLoading,
    isError: profile.isError || entitlements.isError,
    refresh: async () => {
      await Promise.all([profile.refetch(), entitlements.refetch()]);
    },
  };
}
