import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { secureStorageService } from '../services/storage/secureStorageService';
import authService from '../services/auth/authService';
import { LoginCredentials, User } from '../types';
import { apiClient } from '../api/client';

// Define the shape of our authentication context
interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  loginWithToken: () => Promise<void>;
  logout: () => Promise<void>;
}

// Create the context with a default undefined value
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Define the props for our provider component
interface AuthProviderProps {
  children: ReactNode;
}

/**
 * The AuthProvider component is responsible for managing the authentication state
 * of the application. It handles storing, retrieving, and clearing the auth token
 * from secure storage and provides this state to the rest of the app via the AuthContext.
 */
export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // On app start, load the session from secure storage
    const loadSession = async () => {
      console.log('AuthContext: Checking authentication state...');
      try {
        const credentials = await secureStorageService.getCredentials();
        console.log('AuthContext: Session retrieved:', credentials?.token ? `Authenticated with token for user` : 'No session found.');
        if (credentials?.token) {
          apiClient.setAuthToken(credentials.token);
          const userProfile = await authService.getProfile();
          setUser(userProfile);
        }
      } catch (error) {
        console.error("Failed to load session from storage", error);
        // Handle error, maybe clear the token
      } finally {
        console.log('AuthContext: Finished authentication check.');
        setIsLoading(false);
      }
    };

    loadSession();
  }, []);

  const loginWithToken = async () => {
    console.log('AuthContext: Attempting to login with token...');
    try {
      setIsLoading(true);
      const credentials = await secureStorageService.getCredentials();
      if (credentials?.token) {
        apiClient.setAuthToken(credentials.token);
        const userProfile = await authService.getProfile();
        setUser(userProfile);
        console.log('AuthContext: Successfully logged in with token.');
      } else {
        console.log('AuthContext: No token found for loginWithToken.');
      }
    } catch (error) {
      console.error("Failed to login with token", error);
      // Clear credentials if token is invalid
      await secureStorageService.clearCredentials();
      console.log('AuthContext: Failed to login with token.');
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (credentials: LoginCredentials) => {
    console.log('AuthContext: Attempting to login with credentials...');
    try {
      const { token: newToken, user: loggedInUser } = await authService.login(credentials);
      // When a user logs in, set the token in the api client and save credentials
      apiClient.setAuthToken(newToken);
      // We only store the email and token, not the password.
      await secureStorageService.saveCredentials({ email: credentials.email, token: newToken });
      setUser(loggedInUser);
      console.log('AuthContext: Successfully logged in with credentials.');
    } catch (error) {
      console.error('Login failed:', error);
      // Optionally, re-throw the error to be handled by the UI
      throw error;
    }
  };

  const logout = async () => {
    console.log('AuthContext: Attempting to logout...');
    // When a user logs out, clear the user from state and credentials from storage
    setUser(null);
    apiClient.clearAuthToken();
    await secureStorageService.clearCredentials();
    console.log('AuthContext: Successfully logged out.');
  };

  const contextValue: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    loginWithToken,
    logout,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Custom hook to easily access the authentication context.
 * This ensures the hook is used within a component wrapped by AuthProvider.
 * @returns The authentication context.
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}; 