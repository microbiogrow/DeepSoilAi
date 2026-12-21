/**
 * Cookbook API client — mirrors DSAI_frontend/src/lib/api/cookbook.ts pattern.
 */

import { apiGet, apiPost, apiPatch, encodePathSegment } from './client';
import type {
  CookbookRecipe,
  CookbookRecipeDetail,
  CookbookListParams,
  CreateCookbookRecipePayload,
  UpdateCookbookRecipePayload,
  PileBuildWithRecipe,
} from '@/types';

export async function fetchCookbookRecipes(params: CookbookListParams = {}): Promise<CookbookRecipe[]> {
  const search = new URLSearchParams();
  if (params.search) search.set('search', params.search);
  if (params.season_tag) search.set('season_tag', params.season_tag);
  if (params.include_archived) search.set('include_archived', String(params.include_archived));
  if (params.sort) search.set('sort', params.sort);
  if (params.limit) search.set('limit', String(params.limit));

  const qs = search.toString();
  const data = await apiGet<{ recipes: CookbookRecipe[] }>(
    `cookbook${qs ? `?${qs}` : ''}`,
  );
  return data.recipes ?? [];
}

export async function fetchCookbookRecipeDetail(recipeId: string): Promise<CookbookRecipeDetail> {
  const data = await apiGet<{ recipe: CookbookRecipeDetail }>(`cookbook/${encodePathSegment(recipeId)}`);
  return data.recipe;
}

export async function fetchBuildByPile(pileId: string): Promise<PileBuildWithRecipe | null> {
  const data = await apiGet<{ build: PileBuildWithRecipe | null }>(
    `cookbook/builds/by-pile/${encodePathSegment(pileId)}`,
  );
  return data.build ?? null;
}

export async function createCookbookRecipe(
  payload: CreateCookbookRecipePayload,
): Promise<CookbookRecipe> {
  const data = await apiPost<{ recipe: CookbookRecipe }>('cookbook', payload);
  return data.recipe;
}

export async function updateCookbookRecipe(
  recipeId: string,
  payload: UpdateCookbookRecipePayload,
): Promise<CookbookRecipeDetail> {
  const data = await apiPatch<{ recipe: CookbookRecipeDetail }>(
    `cookbook/${encodePathSegment(recipeId)}`,
    payload,
  );
  return data.recipe;
}

export async function buildFromRecipe(recipeId: string, pileId: string): Promise<void> {
  await apiPost<{ build: unknown }>(`cookbook/${encodePathSegment(recipeId)}/build`, {
    pile_id: pileId,
  });
}
