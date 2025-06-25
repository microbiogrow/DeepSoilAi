import { apiClient } from '../../api/client';
import { Plant } from '../../types';

const plantService = {
  getPlants: async (): Promise<Plant[]> => {
    return apiClient.get<Plant[]>('/api/plant-species');
  },

  addPlant: async (plant: Omit<Plant, 'id'>): Promise<Plant> => {
    return apiClient.post<Plant>('/api/plant-species', plant);
  },
};

export default plantService;
