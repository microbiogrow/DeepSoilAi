// DeepSoil AI Mobile App - Health Service
// This service handles health checks and backend connectivity testing

import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../constants/api';
import { ApiResponse } from '../../types';

// Health check response interface
export interface HealthStatus {
  status: string;
  message: string;
  timestamp: string;
  services: {
    database: string;
    pricing_system: string;
    llm_providers: string;
  };
}

// Health Service class for backend connectivity testing
export class HealthService {
  /**
   * Check if the backend API is healthy and responsive
   * This is useful for testing connectivity and debugging
   */
  static async checkHealth(): Promise<ApiResponse<HealthStatus>> {
    try {
      console.log('🔍 Testing backend connectivity...');
      const response = await apiClient.get<HealthStatus>(API_ENDPOINTS.HEALTH);
      
      if (response.success) {
        console.log('✅ Backend health check successful:', response.data);
      } else {
        console.error('❌ Backend health check failed:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Health check error:', error);
      return {
        success: false,
        error: {
          message: 'Failed to connect to backend',
          status: 0,
          code: 'NETWORK_ERROR',
          timestamp: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Test API connectivity with detailed logging
   * Useful for debugging connection issues
   */
  static async testConnection(): Promise<boolean> {
    try {
      const result = await this.checkHealth();
      
      if (result.success && result.data) {
        console.log('🎉 Backend Connection Test Results:');
        console.log(`   Status: ${result.data.status}`);
        console.log(`   Message: ${result.data.message}`);
        console.log(`   Database: ${result.data.services.database}`);
        console.log(`   Pricing System: ${result.data.services.pricing_system}`);
        console.log(`   LLM Providers: ${result.data.services.llm_providers}`);
        return true;
      } else {
        console.log('❌ Backend connection test failed');
        if (result.error) {
          console.log(`   Error: ${result.error.message}`);
          console.log(`   Status: ${result.error.status}`);
        }
        return false;
      }
    } catch (error) {
      console.error('❌ Connection test error:', error);
      return false;
    }
  }
}

// Export default instance for convenience
export const healthService = HealthService; 