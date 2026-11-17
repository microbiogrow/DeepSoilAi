/**
 * React Query hooks for compost piles.
 * Mirrors the patterns from DSAI_frontend and v1's useCompostPiles.ts.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  pilesApi,
  cookbookApi,
  queryKeys,
} from '@/lib/api';
import type {
  PileDetails,
  PileStage,
  CookbookRecipeDetail,
  CreatePilePayload,
  UpdatePilePayload,
  TemperatureReading,
  LogTemperaturePayload,
  FetchTemperatureParams,
  MoistureReading,
  LogMoisturePayload,
  FetchMoistureReadingsParams,
  CompostTurn,
  LogTurnPayload,
  LogBuildoutPayload,
} from '@/types';

// ── Pile List ───────────────────────────────────────────────────────────────

export function usePileList() {
  return useQuery({
    queryKey: queryKeys.piles.list(),
    queryFn: pilesApi.fetchUserPilesList,
    staleTime: 1000 * 60 * 2, // 2 min
  });
}

// ── Pile Detail ─────────────────────────────────────────────────────────────

export function usePileDetail(pileId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.piles.detail(pileId!),
    queryFn: () => pilesApi.fetchPileDetail(pileId!),
    enabled: !!pileId,
    staleTime: 1000 * 60, // 1 min
  });
}

export function usePileRecipe(pileId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.piles.recipe(pileId!),
    queryFn: async (): Promise<CookbookRecipeDetail | null> => {
      if (!pileId) return null;
      const build = await cookbookApi.fetchBuildByPile(pileId);
      if (!build?.cookbook_recipe_id) return null;
      return cookbookApi.fetchCookbookRecipeDetail(build.cookbook_recipe_id);
    },
    enabled: !!pileId,
    staleTime: 1000 * 60,
  });
}

// ── Create Pile ─────────────────────────────────────────────────────────────

export function useCreatePile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePilePayload) => pilesApi.createPile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.all });
    },
  });
}

// ── Update Pile ─────────────────────────────────────────────────────────────

export function useUpdatePile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & UpdatePilePayload) =>
      pilesApi.updatePile(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}

export function useUpdatePileStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: PileStage }) =>
      pilesApi.updatePileStage(id, stage),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}

// ── Delete Pile ─────────────────────────────────────────────────────────────

export function useMarkRecipeComplete() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => pilesApi.markRecipeComplete(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.recipe(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}

export function useActivatePile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => pilesApi.activatePile(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.recipe(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}

export function useLogBuildout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & LogBuildoutPayload) =>
      pilesApi.logBuildout(id, payload.buildout_date),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}

export function useDeletePile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => pilesApi.deletePile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.all });
    },
  });
}

// ── Temperature ─────────────────────────────────────────────────────────────

export function useTemperatureReadings(
  pileId: string | undefined,
  params?: FetchTemperatureParams,
) {
  return useQuery({
    queryKey: queryKeys.piles.temperatures(pileId!),
    queryFn: () => pilesApi.fetchTemperatureReadings(pileId!, params),
    enabled: !!pileId,
  });
}

export function useLogTemperature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pileId, ...payload }: { pileId: string } & LogTemperaturePayload) =>
      pilesApi.logTemperature(pileId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.temperatures(variables.pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.pileId) });
    },
  });
}

// ── Moisture ────────────────────────────────────────────────────────────────

export function useMoistureReadings(
  pileId: string | undefined,
  params?: FetchMoistureReadingsParams,
) {
  return useQuery({
    queryKey: queryKeys.piles.moisture(pileId!),
    queryFn: () => pilesApi.fetchMoistureReadings(pileId!, params),
    enabled: !!pileId,
  });
}

export function useLogMoisture() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pileId, ...payload }: { pileId: string } & LogMoisturePayload) =>
      pilesApi.logMoisture(pileId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.moisture(variables.pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.pileId) });
    },
  });
}

// ── Turns ───────────────────────────────────────────────────────────────────

export function useTurns(pileId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.piles.turns(pileId!),
    queryFn: () => pilesApi.fetchTurns(pileId!),
    enabled: !!pileId,
  });
}

export function useLogTurn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pileId, ...payload }: { pileId: string } & LogTurnPayload) =>
      pilesApi.logTurn(pileId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.turns(variables.pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.detail(variables.pileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.list() });
    },
  });
}
