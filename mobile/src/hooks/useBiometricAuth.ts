import { useState, useEffect } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';

export const useBiometricAuth = () => {
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [isBiometricEnrolled, setIsBiometricEnrolled] = useState(false);

  useEffect(() => {
    (async () => {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      setIsBiometricSupported(compatible);
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setIsBiometricEnrolled(enrolled);
    })();
  }, []);

  const authenticate = async (reason: string = 'Authenticate to access your account') => {
    if (!isBiometricSupported || !isBiometricEnrolled) {
      return { success: false, error: 'Biometrics not supported or not enrolled.' };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use Passcode',
    });

    return result;
  };

  return { isBiometricSupported, isBiometricEnrolled, authenticate };
}; 