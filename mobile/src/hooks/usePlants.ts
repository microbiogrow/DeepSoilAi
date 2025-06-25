import { useQuery } from '@tanstack/react-query';
import { plantService } from '../services/api/plantService';

export const usePlants = () => {
  return useQuery({
    queryKey: ['plants'],
    queryFn: async () => {
      const response = await plantService.getPlants();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch plants');
      }
      return response.data;
    },
  });
}; 