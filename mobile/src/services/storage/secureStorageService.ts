import * as SecureStore from 'expo-secure-store';

const CREDENTIALS_KEY = 'user_credentials';

class SecureStorageService {
  /**
   * Stores user credentials securely.
   * @param credentials - The user credentials to store.
   */
  async saveCredentials(credentials: { email: string; token: string }) {
    await SecureStore.setItemAsync(CREDENTIALS_KEY, JSON.stringify(credentials), {
      requireAuthentication: false,
    });
  }

  /**
   * Retrieves stored user credentials.
   * @returns The user credentials, or null if not found.
   */
  async getCredentials(): Promise<{ email: string; token: string } | null> {
    const credentialsStr = await SecureStore.getItemAsync(CREDENTIALS_KEY);
    return credentialsStr ? JSON.parse(credentialsStr) : null;
  }

  /**
   * Clears stored user credentials.
   */
  async clearCredentials() {
    await SecureStore.deleteItemAsync(CREDENTIALS_KEY);
  }
}

export const secureStorageService = new SecureStorageService(); 