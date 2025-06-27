import React, { useState, useEffect } from 'react';
import { View, Text, Button, StyleSheet, ActivityIndicator, TextInput, Alert, Platform } from 'react-native';
import * as Location from 'expo-location';
import { useAddCore } from '../../hooks/useSamples';

type Props = {
  route: any;
  navigation: any;
};

const AddCoreScreen = ({ route, navigation }: Props) => {
  const { sampleId } = route.params;
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const addCoreMutation = useAddCore();

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Permission to access location was denied');
        return;
      }
    })();
  }, []);

  const getLocation = async () => {
    setErrorMsg(null);
    setLocation(null);
    try {
        let currentLocation = await Location.getCurrentPositionAsync({});
        setLocation(currentLocation);
    } catch (error) {
        setErrorMsg('Could not fetch location. Please try again.');
    }
  };

  const handleAddCore = () => {
    if (!location) {
      Alert.alert('Location Required', 'Please get the current location before adding a core.');
      return;
    }

    const coreData = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      notes,
    };

    addCoreMutation.mutate({ sampleId, coreData }, {
      onSuccess: () => {
        Alert.alert('Success', 'Core added successfully!');
        navigation.goBack();
      },
      onError: (error) => {
        Alert.alert('Error', error.message || 'Failed to add core.');
      }
    });
  };

  return (
    <View style={styles.container}>
      <Button title="Get Current Location" onPress={getLocation} />
      {location && (
        <View style={styles.locationContainer}>
          <Text>Latitude: {location.coords.latitude.toFixed(6)}</Text>
          <Text>Longitude: {location.coords.longitude.toFixed(6)}</Text>
          <Text>Accuracy: {location.coords.accuracy?.toFixed(2)} meters</Text>
        </View>
      )}
      {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
      
      <Text style={styles.label}>Notes (Optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={notes}
        onChangeText={setNotes}
        placeholder="e.g., Core taken near the oak tree."
        multiline
      />

      {addCoreMutation.isPending ? (
        <ActivityIndicator size="large" />
      ) : (
        <Button title="Add Core to Sample" onPress={handleAddCore} disabled={!location} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        alignItems: 'center'
    },
    locationContainer: {
        marginTop: 20,
        padding: 15,
        backgroundColor: '#f0f0f0',
        borderRadius: 8,
        alignItems: 'center'
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        marginTop: 20,
        marginBottom: 8,
    },
    input: {
        width: '100%',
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
    errorText: {
        color: 'red',
        marginTop: 10,
    },
});

export default AddCoreScreen; 