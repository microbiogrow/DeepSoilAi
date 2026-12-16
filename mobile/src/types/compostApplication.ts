export type CompostUnit =
  | 'kg' | 'g' | 'lb' | 'oz'
  | 'cubic_meters' | 'cubic_feet' | 'liters' | 'gallons';

export interface CompostApplication {
  id: string;
  bed_id: string;
  pile_id: string;
  amount: number;
  unit: CompostUnit;
  application_date: string;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
  source?: string | null;
  type?: string | null;
  piles?: { id: string; name: string } | null;
}

export interface CreateCompostApplicationPayload {
  pile_id: string;
  application_date: string;
  amount: number;
  unit: CompostUnit;
  target_type: 'bed';
  notes?: string | null;
}
