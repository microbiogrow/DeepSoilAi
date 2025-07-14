import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { SampleStackParamList } from '../types';
import SamplesScreen from '../screens/samples/SamplesScreen';
import CreateSampleScreen from '../screens/samples/CreateSampleScreen';
import SampleDetailScreen from '../screens/samples/SampleDetailScreen';
import AddCoreScreen from '../screens/samples/AddCoreScreen';
import { UniversalCameraScreen } from '../components/camera/UniversalCameraScreen';
import { useUploadMicroscopeImage } from '../hooks/useSamples';

const Stack = createStackNavigator<SampleStackParamList>();

/**
 * @function CameraScreenWrapper
 * @description A wrapper component for the UniversalCameraScreen.
 * It handles the navigation props and connects the camera screen to the
 * image upload hook, providing a clean separation of concerns.
 */
function CameraScreenWrapper({ route, navigation }: any) {
  const { frameId } = route.params;
  const { mutate: uploadImage, isPending: isUploading } = useUploadMicroscopeImage();

  const handleImageCaptured = (imageUri: string) => {
    if (!frameId) {
      // In a real app, you'd want more robust error handling.
      console.error("No frameId provided to CameraScreenWrapper");
      return;
    }
    uploadImage(
      { frameId, imageUri },
      {
        onSuccess: () => {
          // On success, you might want to navigate back or refresh data.
          navigation.goBack();
        },
      }
    );
  };

  return (
    <UniversalCameraScreen
      onImageCaptured={handleImageCaptured}
      onClose={() => navigation.goBack()}
      isUploading={isUploading}
    />
  );
}

export function SampleStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="SampleList" component={SamplesScreen} options={{ title: 'Samples' }} />
      <Stack.Screen name="CreateSample" component={CreateSampleScreen} options={{ title: 'Create Sample' }} />
      <Stack.Screen name="SampleDetail" component={SampleDetailScreen} options={{ title: 'Sample Details' }} />
      <Stack.Screen name="AddCore" component={AddCoreScreen} options={{ title: 'Add Core' }} />
      <Stack.Screen 
        name="Camera" 
        component={CameraScreenWrapper}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
} 