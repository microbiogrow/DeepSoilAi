import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PlantService } from '../services/api/plantService';
import { CalendarEventService } from '../services/api/calendarEventService';
import { Plant } from '../types';
import { invalidateQueries } from '../api/client';

export const usePlants = () => {
  return useQuery({
    queryKey: ['plants'],
    queryFn: async () => {
      const response = await PlantService.getPlants();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch plants');
      }
      return response.data;
    },
  });
};

export const useCreatePlant = () => {
  return useMutation({
    mutationFn: async (plantData: Omit<Plant, 'id' | 'createdAt' | 'updatedAt' | 'userId'>) => {
      const response = await PlantService.createPlant(plantData);
      
      // Auto-log activity event for plant creation
      if (response.success && response.data) {
        CalendarEventService.logGardenActivity(
          response.data.id,
          plantData.name,
          'PLANT',
          'PLANT_ADDED',
          { 
            scientific_name: plantData.scientificName,
            variety: plantData.variety,
            status: plantData.status
          }
        ).catch(err => console.warn('Failed to log plant creation activity:', err));
      }
      
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to create plant');
      }
      return response.data;
    },
    onSuccess: () => {
      invalidateQueries.plants();
    },
  });
}; 