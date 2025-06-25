import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, Plant } from '../../types';

export class PlantService {
  /**
   * Fetches the user's list of tracked plants from the backend.
   * @returns A promise that resolves to the API response with a list of plants.
   */
  static async getPlants(): Promise<ApiResponse<Plant[]>> {
    try {
      console.log('Fetching plant list...');
      const response = await apiClient.get<Plant[]>(API_ENDPOINTS.PLANTS.LIST);
      
      if (response.success) {
        console.log('✅ Plant list fetched successfully.');
      } else {
        console.error('❌ Failed to fetch plant list:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching plant list:', error);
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
}

// Export a singleton instance for convenience
export const plantService = PlantService; 