import React from 'react';
import { ArViewerView } from 'react-native-ar-viewer';
import { StyleSheet, View, Platform, Text } from 'react-native';

/**
 * ArTestScreen
 * 
 * This is a temporary screen to test the functionality of the react-native-ar-viewer library.
 * It displays a 3D model of a dice in an augmented reality view.
 * This screen helps verify if the library is compatible with our current Expo version
 * and development environment before full integration.
 */
export function ArTestScreen() {
  // We are using a remote URL for the 3D model to simplify testing.
  // The library requires different file formats for iOS (usdz) and Android (glb).
  const modelUrl = Platform.OS === 'android' 
    ? 'https://github.com/riderodd/react-native-ar-viewer/blob/main/example/src/dice.glb?raw=true' 
    : 'https://github.com/riderodd/react-native-ar-viewer/blob/main/example/src/dice.usdz?raw=true';

  return (
    <View style={styles.container}>
      <ArViewerView
        style={{ flex: 1 }}
        model={modelUrl}
        lightEstimation
        manageDepth
        allowRotate
        allowScale
        allowTranslate
        disableInstantPlacement
        onStarted={() => console.log('AR session started')}
        onEnded={() => console.log('AR session ended')}
        onModelPlaced={() => console.log('3D model placed in the scene')}
        onModelRemoved={() => console.log('3D model removed from the scene')}
        planeOrientation="both"
      />
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>Looking for a surface to place the object...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  infoBox: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 15,
    borderRadius: 10,
  },
  infoText: {
    color: '#fff',
    textAlign: 'center',
  }
}); 