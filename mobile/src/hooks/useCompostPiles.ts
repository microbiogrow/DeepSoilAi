import { useQuery } from '@tanstack/react-query';
import { compostService } from '../services/api/compostService';

export const useCompostPiles = () => {
  return useQuery({
    queryKey: ['compostPiles'],
    queryFn: async () => {
      const response = await compostService.getCompostPiles();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch compost piles');
      }
      return response.data;
    },
  });
}; 