import React from 'react';
import {
  ScrollView,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { theme } from '../../theme';
import { useCompostPiles, useCreateCompostPile } from '../../hooks/useCompostPiles';
import { CompostPile } from '../../types';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

export function CompostScreen({ navigation }: any) {
  const { data: piles = [], isLoading, error } = useCompostPiles();
  const { mutate: createCompostPile } = useCreateCompostPile();

  const handleAddPile = () => {
    // In a real app, this would open a form.
    // For now, we create a pile with some default data.
    createCompostPile({
      name: 'New Compost Pile',
      location: { latitude: 0, longitude: 0 },
      status: 'active',
      size: { length: 1, width: 1, height: 1, volume: 1, unit: 'metric' },
      ingredients: [],
      readings: [],
      images: [],
      notes: [],
      startDate: new Date().toISOString(),
    });
  };

  return (
    <ScrollView style={styles.screenContainer}>
      <Card>
        <Card.Title>Compost Management</Card.Title>
        <Button
          title="Add New Pile"
          onPress={handleAddPile}
          icon={<Text>♻️</Text>}
        />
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
          piles.map((pile: CompostPile) => (
            <TouchableOpacity key={pile.id} onPress={() => navigation.navigate('CompostDetail', { pileId: pile.id })}>
              <View style={styles.compostItem}>
                <View style={styles.compostHeader}>
                  <Text style={styles.compostName}>{pile.name}</Text>
                  <Text
                    style={[
                      styles.compostStatus,
                      {
                        color:
                          pile.status === 'active'
                            ? theme.colors.success
                            : pile.status === 'curing'
                            ? theme.colors.warning
                            : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {pile.status}
                  </Text>
                </View>
                <Text style={styles.lastChecked}>Started: {new Date(pile.startDate).toLocaleDateString()}</Text>
              </View>
            </TouchableOpacity>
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