/**
 * Create pile form screen — modal overlay.
 */

import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/theme';
import { useCreatePile } from '@/hooks/usePiles';

export default function CreatePileScreen() {
  const router = useRouter();
  const createPile = useCreatePile();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const trimmedLocation = location.trim();

    if (!trimmedName) {
      Alert.alert('Required', 'Please enter a name for your pile.');
      return;
    }
    if (!trimmedLocation) {
      Alert.alert('Required', 'Please enter a location for your pile.');
      return;
    }

    createPile.mutate(
      {
        pileName: trimmedName,
        description: description.trim() || null,
        location: trimmedLocation,
      },
      {
        onSuccess: (pile) => {
          router.replace(`/(tabs)/compost/${pile.id}`);
        },
        onError: (err) => {
          Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create pile');
        },
      },
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Create a new compost pile</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Name *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g., Backyard Pile #1"
            placeholderTextColor={colors.textMuted}
            autoFocus
            editable={!createPile.isPending}
            maxLength={100}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="What's in this pile? Any special notes?"
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            editable={!createPile.isPending}
            maxLength={500}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Location *</Text>
          <TextInput
            style={styles.input}
            value={location}
            onChangeText={setLocation}
            placeholder="e.g., Northwest corner of garden"
            placeholderTextColor={colors.textMuted}
            editable={!createPile.isPending}
            maxLength={200}
          />
        </View>

        <TouchableOpacity
          style={[styles.button, createPile.isPending && styles.buttonDisabled]}
          onPress={handleCreate}
          disabled={createPile.isPending}
        >
          {createPile.isPending ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>Create Pile</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  heading: {
    ...typography.h2,
    color: colors.text,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
    textTransform: 'none',
    letterSpacing: 0,
  },
  input: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    color: colors.text,
  },
  textArea: {
    minHeight: 80,
    paddingTop: spacing.sm + 4,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
});
