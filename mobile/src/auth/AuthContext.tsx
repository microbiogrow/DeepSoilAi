import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { authService, LoginCredentials } from '../services/auth/authService';

// Define the shape of our authentication context
interface AuthContextType {
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
}

// Create the context with a default undefined value
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Define the props for our provider component
interface AuthProviderProps {
  children: ReactNode;
}

const AUTH_TOKEN_KEY = 'authToken';

/**
 * The AuthProvider component is responsible for managing the authentication state
 * of the application. It handles storing, retrieving, and clearing the auth token
 * from secure storage and provides this state to the rest of the app via the AuthContext.
 */
export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // On app start, load the token from secure storage
    const loadToken = async () => {
      try {
        const storedToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
        if (storedToken) {
          setToken(storedToken);
        }
      } catch (error) {
        console.error("Failed to load auth token from storage", error);
        // Handle error, maybe clear the token
      } finally {
        setIsLoading(false);
      }
    };

    loadToken();
  }, []);

  const login = async (credentials: LoginCredentials) => {
    try {
      const { token: newToken } = await authService.login(credentials);
      // When a user logs in, set the token in state and save it to secure storage
      setToken(newToken);
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, newToken);
    } catch (error) {
      console.error('Login failed:', error);
      // Optionally, re-throw the error to be handled by the UI
      throw error;
    }
  };

  const logout = async () => {
    // When a user logs out, clear the token from state and storage
    setToken(null);
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  };

  const contextValue: AuthContextType = {
    token,
    isAuthenticated: !!token,
    isLoading,
    login,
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