import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, CompostPile } from '../../types';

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
}

// Export a singleton instance for convenience
export const compostService = CompostService; 