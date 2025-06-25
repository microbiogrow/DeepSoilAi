import { useQuery } from '@tanstack/react-query';
import { soilService } from '../services/api/soilService';

export const useSoilHistory = () => {
  return useQuery({
    queryKey: ['soilHistory'],
    queryFn: async () => {
      const response = await soilService.getSoilHistory();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch soil history');
      }
      return response.data;
    },
  });
}; 