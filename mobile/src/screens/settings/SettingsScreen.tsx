import React, { useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { theme } from '../../theme';
import { generateDebugReport } from '../../utils/debug';
import Card from '../../components/common/Card';

// This function needs to be defined or imported. For now, let's create a placeholder.
const testBackendConnection = async () => {
  Alert.alert(
    'Backend Test',
    'This would normally test the backend connection.'
  );
};

export function SettingsScreen() {
  const [showDebug, setShowDebug] = useState(false);
  const [debugReport, setDebugReport] = useState('');

  const handleGenerateReport = () => {
    const report = generateDebugReport();
    setDebugReport(report);
    setShowDebug(true);
  };

  return (
    <ScrollView style={styles.screenContainer}>
      <Card>
        <Card.Title>App Settings</Card.Title>

        <TouchableOpacity style={styles.settingRow}>
          <Text style={styles.settingText}>👤 Account</Text>
          <Text style={styles.settingArrow}>〉</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.settingRow}>
          <Text style={styles.settingText}>🎨 Appearance</Text>
          <Text style={styles.settingArrow}>〉</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.settingRow}>
          <Text style={styles.settingText}>🔔 Notifications</Text>
          <Text style={styles.settingArrow}>〉</Text>
        </TouchableOpacity>
      </Card>

      <Card>
        <Card.Title>Diagnostics & Support</Card.Title>
        <TouchableOpacity style={styles.settingRow} onPress={testBackendConnection}>
          <Text style={styles.settingText}>⚡️ Test Backend Connection</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.settingRow} onPress={handleGenerateReport}>
          <Text style={styles.settingText}>🐞 Generate Debug Report</Text>
        </TouchableOpacity>
      </Card>

      {showDebug && (
        <View style={styles.debugContainer}>
          <Text style={styles.debugTitle}>Debug Report</Text>
          <Text style={styles.debugText}>{debugReport}</Text>
          <TouchableOpacity onPress={() => setShowDebug(false)}>
            <Text style={styles.debugClose}>Close</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.getResponsiveValue(theme.spacing.m, theme.spacing.l, theme.spacing.xl),
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.getResponsiveValue(12, 16, 20),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderPrimary,
  },
  settingText: {
    fontSize: theme.typography.fontSizes.l,
    color: theme.colors.textPrimary,
  },
  settingArrow: {
    fontSize: theme.typography.fontSizes.l,
    color: theme.colors.textSecondary,
  },
  debugContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#262626',
    borderRadius: 8,
    borderColor: '#404040',
    borderWidth: 1,
  },
  debugTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#a7f3d0',
    marginBottom: 10,
  },
  debugText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12,
    color: '#d4d4d4',
  },
  debugClose: {
    marginTop: 15,
    color: '#3b82f6',
    textAlign: 'center',
    fontSize: 16,
  },
}); 