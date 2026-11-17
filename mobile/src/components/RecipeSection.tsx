/**
 * RecipeSection — shows the pile's linked cookbook recipe and ingredient list.
 */

import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { colors, spacing, typography } from '@/theme';
import type { CookbookRecipeDetail, CookbookRecipeIngredient } from '@/types';

interface RecipeSectionProps {
  recipe: CookbookRecipeDetail | null;
  isLoading: boolean;
  isRecipeComplete: boolean;
  onAddIngredient: () => void;
  onMarkComplete: () => void;
  isMarkingComplete: boolean;
}

export function RecipeSection({
  recipe,
  isLoading,
  isRecipeComplete,
  onAddIngredient,
  onMarkComplete,
  isMarkingComplete,
}: RecipeSectionProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Recipe</Text>

      {isLoading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : !recipe ? (
        <>
          <Text style={styles.body}>No recipe linked to this pile yet.</Text>
          <TouchableOpacity style={styles.button} onPress={onAddIngredient}>
            <Text style={styles.buttonText}>Add First Ingredient</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={styles.recipeName}>{recipe.recipe_name}</Text>
          <Text style={styles.meta}>
            {recipe.recipe_code} · {recipe.measurement_unit}
            {recipe.target_cn_ratio ? ` · Target C:N ${recipe.target_cn_ratio}` : ''}
          </Text>

          {recipe.cookbook_recipe_ingredients.length === 0 ? (
            <Text style={styles.body}>No ingredients recorded.</Text>
          ) : (
            <View style={styles.ingredientList}>
              {recipe.cookbook_recipe_ingredients.map((ing: CookbookRecipeIngredient) => (
                <View key={ing.id} style={styles.ingredientRow}>
                  <View style={styles.ingredientMain}>
                    <Text style={styles.ingredientName}>{ing.material_name}</Text>
                    <Text style={styles.ingredientCategory}>{ing.material_category}</Text>
                  </View>
                  <Text style={styles.ingredientAmount}>
                    {ing.amount} {ing.unit ?? ''}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.status}>
            {isRecipeComplete ? 'Recipe complete' : 'Recipe in progress'}
          </Text>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.button} onPress={onAddIngredient}>
              <Text style={styles.buttonText}>Add Ingredient</Text>
            </TouchableOpacity>
            {!isRecipeComplete && (
              <TouchableOpacity
                style={[styles.button, styles.completeButton]}
                onPress={onMarkComplete}
                disabled={isMarkingComplete}
              >
                {isMarkingComplete ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.buttonText}>Mark Recipe Complete</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    ...typography.label,
    color: colors.textSecondary,
    textTransform: 'none',
    letterSpacing: 0,
    marginBottom: spacing.sm,
  },
  body: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  recipeName: {
    ...typography.h3,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  ingredientList: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  ingredientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  ingredientMain: {
    flex: 1,
  },
  ingredientName: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '600',
  },
  ingredientCategory: {
    ...typography.caption,
    color: colors.textMuted,
  },
  ingredientAmount: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  status: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  button: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  completeButton: {
    backgroundColor: colors.secondary,
  },
  buttonText: {
    ...typography.bodySmall,
    color: colors.white,
    fontWeight: '600',
  },
});
