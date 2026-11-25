/**
 * React Query hooks for the compost materials inventory.
 * Mirrors the patterns in usePiles.ts / useGarden.ts.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { inventoryApi, queryKeys } from '@/lib/api';
import type {
  AddInventoryInput,
  InventoryLot,
  InventorySettings,
  BatchPlan,
  BatchPreviewResult,
  InventoryBatch,
  InventoryBuildResult,
  InventoryQuery,
} from '@/types';

// ── Inventory list ────────────────────────────────────────────────────────

export function useInventoryList(params: InventoryQuery = {}) {
  return useQuery({
    queryKey: queryKeys.inventory.list({ ...params }),
    queryFn: () => inventoryApi.fetchInventory(params),
    staleTime: 1000 * 60,
  });
}

export function useInventoryLot(lotId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.inventory.detail(lotId!),
    queryFn: () => inventoryApi.fetchInventoryLot(lotId!),
    enabled: !!lotId,
    staleTime: 1000 * 60,
  });
}

// ── Mutations ─────────────────────────────────────────────────────────────

export function useAddInventoryLot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddInventoryInput) => inventoryApi.addInventoryLot(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}

export function useUpdateInventoryLot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<AddInventoryInput> }) =>
      inventoryApi.updateInventoryLot(id, patch),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}

export function useDeleteInventoryLot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inventoryApi.deleteInventoryLot(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.detail(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}

// ── Settings / definitions / template ────────────────────────────────────

export function useInventorySettings() {
  return useQuery({
    queryKey: queryKeys.inventory.settings(),
    queryFn: inventoryApi.fetchInventorySettings,
    staleTime: 1000 * 60 * 2,
  });
}

export function useUpdateInventorySettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<InventorySettings>) =>
      inventoryApi.updateInventorySettings(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.settings() });
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
    },
  });
}

export function useMaterialDefinitions(search?: string) {
  return useQuery({
    queryKey: queryKeys.inventory.definitions(search),
    queryFn: () => inventoryApi.fetchMaterialDefinitions(search),
    staleTime: 1000 * 60 * 5,
  });
}

// ── Readiness / batches ───────────────────────────────────────────────────

export function useInventoryReadiness(targetBuckets?: number) {
  return useQuery({
    queryKey: queryKeys.inventory.readiness(targetBuckets),
    queryFn: () => inventoryApi.fetchReadiness(targetBuckets),
    staleTime: 1000 * 30,
  });
}

export function usePreviewBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ targetBuckets = 50, templateId }: { targetBuckets?: number; templateId?: string }) =>
      inventoryApi.createBatchPreview(targetBuckets, templateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.batches() });
    },
  });
}

export function useBuildBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      batchId,
      pileName,
      location,
      description,
    }: { batchId: string; pileName: string; location: string; description?: string }) =>
      inventoryApi.buildPileFromInventory(batchId, pileName, location, description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.piles.all });
    },
  });
}

export function useInventoryBatches(limit = 50) {
  return useQuery({
    queryKey: queryKeys.inventory.batches(),
    queryFn: () => inventoryApi.fetchBatches(limit),
    staleTime: 1000 * 60,
  });
}
