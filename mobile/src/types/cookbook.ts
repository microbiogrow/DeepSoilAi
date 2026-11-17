/**
 * Cookbook types — mirrors DSAI_frontend/src/types/cookbook.ts.
 */

export type CookbookMaterialCategory = 'Hi-Nitrogen' | 'Greens' | 'Woody';

export interface CookbookRecipeIngredient {
  id: string;
  recipe_id: string;
  user_id: string | null;
  material_name: string;
  material_category: CookbookMaterialCategory;
  amount: number;
  unit: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CookbookRecipe {
  id: string;
  user_id: string | null;
  recipe_name: string;
  recipe_code: string;
  description: string | null;
  target_cn_ratio: number | null;
  measurement_unit: string;
  season_tag: string[];
  parent_recipe_id: string | null;
  fingerprint: string | null;
  is_archived: boolean;
  is_template: boolean;
  run_count: number;
  last_run_at: string | null;
  avg_peak_temp_f: number | null;
  avg_days_to_finished: number | null;
  avg_total_turns: number | null;
  success_rate: number | null;
  created_at: string;
  updated_at: string;
}

export interface PileBuildSummary {
  id: string;
  pile_id: string;
  build_name?: string | null;
  started_at: string;
  completed_at: string | null;
  outcome_peak_temp_f: number | null;
  outcome_days_to_finish: number | null;
  outcome_total_turns: number | null;
  weather_snapshot?: WeatherSnapshot | null;
}

export interface WeatherSnapshot {
  temp_f?: number | null;
  humidity?: number | null;
  conditions?: string | null;
  captured_at?: string | null;
}

export interface CookbookRecipeDetail extends CookbookRecipe {
  cookbook_recipe_ingredients: CookbookRecipeIngredient[];
  pile_builds: PileBuildSummary[];
}

export interface PileBuildWithRecipe extends PileBuildSummary {
  cookbook_recipe_id: string | null;
  cookbook_recipes: {
    id: string;
    recipe_name: string;
    recipe_code: string;
    description: string | null;
  } | null;
}

export interface CreateCookbookRecipeIngredientPayload {
  material_name: string;
  material_category: CookbookMaterialCategory;
  amount: number;
  unit?: string | null;
  notes?: string | null;
}

export interface CreateCookbookRecipePayload {
  recipe_name: string;
  measurement_unit: string;
  description?: string | null;
  target_cn_ratio?: number | null;
  season_tag?: string[];
  ingredients: CreateCookbookRecipeIngredientPayload[];
}

export interface UpdateCookbookRecipePayload {
  recipe_name?: string;
  description?: string | null;
  measurement_unit?: string;
  target_cn_ratio?: number | null;
  season_tag?: string[];
  ingredients?: CreateCookbookRecipeIngredientPayload[];
  is_archived?: boolean;
}

export type CookbookSort = 'last_run' | 'success_rate' | 'run_count' | 'updated';

export interface SimilarRecipeSummary {
  id: string;
  recipe_name: string;
  recipe_code: string;
  run_count: number;
  success_rate: number | null;
}

export interface CookbookListParams {
  search?: string;
  season_tag?: string;
  include_archived?: boolean;
  sort?: CookbookSort;
  limit?: number;
}
