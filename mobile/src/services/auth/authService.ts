import { apiClient } from '../../api/client';
import { Credentials, AuthResponse, User } from '../../types';

/**
 * The authService object provides methods for handling user authentication,
 * such as logging in. It encapsulates the logic for making API requests
 * to the backend's authentication endpoints.
 */
const authService = {
  /**
   * Attempts to log in a user with the provided credentials.
   * @param credentials - An object containing the user's email and password.
   * @returns A promise that resolves with the authentication response from the backend,
   * which should include an authentication token upon success.
   */
  login: async (credentials: Credentials): Promise<AuthResponse> => {
    // We assume the backend has a '/api/auth/login' endpoint for handling user login.
    // This endpoint is expected to return a token if the credentials are valid.
    const response = await apiClient.post<AuthResponse>('/api/auth/login', credentials);
    if (!response.success || !response.data) {
      throw new Error(response.error?.message || 'Login failed');
    }
    return response.data;
  },

  getProfile: async (): Promise<User> => {
    const response = await apiClient.get<User>('/api/auth/profile');
    if (!response.success || !response.data) {
      throw new Error(response.error?.message || 'Failed to fetch profile');
    }
    return response.data;
  }
};

export default authService; 