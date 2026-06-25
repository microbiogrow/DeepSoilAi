/**
 * Cookbook API client — mirrors DSAI_frontend/src/lib/api/cookbook.ts pattern.
 */

import { apiGet } from './client';
import type { CookbookRecipe, CookbookRecipeDetail, CookbookListParams } from '@/types';

export async function fetchCookbookRecipes(params: CookbookListParams = {}): Promise<CookbookRecipe[]> {
  const search = new URLSearchParams();
  if (params.search) search.set('search', params.search);
  if (params.season_tag) search.set('season_tag', params.season_tag);
  if (params.include_archived) search.set('include_archived', String(params.include_archived));
  if (params.sort) search.set('sort', params.sort);
  if (params.limit) search.set('limit', String(params.limit));

  const qs = search.toString();
  const data = await apiGet<unknown>(`cookbook${qs ? `?${qs}` : ''}`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as CookbookRecipe[];
}

export async function fetchCookbookRecipeDetail(recipeId: string): Promise<CookbookRecipeDetail> {
  return apiGet<CookbookRecipeDetail>(`cookbook/${recipeId}`);
}
