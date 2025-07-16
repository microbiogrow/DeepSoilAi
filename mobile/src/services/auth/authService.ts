import { supabase } from '../../api/client'; // Import the configured Supabase client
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
    // Authenticate directly with Supabase using the user's credentials
    const { data, error } = await supabase.auth.signInWithPassword({
      email: credentials.email,
      password: credentials.password,
    });

    if (error) {
      // If Supabase returns an error, throw it to be handled by the caller
      throw new Error(error.message);
    }
    
    if (!data.session) {
      // This case should not happen if there's no error, but it's good practice
      // to handle it.
      throw new Error('Login failed: No session returned.');
    }

    // Return the session in the shape the rest of the app expects.
    return {
      token: data.session.access_token,
      user: data.user,
      expires_at: data.session.expires_at,
    };
  },

  getProfile: async (): Promise<User> => {
    const response = await supabase.auth.getUser();
    if (!response.data.user) {
      throw new Error('Failed to fetch profile: No user data found.');
    }
    return response.data.user;
  }
};

export default authService; 