/**
 * Compost pile types — mirrors DSAI_frontend/src/types/compost.ts.
 * Uses snake_case to align with backend API responses.
 */

export type PileStage =
  | 'New'
  | 'Prep'
  | 'Active'
  | 'Pre-Cook'
  | 'Thermophilic'
  | 'Mesophilic (Cooling)'
  | 'Maturation (Curing)'
  | 'Finished';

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
  last_turned_timestamp?: string | null;
  last_turned_at?: string | null;
  finished_timestamp?: string | null;
  target_c_n_ratio?: number | null;
  current_c_n_ratio?: number | null;
  volume_cubic_yards?: number | null;
  is_recipe_complete?: boolean;
  recipe_completed_at?: string | null;
  // Turn coach fields
  thermophilic_entry_timestamp?: string | null;
  time_continuously_above_131_start_timestamp?: string | null;
  thermophilic_turn_count?: number;
  next_turn_due_at?: string | null;
  turn_severity?: TurnSeverity | null;
  safety_flag?: SafetyFlag;
  turn_policy_reason?: string | null;
  turn_policy_evaluated_at?: string | null;
}

export interface CreatePilePayload {
  name: string;
  description?: string | null;
  location?: string | null;
}

export interface UpdatePilePayload {
  name?: string;
  description?: string | null;
  location?: string | null;
  current_stage?: PileStage;
  target_c_n_ratio?: number | null;
  volume_cubic_yards?: number | null;
  last_turned_timestamp?: string;
  buildout_timestamp?: string | null;
  activation_timestamp?: string | null;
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
  temperature_1: number;
  temperature_2: number;
  temperature_3: number;
  temperature_avg: number;
  unit: string;
  notes?: string;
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
  moisture_avg: number;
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
  date?: string;
  notes?: string | null;
  pile_turn_number?: number;
}

export interface LogTurnPayload {
  date: string;
  turn_started_at?: string | null;
  notes?: string | null;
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
