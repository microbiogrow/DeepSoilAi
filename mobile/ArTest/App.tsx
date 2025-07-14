import { ArViewerView } from 'react-native-ar-viewer';
import { StyleSheet, View, Platform } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <ArViewerView
        style={{ flex: 1 }}
        model={Platform.OS === 'android' ? 'https://github.com/riderodd/react-native-ar-viewer/blob/main/example/src/dice.glb?raw=true' : 'https://github.com/riderodd/react-native-ar-viewer/blob/main/example/src/dice.usdz?raw=true'}
        lightEstimation
        manageDepth
        allowRotate
        allowScale
        allowTranslate
        disableInstantPlacement
        onStarted={() => console.log('started')}
        onEnded={() => console.log('ended')}
        onModelPlaced={() => console.log('model displayed')}
        onModelRemoved={() => console.log('model not visible anymore')}
        planeOrientation="both"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
}); 