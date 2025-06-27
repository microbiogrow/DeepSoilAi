import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  ActivityIndicator,
  Image,
  ImageBackground,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Linking from 'expo-linking';
import { debugLog, handleCameraError, checkCameraPermissions } from '../../utils/debug';
import { useUploadCoreMedia } from '../../hooks/useSamples';

const { width, height } = Dimensions.get('window');

export type CameraMode = 'soil' | 'plant' | 'core';

interface CameraModeConfig {
  title: string;
  icon: string;
  guideText: string;
  instructions: string[];
  analysisText: string;
  analysisIcon: string;
}

const CAMERA_MODES: Record<CameraMode, CameraModeConfig> = {
  soil: {
    title: 'Soil Analysis Camera',
    icon: '🔬',
    guideText: '🌿 Position Your Soil Sample',
    instructions: [
      '• Fill the frame with soil',
      '• Ensure good lighting',
      '• Hold steady for best results'
    ],
    analysisText: 'Analyze Soil Sample',
    analysisIcon: '🔬'
  },
  plant: {
    title: 'Plant Identification Camera',
    icon: '🌿',
    guideText: '🌿 Position Your Plant',
    instructions: [
      '• Center the plant in frame',
      '• Include leaves and flowers if visible',
      '• Ensure good natural lighting',
      '• Focus on key identifying features'
    ],
    analysisText: 'Identify Plant',
    analysisIcon: '🔍'
  },
  core: {
    title: 'Core Media Capture',
    icon: '📸',
    guideText: '📷 Capture Core Context',
    instructions: [
      '• Show the core collection site',
      '• Ensure good lighting',
      '• This is for context, not analysis'
    ],
    analysisText: 'Upload Media',
    analysisIcon: '⬆️'
  }
};

interface UniversalCameraScreenProps {
  route: any; // From react-navigation
  mode: CameraMode;
  onImageCaptured: (imageUri: string, mode: CameraMode) => void;
  onClose: () => void;
}

