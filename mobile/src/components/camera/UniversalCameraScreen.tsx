import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ImageBackground, Button } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { useUploadCoreMedia } from '../../hooks/useSamples';
import { theme } from '../../theme';

interface UniversalCameraScreenProps {
  route: any; // From react-navigation
  navigation: any;
  onClose: () => void;
}

export default function UniversalCameraScreen({ route, navigation, onClose }: UniversalCameraScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const uploadCoreMedia = useUploadCoreMedia();
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, [permission]);

  const takePicture = async () => {
    if (cameraRef.current) {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      setCapturedImage(photo?.uri || null);
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (!result.canceled) {
      setCapturedImage(result.assets[0].uri);
    }
  };

  const handleUpload = async () => {
    if (!capturedImage) return;

    const { coreId } = route.params;
    if (!coreId) {
      Alert.alert('Error', 'No Core ID was provided.');
      return;
    }

    const response = await fetch(capturedImage);
    const blob = await response.blob();
    const filename = capturedImage.split('/').pop() || 'media.jpg';
    const file = new File([blob], filename, { type: blob.type });

    uploadCoreMedia.mutate({ coreId, mediaFiles: [file] }, {
      onSuccess: () => {
        Alert.alert('Success', 'Media uploaded successfully.');
        onClose();
      },
      onError: (error) => {
        Alert.alert('Upload Failed', error.message);
      },
    });
  };

  if (!permission) {
    return <ActivityIndicator style={styles.centered} />;
  }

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
        <ImageBackground source={{ uri: capturedImage }} style={styles.preview}>
          <View style={styles.previewActions}>
            <TouchableOpacity style={styles.previewButton} onPress={() => setCapturedImage(null)}>
              <Text style={styles.buttonText}>Retake</Text>
            </TouchableOpacity>
            {uploadCoreMedia.isPending ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <TouchableOpacity style={styles.previewButton} onPress={handleUpload}>
                <Text style={styles.buttonText}>Upload</Text>
              </TouchableOpacity>
            )}
          </View>
        </ImageBackground>
      ) : (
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