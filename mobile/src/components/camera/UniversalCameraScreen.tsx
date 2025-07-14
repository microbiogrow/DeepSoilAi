/**
 * @file UniversalCameraScreen.tsx
 * @description A versatile camera screen component for React Native applications.
 * This component provides a full-screen camera interface that allows users to
 * either take a new picture using the device's camera or select an existing one
 * from the image gallery. It's designed to be reusable across different parts
 * of the app where image capture or selection is needed.
 *
 * The screen handles camera permissions, displays a live camera preview, and
 * offers controls for taking a picture, picking from the gallery, and flipping
 * between front and back cameras. After an image is captured or selected, it
 * displays a preview where the user can confirm their choice or decide to retake/reselect.
 *
 * This component is decoupled from any specific upload logic. Instead, it uses a
 * callback function (`onImageCaptured`) to pass the URI of the selected image
 * back to the parent component, which is then responsible for handling the upload process.
 */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ImageBackground, Button, Image } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { theme } from '../../theme';

/**
 * @interface UniversalCameraScreenProps
 * @description Defines the props for the UniversalCameraScreen component.
 */
interface UniversalCameraScreenProps {
  /**
   * @property {function(string): void} onImageCaptured - A callback function that is invoked
   * when the user confirms their image selection. It receives the URI of the
   * captured or selected image as its only argument. The parent component should
   * implement this function to handle the subsequent processing of the image,
   * such as uploading it to a server.
   */
  onImageCaptured: (uri: string) => void;

  /**
   * @property {function(): void} onClose - A callback function that is called when the user
   * decides to close the camera screen, typically by pressing a 'close' or 'back' button.
   * This allows the parent component to handle the dismissal of the camera view.
   */
  onClose: () => void;

  /**
   * @property {boolean} [isUploading=false] - An optional boolean flag that indicates whether
   * an upload operation is currently in progress. When true, the component will
   * display a loading indicator in place of the 'Upload' button, preventing multiple
   * simultaneous uploads.
   */
  isUploading?: boolean;
}

/**
 * A full-screen camera component that allows users to take or select a picture.
 * @param {UniversalCameraScreenProps} props The props for the component.
 * @returns {React.ReactElement} The rendered camera screen.
 */
export function UniversalCameraScreen({ onImageCaptured, onClose, isUploading = false }: UniversalCameraScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const handleFilter = async (filter: 'sepia' | 'grayscale') => {
    if (capturedImage) {
      if (filter === 'sepia') {
        const tintedImage = await ImageManipulator.manipulateAsync(
          capturedImage,
          [{ tint: '#704214' }],
          { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
        );
        setCapturedImage(tintedImage.uri);
      } else if (filter === 'grayscale') {
        Alert.alert('Grayscale', 'Grayscale filter to be implemented.');
      }
    }
  };

  const handleCrop = async () => {
    if (capturedImage) {
      Image.getSize(capturedImage, async (width, height) => {
        const size = Math.min(width, height);
        const cropData = {
          originX: (width - size) / 2,
          originY: (height - size) / 2,
          width: size,
          height: size,
        };
        const croppedImage = await ImageManipulator.manipulateAsync(
          capturedImage,
          [{ crop: cropData }],
          { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
        );
        setCapturedImage(croppedImage.uri);
      });
    }
  };

  useEffect(() => {
    // Request camera permissions when the component mounts if not already granted.
    // This ensures the app has the necessary permissions to operate the camera.
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  /**
   * @function takePicture
   * @description Captures an image using the device's camera.
   * The image quality is set to 1.0 to ensure the highest resolution,
   * which is crucial for features like AI-based image analysis.
   */
  const takePicture = async () => {
    if (cameraRef.current) {
      // Set quality to 1.0 for high-resolution images suitable for AI analysis.
      const photo = await cameraRef.current.takePictureAsync({ quality: 1.0 });
      setCapturedImage(photo?.uri || null);
    }
  };

  /**
   * @function pickFromGallery
   * @description Opens the device's image library to allow the user to select an image.
   * The image quality is set to 1.0 to ensure that high-resolution images
   * are processed, which is consistent with the requirements for AI analysis.
   */
  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      // Ensure high quality for selected images as well.
      quality: 1.0,
    });
    if (!result.canceled) {
      setCapturedImage(result.assets[0].uri);
    }
  };

  /**
   * @function handleConfirm
   * @description Confirms the selected image and passes the image URI back to the parent component.
   * This function invokes the onImageCaptured callback, delegating the upload
   * and further processing logic to the parent.
   */
  const handleConfirm = () => {
    if (capturedImage) {
      onImageCaptured(capturedImage);
    }
  };

  // Display a loading indicator while waiting for permission status.
  if (!permission) {
    return <ActivityIndicator style={styles.centered} />;
  }

  // If permissions are not granted, display a message and a button to request them.
  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.permissionText}>We need your permission to show the camera</Text>
        <Button title="Grant Permission" onPress={requestPermission} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {capturedImage ? (
        // Display the captured image preview.
        <ImageBackground source={{ uri: capturedImage }} style={styles.preview}>
          <View style={styles.previewActions}>
            <TouchableOpacity style={styles.previewButton} onPress={() => setCapturedImage(null)}>
              <Text style={styles.buttonText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.previewButton} onPress={handleCrop}>
              <Text style={styles.buttonText}>Crop</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.previewButton} onPress={() => handleFilter('sepia')}>
              <Text style={styles.buttonText}>Sepia</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.previewButton} onPress={() => handleFilter('grayscale')}>
              <Text style={styles.buttonText}>Grayscale</Text>
            </TouchableOpacity>
            {isUploading ? (
              // Show a loading indicator if an upload is in progress.
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              // Otherwise, show the button to confirm the image.
              <TouchableOpacity style={styles.previewButton} onPress={handleConfirm}>
                <Text style={styles.buttonText}>Confirm</Text>
              </TouchableOpacity>
            )}
          </View>
        </ImageBackground>
      ) : (
        // Display the live camera view.
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing}>
          <View style={styles.cameraActions}>
            <TouchableOpacity style={styles.button} onPress={pickFromGallery}>
              <Text style={styles.buttonText}>Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.button} onPress={takePicture}>
              <Text style={styles.buttonText}>Take Picture</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.button} onPress={() => setFacing(f => (f === 'back' ? 'front' : 'back'))}>
              <Text style={styles.buttonText}>Flip</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.button} onPress={onClose}>
              <Text style={styles.buttonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  permissionText: { textAlign: 'center', marginBottom: 20 },
  preview: { flex: 1, justifyContent: 'flex-end' },
  previewActions: { flexDirection: 'row', justifyContent: 'space-around', padding: 20, backgroundColor: 'rgba(0,0,0,0.5)' },
  previewButton: { padding: 10 },
  cameraActions: { position: 'absolute', bottom: 50, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-around' },
  button: { padding: 20 },
  buttonText: { color: 'white', fontSize: 18 },
}); 