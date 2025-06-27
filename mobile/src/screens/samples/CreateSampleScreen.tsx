import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useCreateSample } from '../../hooks/useSamples';

type Props = {
  navigation: any; // Replace with a more specific type from React Navigation
};

const CreateSampleScreen = ({ navigation }: Props) => {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const createSampleMutation = useCreateSample();

  const handleCreateSample = () => {
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Sample name is required.');
      return;
    }

    const sampleData = {
      name,
      notes,
      collection_date: new Date().toISOString(),
    };

    createSampleMutation.mutate(sampleData, {
      onSuccess: () => {
        Alert.alert('Success', 'Sample created successfully!');
        navigation.goBack();
      },
      onError: (error) => {
        Alert.alert('Error', error.message || 'Failed to create sample.');
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Sample Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g., North Field - Plot 7"
      />

      <Text style={styles.label}>Notes (Optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={notes}
        onChangeText={setNotes}
        placeholder="e.g., Collected after heavy rainfall."
        multiline
      />

      {createSampleMutation.isPending ? (
        <ActivityIndicator size="large" />
      ) : (
        <Button title="Create Sample" onPress={handleCreateSample} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    borderRadius: 5,
    marginBottom: 20,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
});

export default CreateSampleScreen; 