/**
 * AddIngredientModal — add or merge a compost ingredient into the pile recipe.
 * Uses the cookbook API; never writes directly to Supabase.
 */

import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { colors, spacing, typography } from '@/theme';
import { cookbookApi, pilesApi, queryKeys } from '@/lib/api';
import type {
  CookbookMaterialCategory,
  CookbookRecipeDetail,
  CookbookRecipeIngredient,
} from '@/types';

interface AddIngredientModalProps {
  pileId: string;
  recipe: CookbookRecipeDetail | null;
  onClose: () => void;
  onSaved: () => void;
}

const CATEGORIES: CookbookMaterialCategory[] = ['Hi-Nitrogen', 'Greens', 'Woody'];

export function AddIngredientModal({
  pileId,
  recipe,
  onClose,
  onSaved,
}: AddIngredientModalProps) {
  const queryClient = useQueryClient();

  const [materialName, setMaterialName] = useState('');
  const [category, setCategory] = useState<CookbookMaterialCategory>('Greens');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState(recipe?.measurement_unit ?? 'lbs');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingIngredients = recipe?.cookbook_recipe_ingredients ?? [];

  const handleSubmit = async () => {
    const trimmedName = materialName.trim();
    const trimmedAmount = amount.trim();
    const parsedAmount = Number(trimmedAmount);

    setError(null);

    if (!trimmedName) {
      setError('Material name is required.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be a positive number.');
      return;
    }

    setIsSubmitting(true);

    try {
      const newIngredient = {
        material_name: trimmedName,
        material_category: category,
        amount: parsedAmount,
        unit: unit.trim() || null,
        notes: notes.trim() || null,
      };

      if (recipe) {
        const mergedIngredients = existingIngredients.map(
          (ing: CookbookRecipeIngredient) => ({
            material_name: ing.material_name,
            material_category: ing.material_category,
            amount: ing.amount,
            unit: ing.unit,
            notes: ing.notes,
          }),
        );
        mergedIngredients.push(newIngredient);

        await cookbookApi.updateCookbookRecipe(recipe.id, {
          measurement_unit: unit.trim() || recipe.measurement_unit,
          ingredients: mergedIngredients,
        });
      } else {
        const created = await cookbookApi.createCookbookRecipe({
          recipe_name: 'Pile Recipe',
          measurement_unit: unit.trim() || 'lbs',
          ingredients: [newIngredient],
          season_tag: [],
        });

        await cookbookApi.buildFromRecipe(created.id, pileId);
        await pilesApi.updatePileStage(pileId, 'Prep');
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.piles.recipe(pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });

      onSaved();
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add ingredient';
      setError(message);
      Alert.alert('Error', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{recipe ? 'Add Ingredient' : 'Start Recipe'}</Text>
            <Text style={styles.subtitle}>
              {recipe
                ? 'This ingredient will be merged into the existing recipe.'
                : 'This creates the pile recipe and links it to the pile.'}
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Material Name *</Text>
              <TextInput
                style={styles.input}
                value={materialName}
                onChangeText={setMaterialName}
                placeholder="e.g., Grass clippings"
                placeholderTextColor={colors.textMuted}
                editable={!isSubmitting}
                maxLength={100}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Category *</Text>
              <View style={styles.categoryRow}>
                {CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryButton,
                      category === cat && styles.categoryButtonActive,
                    ]}
                    onPress={() => setCategory(cat)}
                    disabled={isSubmitting}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        category === cat && styles.categoryTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Amount *</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                placeholder="e.g., 50"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                editable={!isSubmitting}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Unit</Text>
              <TextInput
                style={styles.input}
                value={unit}
                onChangeText={setUnit}
                placeholder="lbs"
                placeholderTextColor={colors.textMuted}
                editable={!isSubmitting}
                maxLength={30}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional note"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                editable={!isSubmitting}
                maxLength={500}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={isSubmitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, isSubmitting && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.saveText}>
                    {recipe ? 'Add Ingredient' : 'Create Recipe'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.black + '55',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '85%',
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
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
    minHeight: 60,
    paddingTop: spacing.sm + 4,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  categoryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  categoryButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: colors.white,
  },
  error: {
    ...typography.bodySmall,
    color: colors.error,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  cancelText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    ...typography.body,
    color: colors.white,
    fontWeight: '600',
  },
});
