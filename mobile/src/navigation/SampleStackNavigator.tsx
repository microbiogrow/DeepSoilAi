import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { SampleStackParamList } from '../types';
import SamplesScreen from '../screens/samples/SamplesScreen';
import CreateSampleScreen from '../screens/samples/CreateSampleScreen';
import SampleDetailScreen from '../screens/samples/SampleDetailScreen';
import AddCoreScreen from '../screens/samples/AddCoreScreen';
import { UniversalCameraScreen } from '../components/camera/UniversalCameraScreen';

const Stack = createStackNavigator<SampleStackParamList>();

export function SampleStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="SampleList" component={SamplesScreen} options={{ title: 'Samples' }} />
      <Stack.Screen name="CreateSample" component={CreateSampleScreen} options={{ title: 'Create Sample' }} />
      <Stack.Screen name="SampleDetail" component={SampleDetailScreen} options={{ title: 'Sample Details' }} />
      <Stack.Screen name="AddCore" component={AddCoreScreen} options={{ title: 'Add Core' }} />
      <Stack.Screen 
        name="Camera" 
        options={{ headerShown: false }}
      >
        {(props) => <UniversalCameraScreen {...props} mode="core" onImageCaptured={() => {}} onClose={() => props.navigation.goBack()} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
} 