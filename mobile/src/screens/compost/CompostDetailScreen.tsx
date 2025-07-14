import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, Alert } from 'react-native';
import { useGetCompostPileDetails, useAddReading } from '../../hooks/useCompostPiles';
import { Card } from '../../components/common/Card';
import Button from '../../components/common/Button';
import { theme } from '../../theme';

export function CompostDetailScreen({ route }: any) {
  const { pileId } = route.params;
  const { data: pile, isLoading, isError, error } = useGetCompostPileDetails(pileId);
  const { mutate: addReading } = useAddReading();

  const handleAddTemp = () => {
    addReading({
      pileId,
      data: {
        type: 'temperature',
        value: Math.floor(Math.random() * 10) + 60, // random temp between 60-70
        unit: 'celsius',
      },
    });
  };

  const handleAddMoisture = () => {
    addReading({
      pileId,
      data: {
        type: 'moisture',
        value: Math.floor(Math.random() * 10) + 40, // random moisture between 40-50
        unit: '%',
      },
    });
  };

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

  if (!pile) {
    return (
      <View style={styles.centered}>
        <Text>No compost pile data found.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.title}>{pile.name}</Text>
        <Text>Status: {pile.status}</Text>
        <Text>Start Date: {new Date(pile.startDate).toLocaleDateString()}</Text>
      </Card>
      <Card>
        <Card.Title>Readings</Card.Title>
        <Button title="Add Temperature Reading" onPress={handleAddTemp} />
        <Button title="Add Moisture Reading" onPress={handleAddMoisture} />
        {pile.readings.map(reading => (
          <View key={reading.id}>
            <Text>{reading.type}: {reading.value} {reading.unit}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  errorText: {
    color: 'red',
  },
}); 