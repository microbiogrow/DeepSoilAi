import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, Button } from 'react-native';
import { useGetSamples } from '../../hooks/useSamples';
import { Sample } from '../../types';
import { Card } from '../../components/common/Card';

// Define navigation props for this screen
type Props = {
  navigation: any; // Replace with more specific type from React Navigation if available
};

const SamplesScreen = ({ navigation }: Props) => {
  const { data: samples, isLoading, isError, error } = useGetSamples();

  const renderSample = ({ item }: { item: Sample }) => (
    <Card style={styles.card}>
      <Text style={styles.sampleName}>{item.name}</Text>
      <Text style={styles.sampleInfo}>Collected on: {new Date(item.collection_date).toLocaleDateString()}</Text>
      <Text style={styles.sampleInfo}>Cores: {item.cores?.length || 0}</Text>
      <Button
        title="View Details"
        onPress={() => navigation.navigate('SampleDetail', { sampleId: item.id })}
      />
    </Card>
  );

  if (isLoading) {
    return <ActivityIndicator size="large" style={styles.centered} />;
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Error fetching samples: {error?.message}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Button
        title="Create New Sample"
        onPress={() => navigation.navigate('CreateSample')}
      />
      <FlatList
        data={samples}
        renderItem={renderSample}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingBottom: 20,
  },
  card: {
    marginVertical: 8,
    padding: 15,
  },
  sampleName: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  sampleInfo: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
});

export default SamplesScreen; 