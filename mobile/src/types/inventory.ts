/**
 * Compost materials inventory types — mirrors DSAI_Frontend/src/types/inventory.ts
 * and the backend API responses (snake_case).
 */

export type InventoryCategory = 'Hi-Nitrogen' | 'Greens' | 'Woody';

export type InventoryMoisture = 'wet' | 'fresh' | 'dry' | 'very_dry';

export type InventoryReadiness = 'needs_dry_down' | 'ready' | 'processed';

export type InventorySource = 'kitchen' | 'garden' | 'farm' | 'purchased' | 'other';

export type InventoryStatus = 'available' | 'reserved' | 'consumed' | 'discarded';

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

export interface MaterialDefinition {
  id: string;
  user_id: string | null;
  material_name: string;
  material_category: InventoryCategory;
  cn_ratio: number | null;
  description: string | null;
  default_unit: string;
  density_kg_per_m3: number | null;
  volume_per_piece_m3: number | null;
  piece_label: string | null;
  confidence: number | null;
  is_template: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryLot {
  id: string;
  user_id: string;
  material_definition_id: string | null;
  material_name: string;
  material_category: InventoryCategory;
  cn_ratio: number | null;
  amount: number;
  unit: string;
  piece_count: number | null;
  volume_m3: number | null;
  bucket_equiv: number | null;
  mass_kg: number | null;
  mass_is_estimate: boolean;
  density_used: number | null;
  piece_volume_m3: number | null;
  effective_category: string;
  effective_weight: number;
  moisture_state: InventoryMoisture;
  readiness: InventoryReadiness;
  source: InventorySource | null;
  location: string | null;
  facility_id: string | null;
  collected_at: string | null;
  notes: string | null;
  photo_url: string | null;
  status: InventoryStatus;
  created_at: string;
  updated_at: string;
}

export interface InventoryTotals {
  buckets: number;
  byCategory: Record<string, number>;
}

export interface InventoryListResult {
  lots: InventoryLot[];
  totals: InventoryTotals;
}

export interface AddInventoryInput {
  material_name: string;
  material_category: InventoryCategory;
  amount: number;
  unit: string;
  piece_count?: number | null;
  material_definition_id?: string | null;
  cn_ratio?: number | null;
  moisture_state?: InventoryMoisture;
  readiness?: InventoryReadiness;
  source?: InventorySource | null;
  location?: string | null;
  facility_id?: string | null;
  collected_at?: string | null;
  notes?: string | null;
  photo_url?: string | null;
}

export interface InventorySettings {
  user_id: string;
  bucket_size_gal: number;
  target_bucket_count: number;
  min_batch_buckets: number;
  guideline_hi_n_per_10: number;
  guideline_green_per_10: number;
  guideline_woody_per_10: number;
  preferred_unit: string;
  auto_build_enabled: boolean;
  include_needs_dry_down: boolean;
}

export interface VolumeTemplate {
  id: string;
  user_id: string | null;
  template_name: string;
  template_code: string | null;
  bucket_size_gal: number;
  target_bucket_count: number;
  guideline_hi_n_per_10: number;
  guideline_green_per_10: number;
  guideline_woody_per_10: number;
  target_cn_ratio: number;
  season_tag: string[];
  description: string | null;
  is_template: boolean;
}

export interface PlannedLine {
  inventoryId: string;
  materialName: string;
  category: InventoryCategory;
  effectiveCategory: InventoryCategory;
  inputAmount: number;
  inputUnit: string;
  pieceCount: number | null;
  bucketEquiv: number;
  massKg: number | null;
  massIsEstimate: boolean;
  cnRatio: number;
}

export type BatchPlanStatus =
  | 'ready'
  | 'ready_with_warnings'
  | 'insufficient'
  | 'composition_warning';

export interface BatchPlan {
  targetBuckets: number;
  bucketSizeGal: number;
  availableBuckets: number;
  totalBucketsUsed: number;
  hiNBuckets: number;
  greenBuckets: number;
  woodyBuckets: number;
  blendedCnRatio: number;
  status: BatchPlanStatus;
  warnings: string[];
  guideline: { hiN: number; green: number; woody: number };
  adjusted: { hiN: number; green: number; woody: number };
  deviation: { hiN: number; green: number; woody: number };
  allocation: PlannedLine[];
}

export interface InventoryBatch {
  id: string;
  user_id: string;
  pile_id: string | null;
  build_id: string | null;
  recipe_id: string | null;
  template_id: string | null;
  bucket_size_gal: number;
  target_buckets: number;
  total_bucket_equiv: number | null;
  hi_n_buckets: number | null;
  green_buckets: number | null;
  woody_buckets: number | null;
  blended_cn_ratio: number | null;
  baseline_allocation: unknown;
  actual_allocation: unknown;
  deviation: unknown;
  hot_green_weight: number | null;
  cool_green_weight: number | null;
  ambient_temp_f: number | null;
  weather_snapshot: unknown;
  outcome_peak_temp_f: number | null;
  outcome_days_to_finish: number | null;
  outcome_total_turns: number | null;
  outcome_success_rate: number | null;
  outcome_recorded_at: string | null;
  status: 'proposed' | 'built' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface BatchPreviewResult {
  batch: InventoryBatch;
  plan: BatchPlan;
}

export interface InventoryBuildResult {
  pile: { id: string; name: string; current_stage: string } & Record<string, unknown>;
  build: Record<string, unknown>;
  batch: InventoryBatch;
}
