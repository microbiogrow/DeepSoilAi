/**
 * Garden bed types — mirrored from DSAI_frontend/src/lib/api/garden.ts.
 * Simplified for mobile (core fields only).
 */

export interface GardenBed {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  type?: string | null;
  facility_id?: string | null;
  length?: number | null;
  width?: number | null;
  depth?: number | null;
  unit?: string | null;
  soil_type?: string | null;
  sun_exposure?: string | null;
  soil_ph?: number | null;
  soil_organic_matter?: number | null;
  compost_applied?: boolean | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  facilities?: {
    id: string;
    name: string;
  } | null;
}

export interface PlantingInstance {
  id: string;
  plant_species_id: string;
  crop_name: string;
  garden_bed_id: string | null;
  plant_set_id: string | null;
  date_planted: string;
  initial_status: string | null;
  source: string | null;
  notes: string | null;
  variety?: string | null;
  quantity?: number | null;
  status?: string | null;
  plant_role?: string | null;
  expected_harvest_date?: string | null;
  actual_harvest_date?: string | null;
  plant_species?: { name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface PlantSet {
  id: string;
  name: string;
  description?: string | null;
  notes: string | null;
  bed_id?: string | null;
  date_planted?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SoilSample {
  id: string;
  user_id: string;
  name: string;
  sample_type?: string | null;
  bed_id?: string | null;
  planting_id?: string | null;
  pile_id?: string | null;
  facility_id?: string | null;
  description?: string | null;
  notes?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  gps_accuracy_m?: number | null;
  gps_altitude_m?: number | null;
  gps_captured_at?: string | null;
  gps_capture_source?: string | null;
  gps_capture_device?: string | null;
  status?: string | null;
  created_at: string;
  updated_at: string;
}

// ── Payloads ─────────────────────────────────────────────────────────────────

export interface CreateGardenBedPayload {
  name: string;
  description?: string | null;
  type?: string | null;
  facility_id?: string | null;
  length?: number | null;
  width?: number | null;
  depth?: number | null;
  unit?: string | null;
  soil_type?: string | null;
  sun_exposure?: string | null;
  notes?: string | null;
}

export interface UpdateGardenBedPayload extends Partial<CreateGardenBedPayload> {
  soil_ph?: number | null;
  soil_organic_matter?: number | null;
  compost_applied?: boolean | null;
}

export interface CreatePlantingPayload {
  plant_species_id: string | null;
  plant_set_id?: string | null;
  crop_name: string;
  date_planted: string;
  source?: string | null;
  initial_status?: string | null;
  garden_bed_id?: string | null;
  notes?: string | null;
  variety?: string | null;
  quantity?: number | null;
}

export interface CreateSamplePayload {
  name: string;
  sample_type?: string;
  collection_date?: string;
  bed_id?: string | null;
  planting_id?: string | null;
  pile_id?: string | null;
  facility_id?: string | null;
  description?: string | null;
  notes?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  gps_accuracy_m?: number | null;
  gps_altitude_m?: number | null;
  gps_captured_at?: string | null;
  gps_capture_source?: 'device_gps' | 'manual_entry' | 'imported';
  gps_capture_device?: string | null;
}
