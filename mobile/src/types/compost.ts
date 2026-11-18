/**
 * Compost pile types — mirrors DSAI_frontend/src/types/compost.ts.
 * Uses snake_case to align with backend API responses.
 */

export type PileStage =
  | 'New'
  | 'Prep'
  | 'Active'
  | 'Thermophilic'
  | 'Mesophilic'
  | 'Maturation'
  | 'Finished';

export const PILE_STAGE_LABELS: Record<PileStage, string> = {
  New: 'New',
  Prep: 'Recipe Prep',
  Active: 'Active',
  Thermophilic: 'Thermophilic',
  Mesophilic: 'Mesophilic (Cooling)',
  Maturation: 'Maturation (Curing)',
  Finished: 'Finished',
};

export type MaterialCategory = 'Hi-Nitrogen' | 'Greens' | 'Woody' | 'Other';

export type TurnSeverity = 'ok' | 'due-soon' | 'due' | 'overdue' | 'warning' | 'danger';

export type SafetyFlag = 'overheat-warning' | 'overheat-danger' | null;

export type MoistureStatus = 'Very Dry' | 'Dry' | 'Optimal' | 'Wet' | 'Very Wet';

// ── Pile ────────────────────────────────────────────────────────────────────

export interface PileDetails {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  location?: string | null;
  current_stage: PileStage;
  created_at: string;
  updated_at: string;
  activation_timestamp?: string | null;
  buildout_timestamp?: string | null;
  last_turn_timestamp?: string | null;
  last_turned_at?: string | null;
  completed_at?: string | null;
  maturation_entry_timestamp?: string | null;
  is_recipe_complete?: boolean;
  recipe_completed_at?: string | null;
  // Turn coach fields
  thermophilic_entry_timestamp?: string | null;
  time_continuously_above_131_start_timestamp?: string | null;
  thermophilic_turn_count?: number;
  stage_override?: boolean;
  ambient_temperature_threshold?: number | null;
  ambient_temperature_unit?: 'F' | 'C';
  next_turn_due_at?: string | null;
  turn_severity?: TurnSeverity | null;
  safety_flag?: SafetyFlag;
  turn_policy_reason?: string | null;
  turn_policy_evaluated_at?: string | null;
  review_status?: 'not_requested' | 'requested' | 'in_review' | 'approved' | 'rejected';
  review_requested_at?: string | null;
  review_completed_at?: string | null;
}

export interface CreatePilePayload {
  pileName: string;
  description?: string | null;
  location: string;
}

export interface UpdatePilePayload {
  name?: string;
  description?: string | null;
  location?: string | null;
  current_stage?: PileStage;
  stage_override?: boolean;
  buildout_timestamp?: string | null;
  activation_timestamp?: string | null;
  ambient_temperature_threshold?: number | null;
  ambient_temperature_unit?: 'F' | 'C';
}

// ── Temperature ──────────────────────────────────────────────────────────────

export interface TemperatureReading {
  id: string;
  pile_id: string;
  user_id: string;
  created_at: string;
  date: string;
  temperature_avg: number;
  temperature_1?: number | null;
  temperature_2?: number | null;
  temperature_3?: number | null;
  unit: 'F' | 'C' | null;
  notes?: string | null;
}

export interface LogTemperaturePayload {
  date: string;
  temperature_1?: number | null;
  temperature_2?: number | null;
  temperature_3?: number | null;
  temperature_avg: number;
  unit: 'F' | 'C' | 'Fahrenheit' | 'Celsius';
  notes?: string | null;
}

export interface FetchTemperatureParams {
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
  sort_by?: 'reading_date' | 'created_at' | 'temperature';
  order?: 'asc' | 'desc';
}

// ── Moisture ─────────────────────────────────────────────────────────────────

export interface MoistureReading {
  id: string;
  pile_id: string;
  user_id: string;
  created_at: string;
  reading_date: string;
  moisture_avg: number;
  notes?: string | null;
}

export interface LogMoisturePayload {
  reading_date: string;
  moisture_1?: number | null;
  moisture_2?: number | null;
  moisture_3?: number | null;
  notes?: string | null;
}

export interface FetchMoistureReadingsParams {
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
  sort_by?: 'reading_date' | 'created_at' | 'moisture_avg';
  order?: 'asc' | 'desc';
}

// ── Turns ────────────────────────────────────────────────────────────────────

export interface CompostTurn {
  id: string;
  pile_id: string;
  user_id: string;
  created_at: string;
  turn_timestamp: string;
  turn_started_at?: string | null;
  turn_completed_at?: string | null;
  turn_duration_seconds?: number | null;
  temperature_at_turn?: number | null;
  temperature_unit?: 'F' | 'C' | null;
  stage_at_turn?: PileStage | null;
  date?: string;
  notes?: string | null;
  pile_turn_number?: number;
}

export interface LogTurnPayload {
  turn_date: string;
  turn_started_at?: string | null;
  temperature_at_turn?: number | null;
  temperature_unit?: 'F' | 'C' | null;
  notes?: string | null;
}

export interface LogBuildoutPayload {
  buildout_date: string;
}

// ── Recipes (legacy — superseded by cookbook) ────────────────────────────────

export interface Ingredient {
  id?: string;
  recipe_id?: string;
  material_id?: string;
  material_name?: string;
  materialName?: string;
  material_category?: MaterialCategory;
  materialCategory?: MaterialCategory;
  amount: number;
  created_at?: string | Date;
  updated_at?: string | Date;
}

export interface Recipe {
  id: string;
  pile_id: string;
  user_id?: string;
  name?: string;
  recipe_notes?: string | null;
  measurement_unit: string;
  target_cn_ratio?: number | null;
  ingredients?: Ingredient[];
  created_at: string;
  updated_at: string;
}