export default function UniversalCameraScreen({ route, mode, onImageCaptured, onClose }: UniversalCameraScreenProps) {
  // Use the new useCameraPermissions hook for camera permissions
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [mediaPermission, setMediaPermission] = useState<boolean | null>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const uploadCoreMedia = useUploadCoreMedia();
  const cameraRef = useRef<CameraView>(null);

  const config = CAMERA_MODES[mode];

  // Request permissions on component mount
  useEffect(() => {
    requestPermissions();
  }, []);

  // Function to open device settings
  const openDeviceSettings = async () => {
    try {
      debugLog('CameraScreen', 'Opening device settings');
      await Linking.openSettings();
    } catch (error) {
      debugLog('CameraScreen', 'Failed to open settings, trying app settings');
      // Fallback: try to open app-specific settings
      try {
        await Linking.openURL('app-settings:');
      } catch (fallbackError) {
        debugLog('CameraScreen', 'Could not open settings automatically');
        Alert.alert(
          'Open Settings Manually',
          'Please go to Settings > Privacy & Security > Camera and enable camera access for Expo Go or DeepSoil AI.',
          [{ text: 'OK', onPress: onClose }]
        );
      }
    }
  };

  const requestPermissions = async () => {
    try {
      debugLog('CameraScreen', `Requesting permissions for ${mode} mode`);
      
      // Step 1: Request camera permission first
      let currentCameraPermission = cameraPermission;
      if (!currentCameraPermission?.granted) {
        debugLog('CameraScreen', 'Requesting camera permission');
        const result = await requestCameraPermission();
        currentCameraPermission = result;
        debugLog('CameraScreen', 'Camera permission result', result);
      }
      
      // Step 2: Request media library permission
      debugLog('CameraScreen', 'Requesting media library permission');
      const mediaStatus = await MediaLibrary.requestPermissionsAsync();
      debugLog('CameraScreen', 'Media library permission result', mediaStatus);
      
      // Step 3: Request image picker permission
      debugLog('CameraScreen', 'Requesting image picker permission');
      const imagePickerStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
      debugLog('CameraScreen', 'Image picker permission result', imagePickerStatus);

      // Log final permission statuses
      const finalStatus = {
        camera: { 
          granted: currentCameraPermission?.granted || false, 
          status: currentCameraPermission?.status || 'unknown',
          canAskAgain: currentCameraPermission?.canAskAgain || false
        },
        media: { 
          granted: mediaStatus.status === 'granted', 
          status: mediaStatus.status,
          canAskAgain: mediaStatus.canAskAgain || false
        },
        imagePicker: { 
          granted: imagePickerStatus.status === 'granted', 
          status: imagePickerStatus.status,
          canAskAgain: imagePickerStatus.canAskAgain || false
        }
      };
      
      debugLog('CameraScreen', 'Final permission statuses', finalStatus);

      // Check if all permissions are granted
      const allGranted = finalStatus.camera.granted && 
                        finalStatus.media.granted && 
                        finalStatus.imagePicker.granted;

      if (allGranted) {
        debugLog('CameraScreen', '✅ All permissions granted successfully');
        setMediaPermission(true);
      } else {
        debugLog('CameraScreen', '❌ Some permissions denied');
        setMediaPermission(false);
        
        // Create detailed permission message
        const deniedPermissions = [];
        if (!finalStatus.camera.granted) deniedPermissions.push('Camera');
        if (!finalStatus.media.granted) deniedPermissions.push('Photo Library');
        if (!finalStatus.imagePicker.granted) deniedPermissions.push('Photo Access');
        
        const canAskAgain = finalStatus.camera.canAskAgain || 
                           finalStatus.media.canAskAgain || 
                           finalStatus.imagePicker.canAskAgain;
        
        const message = canAskAgain 
          ? `The following permissions are required for ${mode === 'soil' ? 'soil analysis' : mode === 'plant' ? 'plant identification' : 'core media capture'}:
\n\n• ${deniedPermissions.join('\n• ')}\n\nPlease grant these permissions to continue.`
          : `Some permissions were permanently denied. Please enable them manually in Settings:\n\n• ${deniedPermissions.join('\n• ')}\n\nGo to Settings > Privacy & Security to enable these permissions.`;
        
        Alert.alert(
          'Permissions Required',
          message,
          [
            { text: 'Cancel', onPress: onClose },
            canAskAgain 
              ? { text: 'Try Again', onPress: requestPermissions }
              : { text: 'Open Settings', onPress: openDeviceSettings }
          ]
        );
      }
    } catch (error) {
      handleCameraError('CameraScreen', error, 'requesting permissions');
      setMediaPermission(false);
    }
  };

  const takePicture = async () => {
    if (!cameraRef.current || isCapturing) return;

    try {
      debugLog('CameraScreen', `Taking picture for ${mode} mode`);
      setIsCapturing(true);
      
      // Using the new CameraView API
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
        skipProcessing: false,
      });

      if (photo && photo.uri) {
        debugLog('CameraScreen', `Photo captured successfully: ${photo.uri}`);
        setCapturedImage(photo.uri);
        
        // Save to device media library
        debugLog('CameraScreen', 'Saving photo to media library');
        await MediaLibrary.saveToLibraryAsync(photo.uri);
        debugLog('CameraScreen', 'Photo saved to media library successfully');
      } else {
        debugLog('CameraScreen', 'Photo capture failed - no photo or URI returned');
        Alert.alert('Error', 'Failed to capture image. Please try again.');
      }
      
    } catch (error) {
      handleCameraError('CameraScreen', error, 'taking picture');
      Alert.alert('Error', 'Failed to capture image. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const pickFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setCapturedImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to select image from gallery.');
    }
  };

  const uploadImage = async () => {
    if (!capturedImage) return;

    if (mode !== 'core') {
      // For non-core modes, use the callback
      onImageCaptured(capturedImage, mode);
      return;
    }
    
    const { coreId } = route.params;
    if (!coreId) {
      Alert.alert('Error', 'No Core ID found for upload.');
      return;
    }

    // Convert URI to a File-like object for upload
    const response = await fetch(capturedImage);
    const blob = await response.blob();
    const filename = capturedImage.split('/').pop() || 'photo.jpg';
    const file = new File([blob], filename, { type: blob.type });

    uploadCoreMedia.mutate({ coreId, mediaFiles: [file] }, {
      onSuccess: () => {
        Alert.alert('Success', 'Media uploaded successfully!');
        setCapturedImage(null); // Reset captured image
        onClose(); // Navigate back
      },
      onError: (error) => {
        Alert.alert('Upload Failed', error.message || 'Could not upload the media.');
      }
    });
  };

  const analyzeImage = async () => {
    if (!capturedImage) return;

    setIsAnalyzing(true);
    
    try {
      // TODO: Implement actual AI analysis based on mode
      // Simulate analysis delay
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Pass the image back to parent component with mode
      onImageCaptured(capturedImage, mode);
      
      const successMessage = mode === 'soil' 
        ? 'Soil sample has been analyzed successfully!'
        : mode === 'plant'
          ? 'Plant has been identified successfully!'
          : 'Core media has been uploaded successfully!';
      
      Alert.alert(
        'Analysis Complete',
        successMessage,
        [{ text: 'OK', onPress: onClose }]
      );
      
    } catch (error) {
      console.error('Error analyzing image:', error);
      const errorMessage = mode === 'soil'
        ? 'Failed to analyze soil sample. Please try again.'
        : mode === 'plant'
          ? 'Failed to identify plant. Please try again.'
          : 'Failed to upload core media. Please try again.';
      Alert.alert('Analysis Error', errorMessage);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const retakePhoto = () => {
    setCapturedImage(null);
  };

  const flipCamera = () => {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
  };

  // Loading state while checking permissions
  if (mediaPermission === null || !cameraPermission) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Requesting camera permissions...</Text>
      </View>
    );
  }

  // Permission denied state
  if (mediaPermission === false || !cameraPermission?.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionIcon}>📷</Text>
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionText}>
          DeepSoil AI needs camera access for {mode === 'soil' ? 'soil analysis' : mode === 'plant' ? 'plant identification' : 'core media capture'}. 
          Please enable camera permissions in your device settings.
        </Text>
        
        <View style={styles.permissionSteps}>
          <Text style={styles.permissionStepsTitle}>How to enable permissions:</Text>
          <Text style={styles.permissionStep}>1. Tap "Open Settings" below</Text>
          <Text style={styles.permissionStep}>2. Find "Privacy & Security" or "Camera"</Text>
          <Text style={styles.permissionStep}>3. Enable camera access for Expo Go</Text>
          <Text style={styles.permissionStep}>4. Return to the app and try again</Text>
        </View>
        
        <View style={styles.permissionButtons}>
          <TouchableOpacity style={styles.settingsButton} onPress={openDeviceSettings}>
            <Text style={styles.settingsButtonText}>Open Settings</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.retryButton} onPress={requestPermissions}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Image captured - show preview and analysis options
  if (capturedImage) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerButton} onPress={retakePhoto}>
            <Text style={styles.headerButtonText}>↺ Retake</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {mode === 'soil' ? 'Soil Sample Preview' : mode === 'plant' ? 'Plant Photo Preview' : 'Core Media Preview'}
          </Text>
          <TouchableOpacity style={styles.headerButton} onPress={onClose}>
            <Text style={styles.headerButtonText}>✕ Close</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.imagePreviewContainer}>
          <ImageBackground source={{ uri: capturedImage }} style={styles.imagePreview}>
            <View style={styles.previewButtonContainer}>
              <TouchableOpacity style={styles.previewButton} onPress={retakePhoto}>
                <Text style={styles.previewButtonText}>Retake</Text>
              </TouchableOpacity>
              {uploadCoreMedia.isPending ? (
                <ActivityIndicator size="large" color="#fff" />
              ) : (
                <TouchableOpacity style={[styles.previewButton, styles.analyzeButton]} onPress={uploadImage}>
                  <Text style={styles.previewButtonText}>{config.analysisIcon} {config.analysisText}</Text>
                </TouchableOpacity>
              )}
            </View>
          </ImageBackground>
          
          {isAnalyzing && (
            <View style={styles.analysisOverlay}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.analysisText}>
                {mode === 'soil' ? 'Analyzing soil sample...' : mode === 'plant' ? 'Identifying plant...' : 'Uploading media...'}
              </Text>
              <Text style={styles.analysisSubtext}>This may take a few moments</Text>
            </View>
          )}
        </View>

        <View style={styles.actionsContainer}>
          <Text style={styles.instructionText}>
            📸 Review your {mode === 'soil' ? 'soil sample' : mode === 'plant' ? 'plant' : 'core media'} photo. 
            Make sure it's clearly visible and well-lit.
          </Text>
          
          <TouchableOpacity 
            style={[styles.analyzeButton, isAnalyzing && styles.analyzeButtonDisabled]}
            onPress={analyzeImage}
            disabled={isAnalyzing}
          >
            <Text style={styles.analyzeButtonText}>
              {isAnalyzing ? 'Analyzing...' : `${config.analysisIcon} ${config.analysisText}`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Camera view
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={onClose}>
          <Text style={styles.headerButtonText}>✕ Close</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{config.title}</Text>
        <TouchableOpacity style={styles.headerButton} onPress={flipCamera}>
          <Text style={styles.headerButtonText}>🔄 Flip</Text>
        </TouchableOpacity>
      </View>

      <CameraView 
        style={styles.camera} 
        facing={facing}
        ref={cameraRef}
      >
        <View style={styles.cameraOverlay}>
          {/* Guide frame */}
          <View style={styles.guideFrame}>
            <View style={[styles.guideCorner, styles.topLeft]} />
            <View style={[styles.guideCorner, styles.topRight]} />
            <View style={[styles.guideCorner, styles.bottomLeft]} />
            <View style={[styles.guideCorner, styles.bottomRight]} />
          </View>
          
          <View style={styles.instructionContainer}>
            <Text style={styles.instructionTitle}>{config.guideText}</Text>
            <Text style={styles.instructionSubtitle}>
              {config.instructions.join('\n')}
            </Text>
          </View>
        </View>
      </CameraView>

      <View style={styles.controlsContainer}>
        <TouchableOpacity style={styles.galleryButton} onPress={pickFromGallery}>
          <Text style={styles.galleryButtonText}>📁</Text>
          <Text style={styles.galleryButtonLabel}>Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.captureButton, isCapturing && styles.captureButtonDisabled]}
          onPress={takePicture}
          disabled={isCapturing}
        >
          {isCapturing ? (
            <ActivityIndicator size="large" color="#fff" />
          ) : (
            <View style={styles.captureButtonInner} />
          )}
        </TouchableOpacity>

        <View style={styles.placeholderButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 20,
  },
  permissionIcon: {
    fontSize: 60,
    marginBottom: 20,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingTop: 50, // Account for status bar
  },
  headerButton: {
    padding: 8,
  },
  headerButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  guideFrame: {
    width: width * 0.8,
    height: width * 0.8,
    marginTop: 60,
    position: 'relative',
  },
  guideCorner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#2E7D32',
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  instructionContainer: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 12,
    padding: 16,
    margin: 20,
    alignItems: 'center',
  },
  instructionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  instructionSubtitle: {
    color: '#E8F5E8',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 30,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  galleryButton: {
    alignItems: 'center',
    width: 60,
  },
  galleryButtonText: {
    fontSize: 24,
    marginBottom: 4,
  },
  galleryButtonLabel: {
    color: '#fff',
    fontSize: 12,
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#2E7D32',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#fff',
  },
  captureButtonDisabled: {
    opacity: 0.6,
  },
  captureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
  },
  placeholderButton: {
    width: 60,
  },
  imagePreviewContainer: {
    flex: 1,
    position: 'relative',
  },
  imagePreview: {
    flex: 1,
    width: '100%',
    resizeMode: 'contain',
  },
  analysisOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  analysisText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
  },
  analysisSubtext: {
    color: '#E8F5E8',
    fontSize: 14,
    marginTop: 8,
  },
  actionsContainer: {
    backgroundColor: '#fff',
    padding: 20,
  },
  instructionText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  analyzeButton: {
    backgroundColor: '#2E7D32',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  analyzeButtonDisabled: {
    opacity: 0.6,
  },
  analyzeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  closeButton: {
    backgroundColor: '#2E7D32',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 8,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // New permission UI styles
  permissionSteps: {
    backgroundColor: 'rgba(46,125,50,0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    marginBottom: 24,
  },
  permissionStepsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2E7D32',
    marginBottom: 12,
    textAlign: 'center',
  },
  permissionStep: {
    fontSize: 14,
    color: '#4A5568',
    marginBottom: 8,
    lineHeight: 20,
  },
  permissionButtons: {
    gap: 12,
  },
  settingsButton: {
    backgroundColor: '#2E7D32',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  settingsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#0066CC',
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  previewButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  previewButton: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  previewButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
}); 