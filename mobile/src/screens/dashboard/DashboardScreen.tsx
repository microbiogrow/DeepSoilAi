import React from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { theme } from '../../theme';
import Card from '../../components/common/Card';

export function DashboardScreen() {
  return (
    <ScrollView style={styles.screenContainer}>
      {/* Welcome Section */}
      <Card>
        <Card.Title>Welcome back! 🚀</Card.Title>
        <Card.Text>
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </Card.Text>
      </Card>

      {/* Metrics Grid */}
      <Card>
        <Card.Title>📊 Your Overview</Card.Title>
        <View style={styles.actionGrid}>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>24</Text>
            <Text style={styles.dashboardMetricLabel}>Soil Samples</Text>
            <Text style={styles.actionIcon}>🔬</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>3</Text>
            <Text style={styles.dashboardMetricLabel}>Compost Piles</Text>
            <Text style={styles.actionIcon}>♻️</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>18</Text>
            <Text style={styles.dashboardMetricLabel}>Plants Tracked</Text>
            <Text style={styles.actionIcon}>🌿</Text>
          </View>
          <View style={styles.dashboardMetric}>
            <Text style={styles.dashboardMetricValue}>5</Text>
            <Text style={styles.dashboardMetricLabel}>Recent Analyses</Text>
            <Text style={styles.actionIcon}>📊</Text>
          </View>
        </View>
      </Card>

      {/* Quick Actions */}
      <Card>
        <Card.Title>⚡ Quick Actions</Card.Title>
        <View style={styles.actionGrid}>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>��</Text>
            <Text style={styles.actionText}>Analyze Soil</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>🌿</Text>
            <Text style={styles.actionText}>Add Plant</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>♻️</Text>
            <Text style={styles.actionText}>Check Compost</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionIcon}>📊</Text>
            <Text style={styles.actionText}>View Reports</Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Coming Soon Features */}
      <View style={styles.successMessage}>
        <Text style={styles.successText}>🚀 Enhanced Dashboard Coming Soon</Text>
        <Text style={styles.successSubtext}>
          Real-time soil data, AI analysis results, and comprehensive plant
          management tools.
        </Text>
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
  dashboardMetric: {
    backgroundColor: 'rgba(51,65,85,0.4)',
    borderRadius: theme.getResponsiveValue(theme.radius.m, theme.radius.l, theme.radius.xl),
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.borderPrimary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    minHeight: theme.getResponsiveValue(80, 100, 120),
    justifyContent: 'center',
    width: '48%',
    marginBottom: theme.getResponsiveValue(theme.spacing.s, theme.spacing.m, theme.spacing.l),
  },
  dashboardMetricValue: {
    fontSize: theme.getResponsiveValue(20, 24, 28),
    fontWeight: theme.typography.fontWeights.bold as '700',
    color: theme.colors.success,
    marginBottom: theme.getResponsiveValue(2, 4, 6),
    textShadowColor: theme.colors.success,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  dashboardMetricLabel: {
    fontSize: theme.typography.fontSizes.s,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    fontWeight: theme.typography.fontWeights.normal as '500',
    lineHeight: theme.getResponsiveValue(14, 16, 18),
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
}); 