/**
 * Permission Manager - Handles all camera and media permissions
 * Provides robust permission handling with fallbacks and user guidance
 */

import { Alert, Platform } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Linking from 'expo-linking';
import { debugLog } from './debug';

export interface PermissionStatus {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
}

export interface AllPermissionsStatus {
  camera: PermissionStatus;
  mediaLibrary: PermissionStatus;
  imagePicker: PermissionStatus;
  allGranted: boolean;
}

/**
 * Request all required permissions for camera functionality
 */
export const requestAllCameraPermissions = async (): Promise<AllPermissionsStatus> => {
  debugLog('PermissionManager', 'Starting comprehensive permission request');
  
  try {
    // Step 1: Request camera permission (this needs to be handled by the hook in component)
    // We'll return a placeholder for now and handle it in the component
    
    // Step 2: Request media library permission
    debugLog('PermissionManager', 'Requesting media library permission');
    const mediaResult = await MediaLibrary.requestPermissionsAsync();
    
    // Step 3: Request image picker permission
    debugLog('PermissionManager', 'Requesting image picker permission');
    const imagePickerResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    const status: AllPermissionsStatus = {
      camera: {
        granted: false, // Will be set by component
        status: 'unknown',
        canAskAgain: true,
      },
      mediaLibrary: {
        granted: mediaResult.status === 'granted',
        status: mediaResult.status,
        canAskAgain: mediaResult.canAskAgain || false,
      },
      imagePicker: {
        granted: imagePickerResult.status === 'granted',
        status: imagePickerResult.status,
        canAskAgain: imagePickerResult.canAskAgain || false,
      },
      allGranted: false, // Will be calculated later
    };
    
    // Calculate if all are granted
    status.allGranted = status.camera.granted && 
                       status.mediaLibrary.granted && 
                       status.imagePicker.granted;
    
    debugLog('PermissionManager', 'Permission request completed', status);
    return status;
    
  } catch (error) {
    debugLog('PermissionManager', 'Error requesting permissions', error);
    throw error;
  }
};

/**
 * Check current permission status without requesting
 */
export const checkAllPermissions = async (): Promise<Partial<AllPermissionsStatus>> => {
  try {
    debugLog('PermissionManager', 'Checking current permissions');
    
    // Check media library permission
    const mediaResult = await MediaLibrary.getPermissionsAsync();
    
    // Check image picker permission  
    const imagePickerResult = await ImagePicker.getMediaLibraryPermissionsAsync();
    
    const status = {
      mediaLibrary: {
        granted: mediaResult.status === 'granted',
        status: mediaResult.status,
        canAskAgain: mediaResult.canAskAgain || false,
      },
      imagePicker: {
        granted: imagePickerResult.status === 'granted',
        status: imagePickerResult.status,
        canAskAgain: imagePickerResult.canAskAgain || false,
      },
    };
    
    debugLog('PermissionManager', 'Current permissions checked', status);
    return status;
    
  } catch (error) {
    debugLog('PermissionManager', 'Error checking permissions', error);
    return {};
  }
};

/**
 * Open device settings for manual permission management
 */
export const openDeviceSettings = async (): Promise<boolean> => {
  try {
    debugLog('PermissionManager', 'Attempting to open device settings');
    
    if (Platform.OS === 'ios') {
      // Try iOS app settings first
      await Linking.openSettings();
      return true;
    } else if (Platform.OS === 'android') {
      // Try Android app settings
      await Linking.openSettings();
      return true;
    } else {
      // Fallback for other platforms
      await Linking.openSettings();
      return true;
    }
    
  } catch (error) {
    debugLog('PermissionManager', 'Failed to open settings automatically', error);
    
    // Show manual instructions
    Alert.alert(
      'Open Settings Manually',
      Platform.OS === 'ios' 
        ? 'Please go to Settings > Privacy & Security > Camera and enable camera access for Expo Go.'
        : 'Please go to Settings > Apps > Expo Go > Permissions and enable Camera and Storage permissions.',
      [{ text: 'OK' }]
    );
    
    return false;
  }
};

/**
 * Get user-friendly permission explanations
 */
export const getPermissionExplanation = (mode: 'soil' | 'plant'): string => {
  const purpose = mode === 'soil' ? 'soil analysis' : 'plant identification';
  
  return `DeepSoil AI needs the following permissions for ${purpose}:

📷 Camera - To capture photos for AI analysis
📁 Photo Library - To save and access images
🖼️ Media Access - To select images from your gallery

These permissions are required to provide accurate ${purpose} results.`;
};

/**
 * Get detailed permission instructions for different platforms
 */
export const getPermissionInstructions = (): string[] => {
  if (Platform.OS === 'ios') {
    return [
      '1. Tap "Open Settings" below',
      '2. Scroll down and find "Expo Go"',
      '3. Tap "Camera" and select "Allow"',
      '4. Go back and tap "Photos" and select "All Photos"',
      '5. Return to the app and try again',
    ];
  } else if (Platform.OS === 'android') {
    return [
      '1. Tap "Open Settings" below',
      '2. Find "Apps" or "Application Manager"',
      '3. Find and tap "Expo Go"',
      '4. Tap "Permissions"',
      '5. Enable "Camera" and "Storage" permissions',
      '6. Return to the app and try again',
    ];
  } else {
    return [
      '1. Tap "Open Settings" below',
      '2. Find privacy or permission settings',
      '3. Enable camera and storage access',
      '4. Return to the app and try again',
    ];
  }
};

/**
 * Show permission denied help dialog
 */
export const showPermissionHelp = (
  mode: 'soil' | 'plant',
  onOpenSettings: () => void,
  onTryAgain: () => void,
  onClose: () => void
) => {
  const explanation = getPermissionExplanation(mode);
  const instructions = getPermissionInstructions();
  
  Alert.alert(
    'Permissions Required',
    `${explanation}\n\nTo enable permissions:\n${instructions.join('\n')}`,
    [
      { text: 'Cancel', onPress: onClose },
      { text: 'Open Settings', onPress: onOpenSettings },
      { text: 'Try Again', onPress: onTryAgain },
    ]
  );
};

/**
 * Validate if permissions are sufficient for camera operations
 */
export const validatePermissions = (status: AllPermissionsStatus): {
  valid: boolean;
  missing: string[];
  canRequest: boolean;
} => {
  const missing: string[] = [];
  let canRequest = false;
  
  if (!status.camera.granted) {
    missing.push('Camera');
    if (status.camera.canAskAgain) canRequest = true;
  }
  
  if (!status.mediaLibrary.granted) {
    missing.push('Photo Library');
    if (status.mediaLibrary.canAskAgain) canRequest = true;
  }
  
  if (!status.imagePicker.granted) {
    missing.push('Media Access');
    if (status.imagePicker.canAskAgain) canRequest = true;
  }
  
  return {
    valid: missing.length === 0,
    missing,
    canRequest,
  };
}; 