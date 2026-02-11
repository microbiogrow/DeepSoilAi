// DeepSoil AI Mobile App - API Client Configuration
// This file implements the API layer with React Query integration
// Based on the Mobile Technical Specifications document

import { QueryClient } from '@tanstack/react-query';
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { API_CONFIG, SUPABASE_CONFIG, DEFAULT_HEADERS, HTTP_STATUS } from '../constants/api';
import { ApiResponse } from '../types';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import {
  EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY
} from '@env';

// =============================================================================
// REACT QUERY CONFIGURATION
// =============================================================================

// Create and configure React Query client with optimized settings
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cache data for 5 minutes by default
      staleTime: 5 * 60 * 1000,
      // Keep unused data in cache for 10 minutes
      gcTime: 10 * 60 * 1000,
      // Retry failed requests 3 times with exponential backoff
      retry: (failureCount, error: any) => {
        // Don't retry for 4xx errors (client errors)
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        return failureCount < 3;
      },
      // Retry delay with exponential backoff
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // Enable background refetch when app comes back to foreground
      refetchOnWindowFocus: true,
      // Refetch on network reconnect
      refetchOnReconnect: true,
    },
    mutations: {
      // Retry mutations once on network error
      retry: 1,
    },
  },
});

// =============================================================================
// SUPABASE CLIENT CONFIGURATION
// =============================================================================

// Get Supabase credentials from dotenv configuration
// This replaces the previous process.env approach which doesn't work in React Native
const supabaseUrl = EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Log the retrieved Supabase credentials for debugging.
console.log(`[API Client] Initializing...`);
console.log(`[API Client]   URL: "${supabaseUrl}"`);
console.log(`[API Client]   Anon Key: "${supabaseAnonKey ? 'found' : 'NOT found'}"`);

// Validate that required environment variables are present
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    `Missing required environment variables: 
    EXPO_PUBLIC_SUPABASE_URL: ${supabaseUrl ? 'found' : 'MISSING'}
    EXPO_PUBLIC_SUPABASE_ANON_KEY: ${supabaseAnonKey ? 'found' : 'MISSING'}
    
    Please ensure these are set in your .env file.`
  );
}

// Initialize Supabase client for authentication and real-time features
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// =============================================================================
// HTTP CLIENT CONFIGURATION
// =============================================================================

const AUTH_TOKEN_KEY = 'authToken'; // Key for storing the token

