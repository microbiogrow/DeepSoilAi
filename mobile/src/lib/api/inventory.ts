/**
 * Compost materials inventory API client — mirrors the web frontend client.
 */

import { apiGet, apiPost, apiPatch, apiDelete, encodePathSegment } from './client';
import type {
  MaterialDefinition,
  InventoryLot,
  InventoryListResult,
  AddInventoryInput,
  InventorySettings,
  VolumeTemplate,
  BatchPlan,
  InventoryBatch,
  BatchPreviewResult,
  InventoryBuildResult,
} from '@/types';

export interface InventoryQuery {
  category?: string;
  effective_category?: string;
  readiness?: string;
  source?: string;
  location?: string;
  status?: string;
  search?: string;
  limit?: number;
}

// ── Material definitions ────────────────────────────────────────────────────

export async function fetchMaterialDefinitions(
  search?: string,
): Promise<MaterialDefinition[]> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  const data = await apiGet<{ definitions: MaterialDefinition[] }>(
    `inventory/definitions${qs}`,
  );
  return data.definitions ?? [];
}

export async function createMaterialDefinition(
  body: Omit<
    MaterialDefinition,
    'id' | 'user_id' | 'is_template' | 'created_at' | 'updated_at'
  >,
): Promise<MaterialDefinition> {
  const data = await apiPost<{ definition: MaterialDefinition }>(
    'inventory/definitions',
    body,
  );
  return data.definition;
}

// ── Settings / template ────────────────────────────────────────────────────

export async function fetchInventorySettings(): Promise<InventorySettings> {
  const data = await apiGet<{ settings: InventorySettings }>('inventory/settings');
  return data.settings;
}

export async function updateInventorySettings(
  patch: Partial<InventorySettings>,
): Promise<InventorySettings> {
  const data = await apiPatch<{ settings: InventorySettings }>(
    'inventory/settings',
    patch,
  );
  return data.settings;
}

export async function fetchVolumeTemplate(
  templateId?: string,
): Promise<VolumeTemplate> {
  const qs = templateId ? `?template_id=${encodeURIComponent(templateId)}` : '';
  const data = await apiGet<{ template: VolumeTemplate }>(
    `inventory/volume-template${qs}`,
  );
  return data.template;
}

// ── Inventory lots ─────────────────────────────────────────────────────────

export async function fetchInventory(
  query: InventoryQuery = {},
): Promise<InventoryListResult> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return apiGet<InventoryListResult>(`inventory${qs ? `?${qs}` : ''}`);
}

export async function fetchInventoryLot(lotId: string): Promise<InventoryLot> {
  const data = await apiGet<{ lot: InventoryLot }>(`inventory/${encodePathSegment(lotId)}`);
  return data.lot;
}

export async function addInventoryLot(
  input: AddInventoryInput,
): Promise<InventoryLot> {
  const data = await apiPost<{ lot: InventoryLot }>('inventory', input);
  return data.lot;
}

export interface UpdateInventoryLotInput {
  amount?: number;
  unit?: string;
  piece_count?: number | null;
  readiness?: string;
  status?: string;
  notes?: string | null;
  moisture_state?: string;
  location?: string | null;
}

export async function updateInventoryLot(
  lotId: string,
  patch: UpdateInventoryLotInput,
): Promise<InventoryLot> {
  const data = await apiPatch<{ lot: InventoryLot }>(`inventory/${encodePathSegment(lotId)}`, patch);
  return data.lot;
}

export async function deleteInventoryLot(lotId: string): Promise<void> {
  await apiDelete(`inventory/${encodePathSegment(lotId)}`);
}

// ── Readiness / batches ────────────────────────────────────────────────────

export async function fetchReadiness(targetBuckets?: number): Promise<BatchPlan> {
  const qs = targetBuckets ? `?target_buckets=${targetBuckets}` : '';
  const data = await apiGet<{ plan: BatchPlan }>(`inventory/readiness${qs}`);
  return data.plan;
}

export async function createBatchPreview(
  targetBuckets = 50,
  templateId?: string,
): Promise<BatchPreviewResult> {
  return apiPost<BatchPreviewResult>('inventory/batches/preview', {
    target_buckets: targetBuckets,
    template_id: templateId,
  });
}

export async function buildPileFromInventory(
  batchId: string,
  pileName: string,
  location: string,
  description?: string,
): Promise<InventoryBuildResult> {
  return apiPost<InventoryBuildResult>('inventory/batches', {
    batch_id: batchId,
    pile_name: pileName,
    location,
    description,
  });
}

export async function fetchBatches(limit = 50): Promise<InventoryBatch[]> {
  const data = await apiGet<{ batches: InventoryBatch[] }>(
    `inventory/batches?limit=${limit}`,
  );
  return data.batches ?? [];
}
