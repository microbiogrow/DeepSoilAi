import { apiGet } from './client';
import type { Lab } from '@/types/lab';

export async function fetchMyLabs(): Promise<Lab[]> {
  const data = await apiGet<{ owned?: Array<Record<string, unknown>>; operated?: Array<Record<string, unknown>> }>('labs');
  const rows = [...(data.owned ?? []), ...(data.operated ?? [])];
  return rows.map((row) => ({
    id: String(row.id ?? ''),
    name: String(row.name ?? 'Lab'),
    description: (row.description ?? null) as string | null,
    lab_kind: (row.lab_kind ?? null) as string | null,
    owner_user_id: (row.owner_user_id ?? null) as string | null,
    is_active: (row.is_active ?? null) as boolean | null,
    role: (row.role ?? null) as string | null,
  }));
}
