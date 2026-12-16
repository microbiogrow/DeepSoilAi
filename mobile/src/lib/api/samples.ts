/**
 * Samples API client.
 *
 * Backend mounts the sample routes at /api/samples (and legacy /api/soil-samples).
 * The list/create endpoints return snake_case rows; the detail endpoint returns
 * camelCase with `soilSampleCores` and `slides`.
 */

import { Platform } from 'react-native';
import { apiGet, apiPost, apiPatch, apiDelete, apiUpload } from './client';
import type {
  SampleSummary,
  SampleDetail,
  SampleCore,
  SampleMedia,
  CustodyEvent,
  CreateSamplePayload,
  AddCorePayload,
  UpdateCorePayload,
  SampleDilution,
  CreateDilutionPayload,
} from '@/types/sample';

function normalizeCoreMedia(raw: unknown): SampleMedia {
  const row = (raw ?? {}) as Record<string, unknown>;
  return {
    id: String(row.id ?? ''),
    coreId: (row.coreId ?? row.core_id ?? null) as string | null,
    frameId: (row.frameId ?? row.frame_id ?? null) as string | null,
    mediaUrl: (row.mediaUrl ?? row.media_url ?? row.url ?? row.src ?? '') as string,
    mediaType: (row.mediaType ?? row.media_type ?? 'photo') as string,
    createdAt: (row.createdAt ?? row.created_at ?? new Date().toISOString()) as string,
    src: (row.src ?? row.mediaUrl ?? row.url ?? null) as string | null,
    alt: (row.alt ?? null) as string | null,
    bucket: (row.bucket ?? null) as string | null,
    path: (row.path ?? null) as string | null,
  };
}

export async function fetchSamples(): Promise<SampleSummary[]> {
  const data = await apiGet<unknown>('samples');
  if (!Array.isArray(data)) throw new Error('Invalid response: expected array');
  return data as SampleSummary[];
}

/** Free-plan detail endpoint; do not use /analysis (paid plan). */
export async function fetchSampleDetail(sampleId: string): Promise<SampleDetail> {
  return apiGet<SampleDetail>(`samples/${sampleId}`);
}

export async function createSample(payload: CreateSamplePayload): Promise<SampleSummary> {
  return apiPost<SampleSummary>('samples', {
    collection_date: new Date().toISOString(),
    sample_type: 'soil',
    ...payload,
  });
}

export async function updateSample(
  sampleId: string,
  payload: { name?: string; description?: string },
): Promise<SampleSummary> {
  return apiPatch<SampleSummary>(`samples/${sampleId}`, payload);
}

export async function archiveSample(sampleId: string): Promise<SampleSummary> {
  return apiDelete<SampleSummary>(`samples/${sampleId}`);
}

export async function addCore(sampleId: string, payload: AddCorePayload): Promise<SampleCore> {
  return apiPost<SampleCore>(`samples/${sampleId}/cores`, payload);
}

export async function fetchCore(sampleId: string, coreId: string): Promise<SampleCore> {
  return apiGet<SampleCore>(`samples/${sampleId}/cores/${coreId}`);
}

export async function updateCoreDetails(
  sampleId: string,
  coreId: string,
  payload: UpdateCorePayload,
): Promise<{ message: string }> {
  return apiPatch<{ message: string }>(`samples/${sampleId}/cores/${coreId}`, payload);
}

export async function uploadCoreMedia(
  coreId: string,
  asset: { uri: string; fileName?: string; mimeType?: string },
): Promise<SampleMedia[]> {
  const formData = new FormData();
  const fileName = asset.fileName ?? 'core-photo.jpg';
  const mimeType = asset.mimeType ?? 'image/jpeg';

  if (Platform.OS === 'web') {
    const blob = await fetch(asset.uri).then((response) => response.blob());
    formData.append('mediaFiles', blob, fileName);
  } else {
    formData.append(
      'mediaFiles',
      { uri: asset.uri, name: fileName, type: mimeType } as unknown as Blob,
    );
  }

  const data = await apiUpload<unknown>(`samples/cores/${coreId}/media`, formData);
  const rows = Array.isArray(data) ? data : [];
  return rows.map(normalizeCoreMedia);
}

export async function fetchCustody(sampleId: string): Promise<CustodyEvent[]> {
  const data = await apiGet<{ events?: Array<Record<string, unknown>> }>(
    `samples/${sampleId}/custody`,
  );
  return (data.events ?? []).map((event) => ({
    id: String(event.id ?? ''),
    sampleId: (event.sample_id ?? event.sampleId ?? '') as string,
    eventType: (event.event_type ?? event.eventType ?? '') as string,
    actorUserId: (event.actor_user_id ?? event.actorUserId ?? null) as string | null,
    actorEmail: (event.actor_email ?? event.actorEmail ?? null) as string | null,
    actorLabId: (event.actor_lab_id ?? event.actorLabId ?? null) as string | null,
    actorLabName: (event.actor_lab_name ?? event.actorLabName ?? null) as string | null,
    deviceId: (event.device_id ?? event.deviceId ?? null) as string | null,
    occurredAt: (event.occurred_at ?? event.occurredAt ?? event.timestamp ?? '') as string,
    recordedAt: (event.recorded_at ?? event.recordedAt ?? event.created_at ?? '') as string,
    entityType: (event.entity_type ?? event.entityType ?? null) as string | null,
    entityId: (event.entity_id ?? event.entityId ?? null) as string | null,
    sourceSystem: (event.source_system ?? event.sourceSystem ?? null) as string | null,
    notes: (event.notes ?? null) as string | null,
    payload: (event.payload ?? null) as Record<string, unknown> | null,
  }));
}

export async function submitSampleForAnalysis(sampleId: string): Promise<SampleSummary> {
  return apiPost<SampleSummary>(`samples/${sampleId}/submit-for-analysis`);
}

export async function assignSampleLab(sampleId: string, labId: string): Promise<SampleSummary> {
  return apiPost<SampleSummary>(`samples/${sampleId}/lab`, { lab_id: labId });
}

export async function listSampleDilutions(sampleId: string): Promise<SampleDilution[]> {
  const data = await apiGet<unknown>(`samples/${sampleId}/dilutions`);
  return (Array.isArray(data) ? data : []) as SampleDilution[];
}

export async function createSampleDilution(
  sampleId: string,
  payload: CreateDilutionPayload,
): Promise<SampleDilution> {
  return apiPost<SampleDilution>(`samples/${sampleId}/dilutions`, {
    label: payload.label,
    dilution_factor_numerator: payload.dilutionFactorNumerator,
    dilution_factor_denominator: payload.dilutionFactorDenominator,
    parent_dilution_id: payload.parentDilutionId ?? null,
    prep_date: payload.prepDate ?? new Date().toISOString(),
    prep_notes: payload.prepNotes,
    water_source: payload.waterSource,
  });
}