class ApiClient {
  private baseURL: string;
  private timeout: number;
  private defaultHeaders: Record<string, string>;

  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
    this.timeout = API_CONFIG.TIMEOUT;
    this.defaultHeaders = { ...DEFAULT_HEADERS };
  }

  // Set authorization token in default headers
  setAuthToken(token: string) {
    this.defaultHeaders.Authorization = `Bearer ${token}`;
  }

  // Remove authorization token from headers
  clearAuthToken() {
    delete this.defaultHeaders.Authorization;
  }

  // Get current auth token from Supabase session
  private async getAuthToken(): Promise<string | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return session?.access_token || null;
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  }

  // Create request configuration with authentication
  private async createRequestConfig(options: RequestInit = {}): Promise<RequestInit> {
    const token = await this.getAuthToken();
    
    const headers = {
      ...this.defaultHeaders,
      ...options.headers,
    };

    // Add auth token if available
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return {
      ...options,
      headers,
    };
  }

  // Generic request method with error handling and retry logic
  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    console.log(`[API Client] Attempting to fetch: ${url}`);
    let lastError: Error = new Error('Request failed after all retries');

    // Retry logic with exponential backoff
    for (let attempt = 0; attempt <= API_CONFIG.RETRY_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        const err = new Error(`Request timed out after ${this.timeout}ms`);
        err.name = 'TimeoutError';
        controller.abort(err);
      }, this.timeout);

      try {
        const config = await this.createRequestConfig({
          ...options,
          signal: controller.signal,
        });
        const response = await fetch(url, config);

        if (!response.ok) {
          const errorData = await this.parseErrorResponse(response);
          throw new ApiError(response.status, errorData);
        }

        const data = await this.parseSuccessResponse<T>(response);
        return {
          success: true,
          data,
          timestamp: new Date().toISOString(),
        };
      } catch (error) {
        lastError = error as Error;
        console.error(`API request attempt ${attempt + 1} failed:`, error);

        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          break; // Don't retry client-side errors (4xx)
        }

        if (attempt < API_CONFIG.RETRY_ATTEMPTS) {
          const delay = API_CONFIG.RETRY_DELAY * Math.pow(2, attempt);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      } finally {
        clearTimeout(timeoutId);
      }
    }

    return {
      success: false,
      error: this.formatError(lastError),
      timestamp: new Date().toISOString(),
    };
  }

  // Parse successful API response
  private async parseSuccessResponse<T>(response: Response): Promise<T> {
    const contentType = response.headers.get('content-type');
    
    if (contentType?.includes('application/json')) {
      return await response.json();
    }
    
    if (response.status === HTTP_STATUS.NO_CONTENT) {
      return null as T;
    }
    
    return await response.text() as T;
  }

  // Parse error response from API
  private async parseErrorResponse(response: Response): Promise<any> {
    try {
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        return await response.json();
      }
      return { message: await response.text() };
    } catch {
      return { message: response.statusText || 'Unknown error' };
    }
  }

  // Format error for consistent error handling
  private formatError(error: Error): ApiError {
    if (error instanceof ApiError) {
      return {
        code: error.code,
        message: error.message,
        details: error.details,
      };
    }

    return {
      code: 'NETWORK_ERROR',
      message: error.message || 'Network request failed',
    };
  }

  // HTTP method implementations
  async get<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T = any>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T = any>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async patch<T = any>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  // File upload method with progress tracking
  async uploadFile<T = any>(
    endpoint: string,
    file: File | Blob,
    additionalData: Record<string, any> = {},
    onProgress?: (progress: number) => void
  ): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    Object.entries(additionalData).forEach(([key, value]) => {
      formData.append(key, value);
    });

    try {
      // Use the existing createRequestConfig to ensure authentication is included
      const config = await this.createRequestConfig({
        method: 'POST',
        body: formData,
      });

      // Remove Content-Type header for FormData, let the browser set it with boundary
      if (config.headers && (config.headers as any)['Content-Type']) {
        delete (config.headers as any)['Content-Type'];
      }

      const response = await fetch(`${this.baseURL}${endpoint}`, config);

      if (!response.ok) {
        const errorData = await this.parseErrorResponse(response);
        throw new ApiError(response.status, errorData);
      }
      
      const data = await this.parseSuccessResponse<T>(response);
      return {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error('File upload error:', error);
      return {
        success: false,
        error: this.formatError(error as Error),
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Custom error class for API errors
export class ApiError extends Error {
  public status: number;
  public code: string;
  public details?: any;

  constructor(status: number, errorData: any) {
    super(errorData.message || 'API Error');
    this.name = 'ApiError';
    this.status = status;
    this.code = errorData.code || `HTTP_${status}`;
    this.details = errorData.details;
  }
}

// Export singleton instance of API client
export const apiClient = new ApiClient();

// =============================================================================
// QUERY KEY FACTORIES
// =============================================================================

// Centralized query key management for React Query
export const queryKeys = {
  // User and authentication keys
  auth: {
    user: ['auth', 'user'] as const,
    profile: ['auth', 'profile'] as const,
  },
  
  // Compost pile keys
  compost: {
    all: ['compost'] as const,
    list: (filters?: any) => ['compost', 'list', filters] as const,
    detail: (id: string) => ['compost', 'detail', id] as const,
    readings: (id: string) => ['compost', 'readings', id] as const,
    images: (id: string) => ['compost', 'images', id] as const,
  },
  
  // Soil analysis keys
  soil: {
    all: ['soil'] as const,
    list: (filters?: any) => ['soil', 'list', filters] as const,
    detail: (id: string) => ['soil', 'detail', id] as const,
    analysis: (id: string) => ['soil', 'analysis', id] as const,
    microscope: (id: string) => ['soil', 'microscope', id] as const,
  },
  
  // Plant and garden keys
  plants: {
    all: ['plants'] as const,
    list: (filters?: any) => ['plants', 'list', filters] as const,
    detail: (id: string) => ['plants', 'detail', id] as const,
    growth: (id: string) => ['plants', 'growth', id] as const,
    care: (id: string) => ['plants', 'care', id] as const,
  },
  
  gardens: {
    all: ['gardens'] as const,
    list: (filters?: any) => ['gardens', 'list', filters] as const,
    detail: (id: string) => ['gardens', 'detail', id] as const,
  },
  
  // Sample and Core keys
  samples: {
    all: ['samples'] as const,
    list: (filters?: any) => ['samples', 'list', filters] as const,
    detail: (id: string) => ['samples', 'detail', id] as const,
  },
  
  // AI conversation keys
  conversations: {
    all: ['conversations'] as const,
    list: (filters?: any) => ['conversations', 'list', filters] as const,
    detail: (id: string) => ['conversations', 'detail', id] as const,
    messages: (id: string) => ['conversations', 'messages', id] as const,
  },
  
  // Calendar events / Activity keys
  calendarEvents: {
    all: ['calendarEvents'] as const,
    list: (filters?: any) => ['calendarEvents', 'list', filters] as const,
    byDateRange: (startDate: string, endDate: string) => ['calendarEvents', 'dateRange', startDate, endDate] as const,
    byEntity: (entityType: string, entityId: string) => ['calendarEvents', 'entity', entityType, entityId] as const,
  },
} as const;

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

// Invalidate related queries after mutations
export const invalidateQueries = {
  compost: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.compost.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.compost.detail(id) });
    }
  },
  
  soil: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.soil.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.soil.detail(id) });
    }
  },
  
  plants: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.plants.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.plants.detail(id) });
    }
  },
  
  gardens: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.gardens.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.gardens.detail(id) });
    }
  },
  
  samples: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.samples.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.samples.detail(id) });
    }
  },
  
  conversations: (id?: string) => {
    queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all });
    if (id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations.detail(id) });
    }
  },
  
  calendarEvents: () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.calendarEvents.all });
  },
};

// Network status helper
export const networkUtils = {
  // Check if device is online
  isOnline: () => {
    return navigator.onLine;
  },
  
  // Get network status
  getNetworkStatus: () => ({
    isOnline: navigator.onLine,
    downlink: (navigator as any).connection?.downlink,
    effectiveType: (navigator as any).connection?.effectiveType,
  }),
}; 