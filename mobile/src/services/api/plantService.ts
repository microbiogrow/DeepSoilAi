import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, Plant } from '../../types';

export class PlantService {
  /**
   * Fetches the user's list of plants from the backend.
   * @returns A promise that resolves to the API response with a list of plants.
   */
  static async getPlants(): Promise<ApiResponse<Plant[]>> {
    try {
      console.log('Fetching plants list...');
      const response = await apiClient.get<Plant[]>(API_ENDPOINTS.PLANTS.LIST);
      
      if (response.success) {
        console.log('✅ Plants list fetched successfully.');
      } else {
        console.error('❌ Failed to fetch plants:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching plants:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching your plants.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Creates a new plant.
   * @param plantData - The data for the new plant.
   * @returns A promise that resolves to the API response with the created plant.
   */
  static async createPlant(plantData: Omit<Plant, 'id' | 'createdAt' | 'updatedAt' | 'userId'>): Promise<ApiResponse<Plant>> {
    try {
      console.log('Creating new plant...');
      const response = await apiClient.post<Plant>(API_ENDPOINTS.PLANTS.CREATE, plantData);
      
      if (response.success) {
        console.log(`✅ Plant "${plantData.name}" created successfully.`);
      } else {
        console.error('❌ Failed to create plant:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error creating plant:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while creating the plant.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export a singleton instance for convenience
export const plantService = PlantService;
