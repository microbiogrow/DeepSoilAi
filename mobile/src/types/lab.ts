export interface Lab {
  id: string;
  name: string;
  description?: string | null;
  lab_kind?: string | null;
  owner_user_id?: string | null;
  is_active?: boolean | null;
  role?: string | null;
}
