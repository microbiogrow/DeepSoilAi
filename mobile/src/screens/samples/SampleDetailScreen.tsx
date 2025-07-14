import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, FlatList, Button, ScrollView, Alert, Image } from 'react-native';
import { useGetSampleDetails, useCreateFrame, useAnalyzeFrame } from '../../hooks/useSamples';
import { Core, MicroscopeFrame } from '../../types';
import { Card } from '../../components/common/Card';
import { useAuth } from '../../auth/AuthContext';
import { useWebSocket } from '../../hooks/useWebSocket';

type Props = {
  route: any; // Replace with more specific type from React Navigation
  navigation: any;
};

const SampleDetailScreen = ({ route, navigation }: Props) => {
  const { sampleId } = route.params;
  const { data: sample, isLoading, isError, error } = useGetSampleDetails(sampleId);
  const { mutate: createFrame } = useCreateFrame();
  const { mutate: analyzeFrame, isPending: isAnalyzing } = useAnalyzeFrame();
  const { user } = useAuth();
  const { analysisUpdates, subscribeToFrame, unsubscribeFromFrame } = useWebSocket(user?.id);

  useEffect(() => {
    if (sample?.frames) {
      sample.frames.forEach(frame => subscribeToFrame(frame.id));
    }
    return () => {
      if (sample?.frames) {
        sample.frames.forEach(frame => unsubscribeFromFrame(frame.id));
      }
    };
  }, [sample?.frames, subscribeToFrame, unsubscribeFromFrame]);


  const handleAddFrame = () => {
    // In a real app, you might have a form to collect frame details.
    // For now, we'll create a basic frame.
    createFrame({
      sampleId,
      frameData: {
        frame_number: (sample?.frames?.length || 0) + 1,
        magnification: '400x', // Default magnification
      }
    });
  };

  const renderFrame = ({ item }: { item: MicroscopeFrame }) => {
    const update = analysisUpdates[item.id];
    const status = update?.status || item.analysis_status;
    const progress = update?.progress;
    const results = update?.results;

    return (
      <Card style={styles.coreCard}>
        <Text style={styles.coreInfo}>Frame #{item.frame_number}</Text>
        <Text style={styles.coreInfo}>Magnification: {item.magnification}</Text>
        <Text style={styles.coreInfo}>Status: {status}</Text>
        {status === 'processing' && progress && (
          <Text style={styles.coreInfo}>Progress: {progress.toFixed(2)}%</Text>
        )}
        {item.image_url && (
          <Image source={{ uri: item.image_url }} style={styles.frameImage} />
        )}
        <View style={styles.buttonContainer}>
          {!item.image_url ? (
            <Button title="Add Image" onPress={() => navigation.navigate('Camera', { frameId: item.id })} />
          ) : (
            <Button title="Analyze Frame" onPress={() => analyzeFrame(item.id)} disabled={isAnalyzing || status === 'processing'} />
          )}
        </View>
        {results && (
          <View style={styles.resultsContainer}>
            <Text style={styles.resultsHeader}>Analysis Results</Text>
            <Text>Total Organisms: {results.reduce((acc, r) => acc + r.count, 0)}</Text>
          </View>
        )}
      </Card>
    );
  }

  const renderCore = ({ item }: { item: Core }) => (
    <Card style={styles.coreCard}>
      <Text style={styles.coreInfo}>Latitude: {item.latitude}</Text>
      <Text style={styles.coreInfo}>Longitude: {item.longitude}</Text>
      {item.notes && <Text style={styles.coreNotes}>Notes: {item.notes}</Text>}
      <Button title="Add/View Media" onPress={() => navigation.navigate('Camera', { coreId: item.id })} />
    </Card>
  );

  if (isLoading) {
    return <ActivityIndicator size="large" style={styles.centered} />;
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Error: {error?.message}</Text>
      </View>
    );
  }

  if (!sample) {
    return (
      <View style={styles.centered}>
        <Text>No sample data found.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.sampleCard}>
        <Text style={styles.title}>{sample.name}</Text>
        <Text style={styles.date}>Collected on: {new Date(sample.collection_date).toLocaleString()}</Text>
        {sample.notes && <Text style={styles.notes}>Notes: {sample.notes}</Text>}
      </Card>
      
      <Text style={styles.coresHeader}>Microscope Frames</Text>
      <View style={styles.buttonContainer}>
          <Button
            title="Add New Frame"
            onPress={handleAddFrame}
          />
      </View>
      <FlatList
        data={sample.frames}
        renderItem={renderFrame}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
      />

      <Text style={styles.coresHeader}>Cores</Text>
      <View style={styles.buttonContainer}>
          <Button
            title="Add New Core"
            onPress={() => navigation.navigate('AddCore', { sampleId: sample.id })}
          />
      </View>
      <FlatList
        data={sample.cores}
        renderItem={renderCore}
        keyExtractor={(item) => item.id}
        scrollEnabled={false} // Disable FlatList scrolling, as it's inside a ScrollView
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sampleCard: {
    margin: 15,
    padding: 15,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  date: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  notes: {
    fontSize: 16,
    fontStyle: 'italic',
  },
  buttonContainer: {
    marginHorizontal: 15,
    marginBottom: 15,
    marginTop: 10,
  },
  coresHeader: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 15,
    marginBottom: 10,
  },
  coreCard: {
    marginHorizontal: 15,
    marginVertical: 8,
    padding: 15,
  },
  coreInfo: {
    fontSize: 16,
  },
  coreNotes: {
    fontSize: 14,
    color: '#333',
    marginTop: 5,
    fontStyle: 'italic',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  frameImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginTop: 10,
  },
  resultsContainer: {
    marginTop: 15,
    padding: 10,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  resultsHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  }
});

export default SampleDetailScreen; 