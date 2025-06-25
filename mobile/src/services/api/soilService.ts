import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse, SoilAnalysis } from '../../types';

// Extend the basic SoilAnalysis type if the history endpoint returns more data
export interface SoilAnalysisHistory extends SoilAnalysis {
  // Add any additional properties returned by the history endpoint
  id: string; 
  date: string;
}

export class SoilService {
  /**
   * Fetches the user's soil analysis history from the backend.
   * @returns A promise that resolves to the API response with a list of soil analyses.
   */
  static async getSoilHistory(): Promise<ApiResponse<SoilAnalysisHistory[]>> {
    try {
      console.log('Fetching soil analysis history...');
      const response = await apiClient.get<SoilAnalysisHistory[]>(API_ENDPOINTS.SOIL.HISTORY);
      
      if (response.success) {
        console.log('✅ Soil history fetched successfully.');
      } else {
        console.error('❌ Failed to fetch soil history:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching soil history:', error);
      // Ensure a consistent error response format
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching soil history.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export a singleton instance for convenience
export const soilService = SoilService; 