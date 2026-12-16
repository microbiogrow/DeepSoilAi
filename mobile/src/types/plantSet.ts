export interface PlantSet {
  id: string;
  user_id: string;
  name: string;
  description?: string | null;
  notes_sfw?: string | null;
  bed_id?: string | null;
  system_id?: string | null;
  facility_id?: string | null;
  date_planted?: string | null;
  cover_crop_interplanted?: boolean | null;
  companion_plants?: string | null;
  compost_applied?: boolean | null;
  mulch_applied?: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePlantSetPayload {
  name: string;
  description?: string | null;
  notes_sfw?: string | null;
  bed_id: string;
  facility_id?: string | null;
  date_planted?: string | null;
}
