/**
 * Debug utilities for mobile development
 * Helps diagnose camera, permission, and API issues
 */

import { Alert, Platform, Dimensions } from 'react-native';
import * as Device from 'expo-device';
import { useCameraPermissions } from 'expo-camera';
import * as MediaLibrary from 'expo-media-library';
import * as ImagePicker from 'expo-image-picker';

// Debug configuration
export const DEBUG_CONFIG = {
  SHOW_ALERTS: __DEV__, // Only show debug alerts in development
  LOG_TO_CONSOLE: true,
  SHOW_PERMISSION_DETAILS: true,
};

/**
 * Log debug messages with consistent formatting
 */
export const debugLog = (component: string, message: string, data?: any) => {
  if (DEBUG_CONFIG.LOG_TO_CONSOLE) {
    const timestamp = new Date().toISOString().substr(11, 8);
    console.log(`[${timestamp}] 🐛 ${component}: ${message}`);
    if (data) {
      console.log('Debug data:', data);
    }
  }
};

/**
 * Show debug alert (only in development)
 */
export const debugAlert = (title: string, message: string) => {
  if (DEBUG_CONFIG.SHOW_ALERTS) {
    Alert.alert(`🐛 DEBUG: ${title}`, message);
  }
};

/**
 * Get comprehensive device information for debugging
 * Now includes responsive design breakpoint information
 */
export const getDeviceInfo = async () => {
  try {
    // Get screen dimensions for responsive debugging
    const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
    const isSmallScreen = screenWidth < 375;
    const isMediumScreen = screenWidth >= 375 && screenWidth < 414;
    const isLargeScreen = screenWidth >= 414;
    
    const deviceInfo = {
      platform: Platform.OS,
      version: Platform.Version,
      deviceName: Device.deviceName,
      deviceType: Device.deviceType,
      isDevice: Device.isDevice,
      manufacturer: Device.manufacturer,
      modelName: Device.modelName,
      osName: Device.osName,
      osVersion: Device.osVersion,
      // Responsive design information
      screen: {
        width: screenWidth,
        height: screenHeight,
        breakpoint: isSmallScreen ? 'small' : isMediumScreen ? 'medium' : 'large',
        isSmallScreen,
        isMediumScreen,
        isLargeScreen,
      },
    };
    
    debugLog('DeviceInfo', 'Device information collected', deviceInfo);
    return deviceInfo;
  } catch (error) {
    debugLog('DeviceInfo', 'Error getting device info', error);
    return null;
  }
};

/**
 * Check all camera-related permissions and log detailed status
 * Note: This is a simplified version due to API changes
 */
export const checkCameraPermissions = async () => {
  try {
    debugLog('Permissions', 'Starting comprehensive permission check...');
    
    // Check media library permission
    const mediaPermission = await MediaLibrary.getPermissionsAsync();
    debugLog('Permissions', 'Media library permission status', mediaPermission);
    
    // Check image picker permission
    const imagePickerPermission = await ImagePicker.getMediaLibraryPermissionsAsync();
    debugLog('Permissions', 'Image picker permission status', imagePickerPermission);
    
    const permissionSummary = {
      mediaLibrary: {
        status: mediaPermission.status,
        granted: mediaPermission.granted,
        canAskAgain: mediaPermission.canAskAgain,
      },
      imagePicker: {
        status: imagePickerPermission.status,
        granted: imagePickerPermission.granted,
        canAskAgain: imagePickerPermission.canAskAgain,
      },
    };
    
    debugLog('Permissions', 'Permission summary', permissionSummary);
    
    if (DEBUG_CONFIG.SHOW_PERMISSION_DETAILS) {
      const allGranted = mediaPermission.granted && imagePickerPermission.granted;
      debugAlert(
        'Permission Status',
        `Media: ${mediaPermission.status}\nImagePicker: ${imagePickerPermission.status}\n\nMedia Permissions OK: ${allGranted ? '✅' : '❌'}`
      );
    }
    
    return permissionSummary;
  } catch (error) {
    debugLog('Permissions', 'Error checking permissions', error);
    debugAlert('Permission Error', `Failed to check permissions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return null;
  }
};

/**
 * Test camera availability and functionality
 * Note: Simplified version - full camera testing requires component context
 */
export const testCameraAvailability = async () => {
  try {
    debugLog('Camera', 'Testing basic camera setup...');
    
    // For now, we'll just test if the device has camera capabilities
    // Full camera testing requires the camera component to be mounted
    const deviceInfo = await getDeviceInfo();
    const hasCamera = deviceInfo?.isDevice && deviceInfo?.platform !== 'web';
    
    debugLog('Camera', `Device has camera capabilities: ${hasCamera}`);
    
    if (!hasCamera) {
      debugAlert('Camera Test', 'This device may not have camera capabilities');
      return false;
    }
    
    return true;
  } catch (error) {
    debugLog('Camera', 'Error testing camera availability', error);
    debugAlert('Camera Error', `Camera test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
};

/**
 * Generate comprehensive debug report
 */
export const generateDebugReport = async () => {
  debugLog('DebugReport', 'Generating comprehensive debug report...');
  
  const deviceInfo = await getDeviceInfo();
  const permissions = await checkCameraPermissions();
  const cameraAvailable = await testCameraAvailability();
  
  const report = {
    timestamp: new Date().toISOString(),
    device: deviceInfo,
    permissions: permissions,
    cameraAvailable: cameraAvailable,
    environment: {
      isDevelopment: __DEV__,
      platform: Platform.OS,
      version: Platform.Version,
    },
  };
  
  debugLog('DebugReport', 'Debug report generated', report);
  
  // Show summary alert with responsive info
  if (DEBUG_CONFIG.SHOW_ALERTS) {
    const summary = `
Device: ${deviceInfo?.modelName || 'Unknown'}
Platform: ${Platform.OS} ${Platform.Version}
Screen: ${deviceInfo?.screen?.width}x${deviceInfo?.screen?.height}
Breakpoint: ${deviceInfo?.screen?.breakpoint || 'unknown'}
Camera Available: ${cameraAvailable ? '✅' : '❌'}
Permissions OK: ${permissions ? '✅' : '❌'}
    `.trim();
    
    debugAlert('Debug Report', summary);
  }
  
  return report;
};

/**
 * Handle camera errors with detailed logging
 */
export const handleCameraError = (component: string, error: any, operation: string) => {
  const errorInfo = {
    component,
    operation,
    message: error.message || 'Unknown error',
    stack: error.stack,
    timestamp: new Date().toISOString(),
  };
  
  debugLog('CameraError', `Error in ${operation}`, errorInfo);
  
  // Show user-friendly error message
  const userMessage = getCameraErrorMessage(error);
  debugAlert('Camera Error', `${operation} failed: ${userMessage}`);
  
  return errorInfo;
};

/**
 * Get user-friendly error messages for common camera issues
 */
export const getCameraErrorMessage = (error: any): string => {
  const message = error.message?.toLowerCase() || '';
  
  if (message.includes('permission')) {
    return 'Camera permission is required. Please enable it in Settings.';
  }
  
  if (message.includes('unavailable') || message.includes('not available')) {
    return 'Camera is not available on this device.';
  }
  
  if (message.includes('busy') || message.includes('in use')) {
    return 'Camera is being used by another app. Please close other camera apps.';
  }
  
  if (message.includes('default')) {
    return 'Camera component initialization failed. Try restarting the app.';
  }
  
  return error.message || 'An unexpected camera error occurred.';
}; 