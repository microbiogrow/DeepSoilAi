export interface GardenSystem {
  id: string;
  user_id?: string;
  garden_bed_id: string;
  name: string;
  description?: string | null;
  system_type?: string | null;
  objective?: string | null;
  management_notes?: string | null;
  environmental_conditions?: Record<string, unknown> | null;
  biology_observations?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSystemPayload {
  garden_bed_id: string;
  name: string;
  description?: string | null;
  system_type?: string | null;
  objective?: string | null;
  management_notes?: string | null;
}
