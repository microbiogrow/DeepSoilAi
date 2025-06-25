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
import { useSoilHistory } from '../../hooks/useSoilHistory';
import UniversalCameraScreen from '../../components/camera/UniversalCameraScreen';
import { SoilAnalysisHistory } from '../../services/api/soilService';
import Card from '../../components/common/Card';

export function SoilScreen() {
  const [showCamera, setShowCamera] = useState(false);
  const { data: samples = [], isLoading, error } = useSoilHistory();

  const handleImageCaptured = (imageUri: string) => {
    console.log('Image captured:', imageUri);
    // This part would be replaced by a mutation in a real app
    const newSample: SoilAnalysisHistory = {
      id: Date.now().toString(),
      location: 'New Sample',
      date: new Date().toISOString().split('T')[0],
      pH: 0,
      nitrogen: 'Analyzing...',
      phosphorus: 'Analyzing...',
      potassium: 'Analyzing...',
      imageUri: imageUri,
    };
    // To update the UI instantly, you'd use the `onSuccess` callback
    // of a `useMutation` hook from React Query. For now, we'll just log it.
    console.log('Would be adding new sample:', newSample);
  };

  if (showCamera) {
    return (
      <UniversalCameraScreen
        mode="soil"
        onImageCaptured={(imageUri, mode) => handleImageCaptured(imageUri)}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <ScrollView style={styles.screenContainer}>
      {/* Quick Actions */}
      <Card>
        <Card.Title>Quick Actions</Card.Title>
        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowCamera(true)}
          >
            <Text style={styles.actionIcon}>📷</Text>
            <Text style={styles.actionText}>Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🔬</Text>
            <Text style={styles.actionText}>New Analysis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>📊</Text>
            <Text style={styles.actionText}>View Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🎯</Text>
            <Text style={styles.actionText}>Recommendations</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Recent Samples */}
      <Card>
        <Card.Title>Recent Samples</Card.Title>
        {isLoading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : error ? (
          <Text style={styles.errorText}>{error instanceof Error ? error.message : 'An unknown error occurred'}</Text>
        ) : samples.length === 0 ? (
          <Card.Text>No soil samples found. Take a photo to start your first analysis!</Card.Text>
        ) : (
          samples.map((sample) => (
            <View key={sample.id} style={styles.sampleItem}>
              <View style={styles.sampleHeader}>
                <Text style={styles.sampleLocation}>{sample.location}</Text>
                <Text style={styles.sampleDate}>{sample.date}</Text>
              </View>
              <View style={styles.sampleMetrics}>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>pH</Text>
                  <Text style={styles.metricValue}>{sample.pH || 'N/A'}</Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>N</Text>
                  <Text style={[styles.metricValue, { 
                    color: sample.nitrogen === 'High' ? theme.colors.success : 
                           sample.nitrogen === 'Medium' ? theme.colors.warning : 
                           sample.nitrogen === 'Analyzing...' ? theme.colors.textSecondary : theme.colors.error 
                  }]}>
                    {sample.nitrogen}
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>P</Text>
                  <Text style={[styles.metricValue, { 
                    color: sample.phosphorus === 'High' ? theme.colors.success : 
                           sample.phosphorus === 'Medium' ? theme.colors.warning : 
                           sample.phosphorus === 'Analyzing...' ? theme.colors.textSecondary : theme.colors.error
                  }]}>
                    {sample.phosphorus}
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>K</Text>
                  <Text style={[styles.metricValue, { 
                    color: sample.potassium === 'High' ? theme.colors.success : 
                           sample.potassium === 'Medium' ? theme.colors.warning : 
                           sample.potassium === 'Analyzing...' ? theme.colors.textSecondary : theme.colors.error
                  }]}>
                    {sample.potassium}
                  </Text>
                </View>
              </View>
            </View>
          ))
        )}
      </Card>

      {/* Analysis Tips */}
      <Card>
        <Card.Title>💡 Analysis Tips</Card.Title>
        <Text style={styles.tipText}>
          • Take photos in good lighting{'\n'}
          • Collect samples from multiple spots{'\n'}
          • Test soil when slightly moist{'\n'}
          • Compare results over time
        </Text>
      </Card>

      <View style={styles.successMessage}>
        <Text style={styles.successText}>✅ Camera integration is now active!</Text>
        <Text style={styles.successSubtext}>Tap "Take Photo" to analyze soil samples</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.getResponsiveValue(8, 12, 16),
    justifyContent: 'space-between',
  },
  actionButton: {
    backgroundColor: theme.palette.slateTransparentLight,
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    alignItems: 'center',
    justifyContent: 'center',
    width: '48%',
    minHeight: theme.getResponsiveValue(70, 80, 90),
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
  },
  actionIcon: {
    fontSize: theme.getResponsiveValue(20, 24, 28),
    marginBottom: theme.getResponsiveValue(theme.spacing.xs, theme.spacing.s, theme.spacing.m),
    textShadowColor: theme.colors.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  actionText: {
    fontSize: theme.typography.fontSizes.s,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  sampleItem: {
    backgroundColor: 'rgba(51,65,85,0.3)',
    borderRadius: theme.getResponsiveValue(6, 8, 12),
    padding: theme.getResponsiveValue(12, 16, 20),
    marginBottom: theme.getResponsiveValue(8, 12, 16),
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.1)',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sampleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.getResponsiveValue(6, 8, 12),
  },
  sampleLocation: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textAccent,
    marginBottom: theme.getResponsiveValue(8, 12, 16),
    textShadowColor: theme.colors.textAccent,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 2,
  },
  sampleDate: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
  },
  sampleMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.getResponsiveValue(8, 12, 16),
    gap: theme.getResponsiveValue(4, 8, 12),
  },
  metric: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: theme.getResponsiveValue(4, 8, 12),
  },
  metricLabel: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
    marginBottom: theme.getResponsiveValue(2, 4, 6),
    fontWeight: theme.typography.fontWeights.normal as '500',
    textAlign: 'center',
  },
  metricValue: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.bold as '700',
    textAlign: 'center',
    textShadowColor: theme.colors.success,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 3,
  },
  tipText: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.textPrimary,
    lineHeight: 22,
  },
  successMessage: {
    backgroundColor: '#10b9811a',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.3)',
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  successText: {
    fontSize: theme.typography.fontSizes.l,
    fontWeight: theme.typography.fontWeights.semiBold as '600',
    color: theme.colors.success,
    marginBottom: theme.spacing.xs,
    textShadowColor: theme.colors.success,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  successSubtext: {
    fontSize: theme.typography.fontSizes.m,
    color: theme.colors.successLight,
    textAlign: 'center',
  },
  errorText: {
    color: theme.colors.textError,
    fontSize: theme.typography.fontSizes.m,
    textAlign: 'center',
    padding: theme.spacing.l,
  },
}); 