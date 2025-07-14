import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, CompostPile, CreateCompostPile, CompostReading } from '../../types';

export type AddReadingPayload = {
  type: 'temperature' | 'moisture';
  value: number;
  unit: string;
  notes?: string;
};

export class CompostService {
  /**
   * Fetches the user's list of compost piles from the backend.
   * @returns A promise that resolves to the API response with a list of compost piles.
   */
  static async getCompostPiles(): Promise<ApiResponse<CompostPile[]>> {
    try {
      console.log('Fetching compost pile list...');
      const response = await apiClient.get<CompostPile[]>(API_ENDPOINTS.COMPOST.LIST);
      
      if (response.success) {
        console.log('✅ Compost pile list fetched successfully.');
      } else {
        console.error('❌ Failed to fetch compost piles:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching compost piles:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching your compost piles.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  static async getCompostPileDetails(pileId: string): Promise<ApiResponse<CompostPile>> {
    return apiClient.get(API_ENDPOINTS.COMPOST.DETAIL(pileId));
  }

  /**
   * Creates a new compost pile.
   * @param pileData - The data for the new compost pile.
   * @returns A promise that resolves to the API response with the created compost pile.
   */
  static async createCompostPile(pileData: CreateCompostPile): Promise<ApiResponse<CompostPile>> {
    try {
      console.log('Creating new compost pile...');
      const response = await apiClient.post<CompostPile>(API_ENDPOINTS.COMPOST.CREATE, pileData);
      
      if (response.success) {
        console.log(`✅ Compost pile "${pileData.name}" created successfully.`);
      } else {
        console.error('❌ Failed to create compost pile:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error creating compost pile:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while creating the compost pile.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  static async addReading(pileId: string, data: AddReadingPayload): Promise<ApiResponse<CompostReading>> {
    if (data.type === 'temperature') {
        return apiClient.post(API_ENDPOINTS.COMPOST.TEMPERATURE(pileId), data);
    } else {
        return apiClient.post(API_ENDPOINTS.COMPOST.MOISTURE(pileId), data);
    }
  }
}

// Export a singleton instance for convenience
export const compostService = CompostService; 