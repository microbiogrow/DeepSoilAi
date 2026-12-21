/**
 * Piles API client — mirrors DSAI_frontend/src/lib/api/piles.ts pattern.
 */

import { apiGet, apiPost, apiPatch, apiDelete, encodePathSegment } from './client';
import type {
  PileDetails,
  PileStage,
  CreatePilePayload,
  UpdatePilePayload,
  TemperatureReading,
  LogTemperaturePayload,
  FetchTemperatureParams,
  MoistureReading,
  LogMoisturePayload,
  FetchMoistureReadingsParams,
  CompostTurn,
  LogTurnPayload,
} from '@/types';

// ── Pile CRUD ────────────────────────────────────────────────────────────────

export async function fetchUserPilesList(): Promise<PileDetails[]> {
  const data = await apiGet<unknown>('piles');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as PileDetails[];
}

export async function fetchPileDetail(pileId: string): Promise<PileDetails> {
  return apiGet<PileDetails>(`piles/${encodePathSegment(pileId)}`);
}

export async function createPile(payload: CreatePilePayload): Promise<PileDetails> {
  const data = await apiPost<{ pile: PileDetails } | PileDetails>('piles', payload);
  if (data && typeof data === 'object' && 'pile' in data && data.pile) {
    return data.pile;
  }
  return data as PileDetails;
}

export async function updatePile(pileId: string, payload: UpdatePilePayload): Promise<PileDetails> {
  return apiPatch<PileDetails>(`piles/${encodePathSegment(pileId)}`, payload);
}

export async function updatePileStage(pileId: string, stage: PileStage): Promise<PileDetails> {
  return apiPatch<PileDetails>(`piles/${encodePathSegment(pileId)}`, { current_stage: stage });
}

export async function markRecipeComplete(pileId: string): Promise<void> {
  await apiPatch<unknown>(`piles/${encodePathSegment(pileId)}/complete-recipe`);
}

export async function activatePile(pileId: string): Promise<PileDetails> {
  return apiPatch<PileDetails>(`piles/${encodePathSegment(pileId)}/activate`);
}

export async function logBuildout(
  pileId: string,
  buildoutDateIso: string,
): Promise<PileDetails> {
  return apiPatch<PileDetails>(`piles/${encodePathSegment(pileId)}/buildout`, {
    buildout_date: buildoutDateIso,
  });
}

export async function deletePile(pileId: string): Promise<void> {
  await apiDelete(`piles/${encodePathSegment(pileId)}`);
}

// ── Temperature ──────────────────────────────────────────────────────────────

export async function fetchTemperatureReadings(
  pileId: string,
  params?: FetchTemperatureParams,
): Promise<TemperatureReading[]> {
  const search = new URLSearchParams();
  if (params?.start_date) search.set('start_date', params.start_date);
  if (params?.end_date) search.set('end_date', params.end_date);
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.offset) search.set('offset', String(params.offset));
  if (params?.order) search.set('order', params.order);

  const qs = search.toString();
  const path = `piles/${encodePathSegment(pileId)}/temperature-readings${qs ? `?${qs}` : ''}`;
  const data = await apiGet<unknown>(path);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as TemperatureReading[];
}

export async function logTemperature(
  pileId: string,
  payload: LogTemperaturePayload,
): Promise<TemperatureReading> {
  return apiPost<TemperatureReading>(`piles/${encodePathSegment(pileId)}/temperature-readings`, payload);
}

// ── Moisture ─────────────────────────────────────────────────────────────────

export async function fetchMoistureReadings(
  pileId: string,
  params?: FetchMoistureReadingsParams,
): Promise<MoistureReading[]> {
  const search = new URLSearchParams();
  if (params?.start_date) search.set('start_date', params.start_date);
  if (params?.end_date) search.set('end_date', params.end_date);
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.offset) search.set('offset', String(params.offset));
  if (params?.order) search.set('order', params.order);

  const qs = search.toString();
  const path = `piles/${encodePathSegment(pileId)}/moisture-readings${qs ? `?${qs}` : ''}`;
  const data = await apiGet<MoistureReading[] | { data: MoistureReading[] }>(path);
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && Array.isArray(data.data)) return data.data;
  throw new Error('Invalid response: expected moisture readings array');
}

export async function logMoisture(
  pileId: string,
  payload: LogMoisturePayload,
): Promise<MoistureReading> {
  return apiPost<MoistureReading>(`piles/${encodePathSegment(pileId)}/moisture-readings`, payload);
}

// ── Turns ────────────────────────────────────────────────────────────────────

export async function fetchTurns(pileId: string): Promise<CompostTurn[]> {
  const data = await apiGet<unknown>(`piles/${encodePathSegment(pileId)}/turns`);
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as CompostTurn[];
}

export async function logTurn(pileId: string, payload: LogTurnPayload): Promise<CompostTurn> {
  const data = await apiPost<{ new_turn: CompostTurn } | CompostTurn>(
    `piles/${encodePathSegment(pileId)}/turns`,
    payload,
  );
  if (data && typeof data === 'object' && 'new_turn' in data && data.new_turn) {
    return data.new_turn;
  }
  return data as CompostTurn;
}
