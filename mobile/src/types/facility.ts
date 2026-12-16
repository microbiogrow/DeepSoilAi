/**
 * Facility / farm project types.
 */

export interface Facility {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  type?: string | null;
  length?: number | null;
  width?: number | null;
  depth?: number | null;
  dimension_units?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  garden_id?: string | null;
  management_practices?: string | null;
  certifications?: string | null;
  climate_zone?: string | null;
  water_source?: string | null;
  notes_sfw?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateFacilityPayload {
  name: string;
  description?: string | null;
  type?: string | null;
  length?: number | null;
  width?: number | null;
  depth?: number | null;
  dimension_units?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export type UpdateFacilityPayload = Partial<CreateFacilityPayload>;
