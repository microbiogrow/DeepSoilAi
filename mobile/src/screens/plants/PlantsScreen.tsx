import React, { useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { theme } from '../../theme';
import { usePlants } from '../../hooks/usePlants';
import { Plant } from '../../services/api/plantService';
import UniversalCameraScreen from '../../components/camera/UniversalCameraScreen';
import Card from '../../components/common/Card';

export function PlantsScreen() {
  const [showCamera, setShowCamera] = useState(false);
  const { data: plants = [], isLoading, error } = usePlants();

  const handleImageCaptured = (imageUri: string, mode?: 'plant' | 'soil' | 'compost') => {
    console.log(`Image captured for ${mode}:`, imageUri);
    // This part would be replaced by a mutation in a real app
    setShowCamera(false);
    const newPlant: Plant = {
      id: `new-${Date.now()}`,
      name: 'New Plant (from photo)',
      species: 'Unknown',
      healthStatus: 'Analyzing',
      lastChecked: new Date().toISOString().split('T')[0],
      imageUri,
    };
    console.log('Would be adding new plant:', newPlant);
  };

  if (showCamera) {
    return (
      <UniversalCameraScreen
        mode="plant"
        onImageCaptured={handleImageCaptured}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <ScrollView style={styles.screenContainer}>
      <Card>
        <Card.Title>Your Digital Garden</Card.Title>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setShowCamera(true)}
        >
          <Text style={styles.primaryButtonText}>🌿 Add New Plant via Camera</Text>
        </TouchableOpacity>
      </Card>

      <Card>
        <Card.Title>Tracked Plants</Card.Title>
        {isLoading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : error ? (
          <Text style={styles.errorText}>{error instanceof Error ? error.message : 'An unknown error occurred'}</Text>
        ) : plants.length === 0 ? (
          <Card.Text>No plants added yet. Add your first plant to start tracking!</Card.Text>
        ) : (
          plants.map((plant) => (
            <View key={plant.id} style={styles.plantItem}>
              <View style={styles.plantHeader}>
                <Text style={styles.plantName}>{plant.name}</Text>
                <Text
                  style={[
                    styles.healthStatus,
                    {
                      color:
                        plant.healthStatus === 'Healthy'
                          ? theme.colors.success
                          : plant.healthStatus === 'Needs Attention'
                          ? theme.colors.warning
                          : plant.healthStatus === 'Analyzing'
                          ? theme.colors.textSecondary
                          : theme.colors.error,
                    },
                  ]}
                >
                  {plant.healthStatus}
                </Text>
              </View>
              <Text style={styles.plantSpecies}>{plant.species}</Text>
              <Text style={styles.lastChecked}>Last Checked: {plant.lastChecked}</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(12, 16, 20),
    alignItems: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.bold as '700',
  },
  plantItem: {
    backgroundColor: 'rgba(51,65,85,0.3)',
    borderRadius: theme.getResponsiveValue(6, 8, 12),
    padding: theme.getResponsiveValue(12, 16, 20),
    marginBottom: theme.getResponsiveValue(8, 12, 16),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)',
  },
  plantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  plantName: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textAccent,
  },
  healthStatus: {
    fontSize: theme.typography.fontSizes.m,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
  },
  plantSpecies: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  lastChecked: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
  },
  errorText: {
    color: theme.colors.textError,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    padding: theme.spacing.l,
  },
}); 