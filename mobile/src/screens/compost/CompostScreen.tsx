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
import { useCompostPiles } from '../../hooks/useCompostPiles';
import { CompostPile } from '../../services/api/compostService';
import UniversalCameraScreen from '../../components/camera/UniversalCameraScreen';
import Card from '../../components/common/Card';

export function CompostScreen() {
  const [showCamera, setShowCamera] = useState(false);
  const { data: piles = [], isLoading, error } = useCompostPiles();

  const handleImageCaptured = (imageUri: string, mode?: 'plant' | 'soil' | 'compost') => {
    console.log(`Image captured for ${mode}:`, imageUri);
    // This part would be replaced by a mutation in a real app
    setShowCamera(false);
    const newPile: CompostPile = {
      id: `new-${Date.now()}`,
      name: 'New Pile (from photo)',
      status: 'Analyzing',
      lastChecked: new Date().toISOString().split('T')[0],
      temperature: 'N/A',
      moisture: 'N/A',
      imageUri,
    };
    console.log('Would be adding new compost pile:', newPile);
  };

  if (showCamera) {
    return (
      <UniversalCameraScreen
        mode="compost"
        onImageCaptured={handleImageCaptured}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <ScrollView style={styles.screenContainer}>
      <Card>
        <Card.Title>Compost Management</Card.Title>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setShowCamera(true)}
        >
          <Text style={styles.primaryButtonText}>♻️ Analyze Compost Pile</Text>
        </TouchableOpacity>
      </Card>

      <Card>
        <Card.Title>Your Compost Piles</Card.Title>
        {isLoading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : error ? (
          <Text style={styles.errorText}>{error instanceof Error ? error.message : 'An unknown error occurred'}</Text>
        ) : piles.length === 0 ? (
          <Card.Text>No compost piles found. Add your first one to get started!</Card.Text>
        ) : (
          piles.map((pile) => (
            <View key={pile.id} style={styles.compostItem}>
              <View style={styles.compostHeader}>
                <Text style={styles.compostName}>{pile.name}</Text>
                <Text
                  style={[
                    styles.compostStatus,
                    {
                      color:
                        pile.status === 'Active'
                          ? theme.colors.success
                          : pile.status === 'Needs Turning'
                          ? theme.colors.warning
                          : pile.status === 'Analyzing'
                          ? theme.colors.textSecondary
                          : theme.colors.error,
                    },
                  ]}
                >
                  {pile.status}
                </Text>
              </View>
              <Text style={styles.lastChecked}>Last Checked: {pile.lastChecked}</Text>
              <View style={styles.compostMetrics}>
                <Text>🌡️ {pile.temperature}°C</Text>
                <Text>💧 {pile.moisture}%</Text>
              </View>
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
  compostItem: {
    backgroundColor: 'rgba(51,65,85,0.3)',
    borderRadius: theme.getResponsiveValue(6, 8, 12),
    padding: theme.getResponsiveValue(12, 16, 20),
    marginBottom: theme.getResponsiveValue(8, 12, 16),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)',
  },
  compostHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  compostName: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textAccent,
  },
  compostStatus: {
    fontSize: theme.typography.fontSizes.m,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
  },
  lastChecked: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  compostMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  errorText: {
    color: theme.colors.textError,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    padding: theme.spacing.l,
  },
}); 