/**
 * Xylo AI chat screen.
 */

import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export default function XyloChatScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Xylo AI</Text>
        <Text style={styles.emptyBody}>AI-powered soil & composting assistant coming soon.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  empty: {
    alignItems: 'center',
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textSecondary,
  },
  emptyBody: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});
