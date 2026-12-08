/**
 * SampleCloudClient — manages creating and updating samples via
 * the cloud sync changes API. Used as a "cloud-first" write path
 * for planned samples before they're saved locally.
 */
import { resolveApiV1Base } from './config.js';
import { getDeviceFingerprint } from './device-fingerprint.js';

// Injected from main process
let apiKey: string | null = null;
let authToken: string | null = null;

export function setSampleCloudAuthState(key: string | null, token: string | null): void {
  apiKey = key;
  authToken = token;
}

export class SampleCloudClient {
  async createSampleViaSyncChanges(sample: {
    id: string;
    user_id: string;
    organization_id?: string | null;
    farm_id?: string | null;
    project_id?: string | null;
    field_id?: string | null;
    plot_id?: string | null;
    name: string;
    description?: string | null;
    location?: string | null;
    collection_date: string;
    sample_type: string;
    status?: string | null;
    lab_status?: string | null;
    processing_lab_id?: string | null;
    version?: number | null;
    latitude?: number | null;
    longitude?: number | null;
    gps_accuracy_m?: number | null;
    gps_altitude_m?: number | null;
    gps_captured_at?: string | null;
    gps_capture_source?: string | null;
    gps_capture_device?: string | null;
    collected_by_user_id?: string | null;
    collected_by_name?: string | null;
    collected_by_kind?: string | null;
    collected_at?: string | null;
    location_status?: string | null;
    owner_lab_id?: string | null;
    source_system?: string | null;
  }): Promise<{ ok: boolean; status: number; error?: string }> {
    try {
      const base = resolveApiV1Base();
      const nowIso = new Date().toISOString();
      const version = typeof sample.version === 'number' ? sample.version : 1;
      const payload = {
        created: [
          {
            id: sample.id,
            type: 'sample',
            version,
            updatedAt: nowIso,
            data: {
              organization_id: sample.organization_id ?? null,
              farm_id: sample.farm_id ?? null,
              project_id: sample.project_id ?? null,
              field_id: sample.field_id ?? null,
              plot_id: sample.plot_id ?? null,
              name: sample.name,
              description: sample.description ?? null,
              location: sample.location ?? null,
              collection_date: sample.collection_date,
              sample_type: sample.sample_type,
              user_id: sample.user_id,
              status: sample.status ?? null,
              lab_status: sample.lab_status ?? null,
              processing_lab_id: sample.processing_lab_id ?? null,
              latitude: sample.latitude ?? null,
              longitude: sample.longitude ?? null,
              gps_accuracy_m: sample.gps_accuracy_m ?? null,
              gps_altitude_m: sample.gps_altitude_m ?? null,
              gps_captured_at: sample.gps_captured_at ?? null,
              gps_capture_source: sample.gps_capture_source ?? null,
              gps_capture_device: sample.gps_capture_device ?? null,
              collected_by_user_id: sample.collected_by_user_id ?? null,
              collected_by_name: sample.collected_by_name ?? null,
              collected_by_kind: sample.collected_by_kind ?? null,
              collected_at: sample.collected_at ?? null,
              location_status: sample.location_status ?? null,
              owner_lab_id: sample.owner_lab_id ?? null,
              source_system: sample.source_system ?? 'desktop',
            },
          },
        ],
        updated: [],
        deleted: [],
      };
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Device-ID': getDeviceFingerprint(),
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      } else if (apiKey) {
        headers['X-API-Key'] = apiKey;
        headers['Authorization'] = `ApiKey ${apiKey}`;
      }
      const resp = await fetch(`${base}/sync/changes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        return { ok: false, status: resp.status, error: text || `HTTP ${resp.status}` };
      }
      return { ok: true, status: resp.status };
    } catch (err) {
      return { ok: false, status: 0, error: (err as Error).message };
    }
  }

  async updateSampleViaSyncChanges(sample: {
    id: string;
    version: number;
    data: Record<string, any>;
  }): Promise<{ ok: boolean; status: number; error?: string }> {
    try {
      const base = resolveApiV1Base();
      const nowIso = new Date().toISOString();
      const payload = {
        created: [],
        updated: [
          {
            id: sample.id,
            type: 'sample',
            version: sample.version,
            updatedAt: nowIso,
            data: sample.data,
          },
        ],
        deleted: [],
      };
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Device-ID': getDeviceFingerprint(),
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      } else if (apiKey) {
        headers['X-API-Key'] = apiKey;
        headers['Authorization'] = `ApiKey ${apiKey}`;
      }
      const resp = await fetch(`${base}/sync/changes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        return { ok: false, status: resp.status, error: text || `HTTP ${resp.status}` };
      }
      return { ok: true, status: resp.status };
    } catch (err) {
      return { ok: false, status: 0, error: (err as Error).message };
    }
  }
}
