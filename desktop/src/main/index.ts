import { app, protocol, BrowserWindow, ipcMain, dialog, shell, session } from 'electron';
// Optional keytar import for Keychain integration
let keytar: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  keytar = require('keytar');
} catch {
  console.warn('Keytar not available; credential autofill disabled.');
}
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import * as os from 'os';
import { CameraSDKService } from './services/camera';
import { fileSystemService } from './services/filesystem';
import { StorageService } from './services/storage';
import { MediaCaptureService } from './services/media-capture';
import { DatabaseServiceInterface } from './services/database-interface';
import TenantDatabaseManager, { TenantContext } from './services/tenant-database-manager';
import { AutoUpdaterService } from './services/auto-updater';
import { initCloudSync, updateAuthToken, updateApiKey } from './services/cloudSync.js';
import * as FarmConnections from './services/farmConnections.js';

// Create single, shared instances of our services
const storageService = new StorageService();
console.log('✅ Storage service initialized');

// Use real or mock database service based on environment, wrapped in a tenant-aware manager
let databaseService: DatabaseServiceInterface;
let tenantDbManager: TenantDatabaseManager | null = null;
let currentDbMode: 'real'|'mock' = 'mock';
try {
  const preferRealDb = (process.env.FORCE_REAL_DB === '1') || (process.env.DESKTOP_DB_MODE === 'real') || (process.env.NODE_ENV === 'development');
  if (preferRealDb) {
    const DatabaseService = require('./services/database').default;
    tenantDbManager = new TenantDatabaseManager({
      mode: 'real',
      dbFactory: (dbPath: string) => new DatabaseService(dbPath),
      mockFactory: null
    });
    databaseService = tenantDbManager;
    currentDbMode = 'real';
    console.log('✅ Tenant database manager initialized (real)');
  } else {
    try {
      const DatabaseService = require('./services/database').default;
      tenantDbManager = new TenantDatabaseManager({
        mode: 'real',
        dbFactory: (dbPath: string) => new DatabaseService(dbPath),
        mockFactory: null
      });
      databaseService = tenantDbManager;
      currentDbMode = 'real';
      console.log('✅ Tenant database manager initialized (real - production)');
    } catch (dbError) {
      console.warn('⚠️ Real database service failed in production, using mock:', (dbError as Error).message);
      const MockDatabaseService = require('./services/mock-database').default;
      tenantDbManager = new TenantDatabaseManager({
        mode: 'mock',
        dbFactory: null,
        mockFactory: () => new MockDatabaseService()
      });
      databaseService = tenantDbManager;
      currentDbMode = 'mock';
      console.log('✅ Tenant database manager initialized (mock fallback - production)');
    }
  }
} catch (error) {
  console.error('Failed to initialize database service:', error);
  const MockDatabaseService = require('./services/mock-database').default;
  tenantDbManager = new TenantDatabaseManager({
    mode: 'mock',
    dbFactory: null,
    mockFactory: () => new MockDatabaseService()
  });
  databaseService = tenantDbManager;
  currentDbMode = 'mock';
  console.log('⚠️ Using fallback mock tenant database manager');
}

// Broadcast a lightweight diag entry with DB mode and path
try {
  const windows = BrowserWindow.getAllWindows();
  const entry = { ts: new Date().toISOString(), message: 'db:init', data: { mode: currentDbMode, path: (databaseService as any).getDbPath?.() || 'unknown' } };
  windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
} catch {}
// Use a more general type to accommodate both real and mock camera services
let cameraService: any;
const mediaCaptureService = new MediaCaptureService(storageService);
console.log('✅ Media capture service initialized');


let mainWindow: BrowserWindow | null = null;

const DEFAULT_API_BASE = 'https://api.deepsoil.ai/api/v1';
const DEFAULT_MEDIA_BUCKET = 'sample-media';
let cachedEnvLocalContent: string | null | undefined;

function getEnvLocalCandidates(): string[] {
  const candidates = new Set<string>();
  candidates.add(path.resolve(process.cwd(), '.env.local'));
  candidates.add(path.resolve(__dirname, '..', '..', '.env.local'));
  candidates.add(path.resolve(__dirname, '.env.local'));
  try {
    const appPath = app.getAppPath();
    if (appPath) {
      candidates.add(path.resolve(appPath, '.env.local'));
      candidates.add(path.resolve(appPath, '..', '.env.local'));
    }
  } catch {}
  try {
    const resourcesPath = (process as any).resourcesPath as string | undefined;
    if (resourcesPath) {
      candidates.add(path.resolve(resourcesPath, '.env.local'));
      candidates.add(path.resolve(resourcesPath, 'app', '.env.local'));
      candidates.add(path.resolve(resourcesPath, 'app.asar.unpacked', '.env.local'));
    }
  } catch {}
  return [...candidates];
}

function getEnvLocalContent(): string | null {
  if (cachedEnvLocalContent !== undefined) return cachedEnvLocalContent;
  for (const envPath of getEnvLocalCandidates()) {
    try {
      if (!fs.existsSync(envPath)) continue;
      cachedEnvLocalContent = fs.readFileSync(envPath, 'utf8');
      console.log(`[config] Loaded .env.local from ${envPath}`);
      return cachedEnvLocalContent;
    } catch {}
  }
  cachedEnvLocalContent = null;
  return null;
}

function readEnvLocalValue(keys: string[], trimTrailingSlash = false): string | null {
  const content = getEnvLocalContent();
  if (!content) return null;
  for (const key of keys) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escapedKey}\\s*=\\s*(.+)$`, 'm');
    const match = content.match(regex);
    if (match && match[1]) {
      const value = match[1].trim().replace(/^"|"$/g, '');
      return trimTrailingSlash ? value.replace(/\/$/, '') : value;
    }
  }
  return null;
}

// Resolve API base from env or .env.local (fallback to production)
function resolveApiBase(): string {
  try {
    const envBase = (process.env.API_BASE || '').trim();
    if (envBase) return envBase.replace(/^"|"$/g, '').replace(/\/$/, '');
    const localBase = readEnvLocalValue(['API_BASE', 'VITE_API_BASE_URL'], true);
    if (localBase) return localBase;
  } catch {}
  return DEFAULT_API_BASE;
}

// Resolve API key from env or .env.local (optional, used if Bearer token is not accepted)
function resolveApiKey(): string | null {
  try {
    const envKey = (process.env.API_KEY || process.env.VITE_API_KEY || process.env.DEEPSOIL_DESKTOP_API_KEY || '').trim();
    if (envKey) return envKey.replace(/^"|"$/g, '');
    const localKey = readEnvLocalValue(['API_KEY', 'VITE_API_KEY', 'DEEPSOIL_DESKTOP_API_KEY']);
    if (localKey) return localKey;
  } catch {}
  return null;
}

// Resolve Supabase env from process or .env.local
function resolveSupabaseEnv(): { url: string|null; anonKey: string|null } {
  let url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  let anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  url = url ? url.replace(/^"|"$/g, '') : url;
  anonKey = anonKey ? anonKey.replace(/^"|"$/g, '') : anonKey;
  if (url && anonKey) return { url, anonKey };
  try {
    const localUrl = readEnvLocalValue(['VITE_SUPABASE_URL', 'SUPABASE_URL']);
    const localAnonKey = readEnvLocalValue(['VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']);
    if (localUrl || localAnonKey) {
      return {
        url: localUrl || null,
        anonKey: localAnonKey || null,
      };
    }
  } catch {}
  return { url: null, anonKey: null };
}

// Resolve media bucket from env or .env.local
function resolveMediaBucket(): string {
  try {
    const envBucket = (process.env.MEDIA_BUCKET || process.env.VITE_MEDIA_BUCKET || '').trim();
    if (envBucket) return envBucket.replace(/^"|"$/g, '');
    const localBucket = readEnvLocalValue(['MEDIA_BUCKET', 'VITE_MEDIA_BUCKET']);
    if (localBucket) return localBucket;
  } catch {}
  return DEFAULT_MEDIA_BUCKET;
}

// Compute canonical cloud path for a media record
function buildCloudMediaPath(media: { filename: string; sampleId: string; slideId: string; gridPosition?: string|null; depthLevel?: number|null }, userId?: string|null): string {
  const fname = (media.filename || '').replace(/\\/g, '/').split('/').pop() || media.filename;
  const grid = media.gridPosition ? String(media.gridPosition) : 'unknown';
  const depth = media.depthLevel != null ? `d${media.depthLevel}` : 'd0';
  const userSeg = userId ? `users/${userId}` : 'users/anonymous';
  return `${userSeg}/samples/${media.sampleId}/slides/${media.slideId}/grid/${grid}/${depth}/${fname}`;
}

class SampleCloudClient {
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
  }): Promise<{ ok: boolean; status: number; error?: string }> {
    try {
      const base = resolveApiBase().replace(/\/$/, '');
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
              processing_lab_id: sample.processing_lab_id ?? null
            }
          }
        ],
        updated: [],
        deleted: []
      };
      // For sync routes: use JWT-only when available (backend checks API key first, so mixing headers breaks JWT)
      const headers: Record<string,string> = { 'Content-Type': 'application/json', 'X-Device-ID': getDeviceFingerprint() };
      if (AUTH_TOKEN) {
        headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
      } else if (API_KEY) {
        headers['X-API-Key'] = API_KEY;
        headers['Authorization'] = `ApiKey ${API_KEY}`;
      }
      const resp = await fetch(`${base}/sync/changes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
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
      const base = resolveApiBase().replace(/\/$/, '');
      const nowIso = new Date().toISOString();
      const payload = {
        created: [],
        updated: [
          {
            id: sample.id,
            type: 'sample',
            version: sample.version,
            updatedAt: nowIso,
            data: sample.data
          }
        ],
        deleted: []
      };
      // For sync routes: use JWT-only when available (backend checks API key first, so mixing headers breaks JWT)
      const headers: Record<string,string> = { 'Content-Type': 'application/json', 'X-Device-ID': getDeviceFingerprint() };
      if (AUTH_TOKEN) {
        headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
      } else if (API_KEY) {
        headers['X-API-Key'] = API_KEY;
        headers['Authorization'] = `ApiKey ${API_KEY}`;
      }
      const resp = await fetch(`${base}/sync/changes`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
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

// Global API configuration and runtime auth state
const API_BASE = resolveApiBase();
let API_KEY: string | null = resolveApiKey();
let AUTH_TOKEN: string | null = null;
let REFRESH_TOKEN: string | null = null;
let ACTIVE_LAB_ID: string | null = null;
let DESKTOP_SESSION_ID: string = `desktop-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
let DEVICE_ID: string | null = null;
const KEYTAR_SERVICE = 'DeepSoilAI Desktop';
const KEYTAR_AUTH_SERVICE = 'DeepSoilAI Desktop Auth';
const KEYTAR_REFRESH_ACCOUNT = 'refresh-token';
const AUTH_REFRESH_INTERVAL_MS = 50 * 60 * 1000;
let authRefreshTimer: NodeJS.Timeout | null = null;
const sampleCloudClient = new SampleCloudClient();

function refreshCloudSyncAuthState(): void {
  initCloudSync({
    apiBase: API_BASE,
    apiKey: API_KEY,
    authToken: AUTH_TOKEN,
  });
}

async function persistRefreshToken(token: string | null): Promise<void> {
  if (!keytar) return;
  try {
    if (token && token.trim().length > 0) {
      await keytar.setPassword(KEYTAR_AUTH_SERVICE, KEYTAR_REFRESH_ACCOUNT, token.trim());
    } else {
      await keytar.deletePassword(KEYTAR_AUTH_SERVICE, KEYTAR_REFRESH_ACCOUNT);
    }
  } catch (err) {
    console.warn('⚠️ Failed to persist refresh token:', (err as Error).message);
  }
}

async function loadPersistedRefreshToken(): Promise<string | null> {
  if (!keytar) return null;
  try {
    const token = await keytar.getPassword(KEYTAR_AUTH_SERVICE, KEYTAR_REFRESH_ACCOUNT);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch (err) {
    console.warn('⚠️ Failed to load refresh token from Keychain:', (err as Error).message);
    return null;
  }
}

async function refreshAuthTokenWithRefreshToken(refreshToken: string, reason: 'startup' | 'timer' | 'manual'): Promise<{ ok: boolean; token?: string; error?: string }> {
  try {
    const apiBase = resolveApiBase().replace(/\/$/, '');
    const resp = await fetch(`${apiBase}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!resp.ok) {
      const body = await resp.json().catch(() => ({}));
      return { ok: false, error: body?.message || body?.details || `HTTP ${resp.status}` };
    }
    const session = await resp.json();
    const newToken = session?.access_token || null;
    const newRefresh = session?.refresh_token || null;
    if (!newToken) return { ok: false, error: 'No access token in refresh response' };

    AUTH_TOKEN = newToken;
    REFRESH_TOKEN = newRefresh || refreshToken;
    await persistRefreshToken(REFRESH_TOKEN);

    updateAuthToken(AUTH_TOKEN);
    refreshCloudSyncAuthState();

    try {
      if (cameraService && typeof (cameraService as any).setCloudSyncConfig === 'function') {
        (cameraService as any).setCloudSyncConfig({
          bucket: resolveMediaBucket(),
          userId: await resolveActiveUserId(),
          buildCloudPath: buildCloudMediaPath
        });
      }
    } catch (syncConfigErr) {
      console.warn(`⚠️ Failed to refresh camera cloud sync config on auth refresh (${reason}):`, (syncConfigErr as Error).message);
    }

    const windows = BrowserWindow.getAllWindows();
    windows.forEach(win => {
      try { win.webContents.send('auth:state', { status: 'signed-in', token: newToken }); } catch {}
    });

    console.log(`🔄 Token refreshed successfully (${reason})`);
    return { ok: true, token: newToken };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

async function restoreAuthSessionFromKeychain(): Promise<boolean> {
  const persistedRefreshToken = await loadPersistedRefreshToken();
  if (!persistedRefreshToken) return false;
  REFRESH_TOKEN = persistedRefreshToken;

  const refreshed = await refreshAuthTokenWithRefreshToken(persistedRefreshToken, 'startup');
  if (!refreshed.ok) {
    AUTH_TOKEN = null;
    REFRESH_TOKEN = null;
    updateAuthToken(null);
    await persistRefreshToken(null);
    console.warn('⚠️ Failed to restore auth session from Keychain:', refreshed.error || 'unknown error');
    return false;
  }

  console.log('🔐 Restored auth session from Keychain');
  return true;
}

function startAuthRefreshTimer(): void {
  if (authRefreshTimer) {
    clearInterval(authRefreshTimer);
  }

  authRefreshTimer = setInterval(async () => {
    if (!REFRESH_TOKEN) return;
    const refreshed = await refreshAuthTokenWithRefreshToken(REFRESH_TOKEN, 'timer');
    if (!refreshed.ok) {
      console.warn('⚠️ Periodic auth refresh failed:', refreshed.error || 'unknown error');
    }
  }, AUTH_REFRESH_INTERVAL_MS);
}

console.log(`[config] API_BASE resolved to ${API_BASE}`);
if (!API_KEY) {
  console.warn('[config] API key not found in env; desktop will rely on Bearer auth token for protected API calls.');
}

// Generate persistent device fingerprint (prevents free trial abuse)
function getDeviceFingerprint(): string {
  if (DEVICE_ID) return DEVICE_ID;
  
  const deviceDataPath = path.join(app.getPath('userData'), 'device.json');
  
  // Try to load existing device ID
  try {
    if (fs.existsSync(deviceDataPath)) {
      const data = JSON.parse(fs.readFileSync(deviceDataPath, 'utf8'));
      if (data.deviceId) {
        DEVICE_ID = data.deviceId;
        return DEVICE_ID!; // Non-null assertion: we just assigned it
      }
    }
  } catch (err) {
    console.warn('Could not load device ID:', err);
  }
  
  // Generate new device ID based on hardware
  const platform = os.platform();
  const hostname = os.hostname();
  const cpus = os.cpus();
  const cpuModel = cpus?.[0]?.model || 'unknown';
  const totalMem = os.totalmem();
  
  // Create fingerprint from hardware characteristics
  const fingerprintData = `${platform}-${hostname}-${cpuModel}-${totalMem}`;
  const hash = crypto.createHash('sha256').update(fingerprintData).digest('hex');
  DEVICE_ID = `dsa_device_${hash.substring(0, 32)}`;
  
  // Persist device ID
  try {
    fs.writeFileSync(deviceDataPath, JSON.stringify({ 
      deviceId: DEVICE_ID, 
      createdAt: new Date().toISOString(),
      platform,
      hostname 
    }));
  } catch (err) {
    console.warn('Could not save device ID:', err);
  }
  
  return DEVICE_ID!; // Non-null assertion: we just generated it
}

async function resolveActiveUserId(): Promise<string|null> {
  try {
    if (AUTH_TOKEN) {
      const parts = AUTH_TOKEN.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return payload.sub || null;
      }
    }
  } catch {}
  return null;
}

// Internal helper to perform cloud upload of a local file for a given bucket/path
async function performCloudUpload(bucket: string, destPath: string, filePath: string, farmKey?: string): Promise<{ ok: boolean; path?: string; error?: string }>{
  try {
    const fileStat = await fs.promises.stat(filePath);
    const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
    const base = resolveApiBase().replace(/\/$/, '');
    const authHeaders: Record<string,string> = {};
    // Prefer farm-specific API key for media uploads (routes to sample owner's account)
    if (farmKey) {
      authHeaders['X-API-Key'] = farmKey;
      authHeaders['Authorization'] = `ApiKey ${farmKey}`;
    } else if (API_KEY) {
      authHeaders['X-API-Key'] = API_KEY;
      authHeaders['Authorization'] = `ApiKey ${API_KEY}`;
    } else if (AUTH_TOKEN) {
      authHeaders['Authorization'] = `Bearer ${AUTH_TOKEN}`;
    }
    const presignedResp = await fetch(`${base}/storage/presigned-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({
        bucket,
        path: destPath,
        expected_size_bytes: expectedSizeBytes,
      })
    });
    if (!presignedResp.ok) {
      // Broadcast lightweight diag log for visibility
      try {
        const windows = BrowserWindow.getAllWindows();
        const entry = { ts: new Date().toISOString(), message: 'storage:presigned-upload failed', data: { status: presignedResp.status } };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      } catch {}
      const t = await presignedResp.text().catch(() => '');
      // Attempt proxy upload as fallback even if presigned failed
      try {
        const fd = new (global as any).FormData();
        fd.append('bucket', bucket);
        fd.append('path', destPath);
        fd.append('file', fs.createReadStream(filePath) as any);
        const proxyResp = await fetch(`${base}/storage/upload`, {
          method: 'POST',
          headers: { ...authHeaders },
          body: fd
        });
        if (!proxyResp.ok) {
          const pt = await proxyResp.text().catch(() => '');
          return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}; Proxy upload failed: ${proxyResp.status} ${pt}` };
        }
        const body = await proxyResp.json().catch(() => ({ path: destPath }));
        return { ok: true, path: body?.path || destPath };
      } catch (err) {
        return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}` };
      }
    }
    const presigned = await presignedResp.json().catch(() => null) as { url?: string; token?: string } | null;
    const token = presigned?.token || '';
    const signedUrl = presigned?.url || '';
    // Direct upload: PUT to presigned url with Authorization: Bearer <token> and proper Content-Type
    if (signedUrl && token) {
      try {
        const fileBuffer = await fs.promises.readFile(filePath);
        const bodyBytes = new Uint8Array(fileBuffer);
        const contentType = detectMimeType(filePath);
          const upsert = process.env.DESKTOP_STORAGE_UPSERT === '1' || process.env.DESKTOP_STORAGE_UPSERT === 'true';
        const directResp = await fetch(signedUrl, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': contentType,
              ...(upsert ? { 'x-upsert': 'true' } : {})
          },
          body: bodyBytes
        });
        if (!directResp.ok) {
          const t = await directResp.text().catch(() => '');
          // Fall through to proxy upload if direct upload fails
        } else {
          return { ok: true, path: destPath };
        }
      } catch (e) {
        // Fall through to proxy upload on error
      }
    }
    // Fallback proxy upload
    try {
      const fd = new (global as any).FormData();
      fd.append('bucket', bucket);
      fd.append('path', destPath);
      fd.append('file', fs.createReadStream(filePath) as any);
      const proxyResp = await fetch(`${base}/storage/upload`, {
        method: 'POST',
        headers: { ...authHeaders },
        body: fd
      });
      if (!proxyResp.ok) {
        const t = await proxyResp.text().catch(() => '');
        return { ok: false, error: `Proxy upload failed: ${proxyResp.status} ${t}` };
      }
      const body = await proxyResp.json().catch(() => ({ path: destPath }));
      return { ok: true, path: body?.path || destPath };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

// Internal helper to link uploaded media to domain entities (slide/frame)
async function linkUploadedMedia(params: {
  bucket: string;
  path: string;
  mime?: string | null;
  size?: number | null;
  metadata?: unknown;
  entityType?: 'sample' | 'slide' | 'frame';
  entityId?: string;
  sampleId?: string | null;
  slideId?: string | null;
  gridPosition?: string | null;
  depthLevel?: number | null;
  mediaNumber?: number | null;
  farmKey?: string;
}): Promise<{ ok: boolean; error?: string }>{
  try {
    const base = resolveApiBase().replace(/\/$/, '');
    const authHeaders: Record<string,string> = {};
    // Prefer farm-specific API key for media linking (routes to sample owner's account)
    if (params.farmKey) {
      authHeaders['X-API-Key'] = params.farmKey;
      authHeaders['Authorization'] = `ApiKey ${params.farmKey}`;
    } else if (API_KEY) {
      authHeaders['X-API-Key'] = API_KEY;
      authHeaders['Authorization'] = `ApiKey ${API_KEY}`;
    } else if (AUTH_TOKEN) {
      authHeaders['Authorization'] = `Bearer ${AUTH_TOKEN}`;
    }
    const body = {
      bucket: params.bucket,
      path: params.path,
      mime: params.mime || null,
      size: (typeof params.size === 'number' && params.size >= 0) ? params.size : null,
      metadata: params.metadata ?? null,
      entityType: params.entityType || 'slide',
      entityId: params.entityId || null,
      sampleId: params.sampleId || null,
      slideId: params.slideId || null,
      gridPosition: params.gridPosition || null,
      depthLevel: typeof params.depthLevel === 'number' ? params.depthLevel : null,
      mediaNumber: typeof params.mediaNumber === 'number' ? params.mediaNumber : null
    };
    const resp = await fetch(`${base}/media/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(body)
    });
    if (!resp.ok) {
      const t = await resp.text().catch(() => '');
      return { ok: false, error: `Link failed: ${resp.status} ${t}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Create the main application window
 * This function creates the main browser window with proper security settings
 */
function createWindow(): void {
  // Create the browser window with appropriate settings for a desktop app
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      // Enable Node.js integration for the renderer process
      nodeIntegration: false,
      // Enable context isolation for security
      contextIsolation: true,
      // Enable preload script for secure IPC communication
      preload: path.join(__dirname, 'preload.js'),
      // Keep web security enabled even in development
      webSecurity: true,
    },
    // Set window icon (to be added later)
    // icon: path.join(__dirname, 'assets/icon.png'),
    // Show window only when ready to prevent visual flash
    show: false,
    // Enable native window controls
    titleBarStyle: 'default',
    // Enable window resizing
    resizable: true,
    // Enable window maximization
    maximizable: true,
    // Enable window minimization
    minimizable: true,
  });

  // Helper to locate a running Vite dev server by probing common ports
  const loadDevServer = async () => {
    const http = await import('http');
    const candidatePorts = [5173, 5174, 5175, 5176, 5177, 5178, 5179, 5180, 5181, 5182, 5183];
    const isAlive = (port: number) => new Promise<boolean>((resolve) => {
      const req = http.request({ host: 'localhost', port, path: '/', method: 'GET', timeout: 500 }, (res) => {
        resolve(true);
        res.destroy();
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
      req.end();
    });
    for (const port of candidatePorts) {
      // eslint-disable-next-line no-await-in-loop
      const alive = await isAlive(port);
      if (alive) {
        if (mainWindow) {
          mainWindow.loadURL(`http://localhost:${port}`);
          return;
        }
      }
    }
    // Fallback: open a helpful message if dev server not found
    const indexPath = path.join(__dirname, '../renderer/index.html');
    console.warn('⚠️ Vite dev server not detected on common ports. Loading built renderer:', indexPath);
    if (mainWindow) {
      mainWindow.loadFile(indexPath);
    }
  };

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    loadDevServer().then(() => {
      // Open DevTools in development
      if (mainWindow) {
        mainWindow.webContents.openDevTools();
      }
    });
  } else {
    // In production, load the built files
    const indexPath = path.join(__dirname, '../renderer/index.html');
    console.log(`[Main Process] Loading file: ${indexPath}`);
    mainWindow.loadFile(indexPath);
  }

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  // Handle window closed event
  mainWindow.on('closed', () => {
    // Dereference the window object
    mainWindow = null;
  });

  // Initialize auto-updater in production mode
  let autoUpdaterService: AutoUpdaterService | null = null;
  if (process.env.NODE_ENV === 'production') {
    autoUpdaterService = new AutoUpdaterService(mainWindow);
    console.log('✅ Auto-updater service initialized');
    
    // Register update status handler at the app level as well
    // This provides a fallback if the service handler is not called
    ipcMain.handle('get-update-status', () => {
      return { updateAvailable: false, updateDownloaded: false };
    });
  } else {
    // In development mode, provide mock handlers for updates
    ipcMain.handle('get-update-status', () => {
      return { updateAvailable: false, updateDownloaded: false, environment: 'development' };
    });
    console.log('✅ Added mock update handlers for development');
  }

  // Handle window close event
  mainWindow.on('close', (event) => {
    // Prevent default close behavior to allow for cleanup
    event.preventDefault();
    
    // Cleanup auto-updater
    if (autoUpdaterService) {
      autoUpdaterService.destroy();
    }
    
    // TODO: Add cleanup logic here (save data, close connections, etc.)
    
    // Allow the window to close
    if (mainWindow) {
      mainWindow.destroy();
    }
  });
}

// Minimal MIME type detector based on file extension
function detectMimeType(filePath: string): string {
  try {
    const ext = (path.extname(filePath) || '').toLowerCase();
    switch (ext) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.webp':
        return 'image/webp';
      case '.gif':
        return 'image/gif';
      case '.mp4':
        return 'video/mp4';
      case '.mov':
        return 'video/quicktime';
      case '.json':
        return 'application/json';
      default:
        return 'application/octet-stream';
    }
  } catch {
    return 'application/octet-stream';
  }
}

// Lightweight persistence verification on startup
async function verifyPersistenceOnStartup() {
  try {
    const samples = await databaseService.getSamples('user-123');
    const sampleCount = Array.isArray(samples) ? samples.length : 0;
    console.log(`🔍 Persistence check: ${sampleCount} samples found`);

    // For each sample, log slide counts (limit to first 5 samples for brevity)
    const sampleSubset = (samples || []).slice(0, 5);
    for (const s of sampleSubset) {
      const slides = await databaseService.getSlides(s.id);
      const slideCount = Array.isArray(slides) ? slides.length : 0;
      console.log(`  - Sample ${s.id} (${s.name}): ${slideCount} slides`);
    }
  } catch (err) {
    console.warn('⚠️ Persistence verification failed:', err);
  }
}

/**
 * Initialize the application
 * This function sets up the app lifecycle and creates the main window
 */
function initializeApp(): void {
  // Initialize services
  console.log('🔧 Initializing services...');
  
  // This method will be called when Electron has finished initialization
  app.whenReady().then(async () => {
    // Attempt to load stored API key from Keychain on startup
    try {
      if (keytar && !API_KEY) {
        const storedKey = await keytar.getPassword(KEYTAR_SERVICE, 'api-key');
        if (storedKey && typeof storedKey === 'string' && storedKey.trim().length > 0) {
          API_KEY = storedKey.trim();
          updateApiKey(API_KEY);
          refreshCloudSyncAuthState();
          console.log('🔑 Loaded API key from Keychain');
        }
      }
    } catch (e) {
      console.warn('⚠️ Could not load API key from Keychain:', (e as Error).message);
    }

    await restoreAuthSessionFromKeychain();

    createWindow();
    // Verify persistence after window creation for visibility into DB state
    verifyPersistenceOnStartup();

    // Initialize camera service - try real camera service first, fallback to mock if it fails
    let isRealCamera = false;
    try {
      // Try to initialize the real camera service regardless of environment
      cameraService = new CameraSDKService(storageService, databaseService, mainWindow || undefined);
      isRealCamera = true;
      console.log('✅ Camera service initialized (real)');
    } catch (error) {
      // If the real camera service fails, use the mock camera service as fallback
      console.warn('⚠️ Could not initialize real camera service:', error);
      const MockCameraService = require('./services/mock-camera').default;
      cameraService = new MockCameraService(storageService, databaseService, mainWindow || undefined);
      console.log('✅ Camera service initialized (mock fallback)');
    }
    
    // Initialize cloud sync module with current auth state
    refreshCloudSyncAuthState();
    startAuthRefreshTimer();
    console.log('☁️ Cloud sync module initialized');
    
    // Inject cloud sync config into camera service for automatic uploads
    if (cameraService && typeof (cameraService as any).setCloudSyncConfig === 'function') {
      resolveActiveUserId()
        .then((userId) => {
          (cameraService as any).setCloudSyncConfig({
            bucket: resolveMediaBucket(),
            userId,
            buildCloudPath: buildCloudMediaPath
          });
          console.log('☁️ Camera service cloud sync configured');
        })
        .catch((err) => {
          console.warn('⚠️ Failed to resolve userId for initial camera cloud sync config:', (err as Error).message);
          (cameraService as any).setCloudSyncConfig({
            bucket: resolveMediaBucket(),
            userId: null,
            buildCloudPath: buildCloudMediaPath
          });
        });
    }

    // Register central IPC handlers for camera operations
    function setupCameraIpcHandlers() {
      // Camera detection
      ipcMain.handle('camera:get-available', () => cameraService.getAvailableCameras());
      
      // Camera connection and status
      ipcMain.handle('camera:get-status', () => cameraService.getStatus());
      ipcMain.handle('camera:connect', (_event, cameraId) => cameraService.connectToCamera(cameraId));
      ipcMain.handle('camera:disconnect', () => cameraService.disconnectCamera());
      
      // Camera preview and streaming
      ipcMain.handle('camera:start-preview', () => cameraService.startCameraPreview());
      ipcMain.handle('camera:stop-preview', () => cameraService.stopCameraPreview());
      
      // Image capture - available in both real and mock
      ipcMain.handle('camera:capture-still-image', (_event, options) => cameraService.captureStillImage(options));
      ipcMain.handle('camera:capture-image', (_event, options) => cameraService.captureImage(options));
      ipcMain.handle('camera:capture-video', (_event, duration, options) => cameraService.captureVideo(duration, options));
      ipcMain.handle('camera:capture-video-mp4', (_event, duration, options) => cameraService.captureVideoMP4(duration, options));
      ipcMain.handle('camera:get-still-resolutions', () => cameraService.getStillResolutions());
      
      // Settings - available in both
      ipcMain.handle('camera:get-exposure', () => cameraService.getExposure());
      ipcMain.handle('camera:set-exposure', (_event, exposure) => cameraService.setExposure(exposure));
      ipcMain.handle('camera:update-settings', (_event, settings) => cameraService.updateSettings(settings));
      
      // Stream info
      if (isRealCamera) {
        ipcMain.handle('camera:get-stream', () => (cameraService as CameraSDKService).getCameraStream());
        ipcMain.handle('camera:get-stream-info', () => (cameraService as CameraSDKService).getCameraStream());
        ipcMain.handle('camera:get-latest-frame', () => (cameraService as CameraSDKService).getLatestFrame());
        
        // Advanced features only in real implementation
        ipcMain.handle('camera:set-frame-callback', (event, callbackId) => {
          return (cameraService as CameraSDKService).setFrameCallbackForRenderer(event.sender, callbackId);
        });
        ipcMain.handle('camera:set-frame-skip', (event, interval) => 
          (cameraService as CameraSDKService).setFrameSkipInterval(interval));
        ipcMain.handle('camera:get-frame-skip', () => 
          (cameraService as CameraSDKService).getFrameSkipSettings());
      } else {
        // Mock implementations for stream info
        ipcMain.handle('camera:get-stream', () => ({}));
        ipcMain.handle('camera:get-stream-info', () => ({ 
          type: 'mock', 
          useWebAPI: false,
          captureMethod: 'mock_capture'
        }));
        ipcMain.handle('camera:get-latest-frame', () => null);
      }
    }
    
    // Set up IPC handlers
    setupCameraIpcHandlers();
    console.log('✅ Camera IPC handlers registered');
    
    console.log('🎉 All services initialized successfully');
    
    // Register a custom protocol to securely serve media files
    // This allows us to use a strict CSP while still loading local resources
    protocol.registerFileProtocol('media', (request, callback) => {
      const url = request.url.substr(8); // Strip away the 'media://'
      const decodedPath = decodeURI(url);
      const absolutePath = path.normalize(path.join(app.getPath('userData'), 'media', decodedPath));
      
      // Ensure the path is within the allowed media directory to prevent directory traversal attacks
      const mediaDir = path.normalize(path.join(app.getPath('userData'), 'media'));
      if (!absolutePath.startsWith(mediaDir)) {
        console.error('❌ Security violation: Attempted to access file outside of media directory:', absolutePath);
        return callback({ error: -6 }); // -6 corresponds to FILE_NOT_FOUND
      }
      
      callback({ path: absolutePath });
    });

    // Set up content security policy now that the app is ready
    setupContentSecurityPolicy();
    setupIpcHandlers();
    setupSecurity();

    // On macOS, re-create window when dock icon is clicked
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  // Quit when all windows are closed, except on macOS
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // Handle app quit event
  app.on('before-quit', () => {
    if (authRefreshTimer) {
      clearInterval(authRefreshTimer);
      authRefreshTimer = null;
    }
    // TODO: Add cleanup logic here
    console.log('Application is quitting...');
  });

  // Handle app quit event
  app.on('quit', () => {
    // TODO: Add final cleanup logic here
    console.log('Application has quit');
  });
}

/**
 * Set up Content Security Policy
 * This function configures the CSP to allow loading local media files
 */
function setupContentSecurityPolicy(): void {
  const userDataPath = app.getPath('userData');
  
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string[]> = {
      ...details.responseHeaders,
      'Content-Security-Policy': [
        `default-src 'self'; script-src 'self' 'unsafe-inline' https://js.stripe.com https://m.stripe.network blob:; worker-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: media: https://*.stripe.com; media-src 'self' blob: media:; frame-src https://js.stripe.com https://hooks.stripe.com https://m.stripe.network; ` +
        `connect-src 'self' http://localhost:5173 http://localhost:8000 http://localhost:8800 https://www.deepsoil.ai https://api.deepsoil.ai https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://r.stripe.com https://m.stripe.com https://m.stripe.network https: ws: wss:;`
      ]
    };
    // Dev CORS relaxor only for our API host to avoid duplicating headers on Supabase
    if (process.env.NODE_ENV === 'development') {
      try {
        const reqUrl = new URL(details.url);
        const apiBase = resolveApiBase();
        const apiHost = new URL(apiBase).hostname;
        const allowedHosts = new Set([apiHost, 'localhost', '127.0.0.1', 'api.deepsoil.ai', 'www.deepsoil.ai']);
        if (allowedHosts.has(reqUrl.hostname)) {
          headers['Access-Control-Allow-Origin'] = [`http://localhost:5173`];
          headers['Access-Control-Allow-Headers'] = ['Content-Type, Authorization'];
          headers['Access-Control-Allow-Methods'] = ['GET,POST,DELETE,OPTIONS'];
        }
      } catch {}
    }
    callback({ responseHeaders: headers });
  });
}

/**
 * Set up IPC handlers for main process communication
 * This function sets up secure communication between main and renderer processes
 */
function setupIpcHandlers(): void {
  // Example IPC handler for getting app version
  ipcMain.handle('app:get-version', () => {
    return app.getVersion();
  });

  // Example IPC handler for getting app name
  ipcMain.handle('app:get-name', () => {
    return app.getName();
  });
  
  // Comprehensive app info handler
  ipcMain.handle('get-app-info', () => {
    return {
      version: app.getVersion(),
      appName: app.getName(),
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      platform: process.platform,
      arch: process.arch
    };
  });

  // Example IPC handler for getting app path
  ipcMain.handle('app:get-path', () => {
    return app.getPath('userData');
  });

  // Database IPC handlers
  ipcMain.handle('database:create-sample', async (event, sample) => {
    try {
      const baseSample = { ...sample };
      const sampleId = baseSample.id || crypto.randomUUID();
      baseSample.id = sampleId;

      // Enforce authenticated user ownership; never trust renderer-supplied user_id
      try {
        const realUserId = await resolveActiveUserId();
        if (realUserId) {
          baseSample.user_id = realUserId;
        }
      } catch {
        // fall back to provided user_id if auth resolution fails
      }

      const shouldCloudFirst = baseSample.status === 'planned';
      let createdViaCloudFirst = false;

      if (shouldCloudFirst) {
        const tenant = tenantDbManager?.getActiveTenant() || null;
        const cloudPayload = {
          id: sampleId,
          user_id: baseSample.user_id,
          organization_id: tenant?.organization_id ?? baseSample.organization_id ?? null,
          farm_id: tenant?.farm_id ?? baseSample.farm_id ?? null,
          project_id: tenant?.project_id ?? baseSample.project_id ?? null,
          field_id: baseSample.field_id ?? null,
          plot_id: baseSample.plot_id ?? null,
          name: baseSample.name,
          description: baseSample.description ?? null,
          location: baseSample.location ?? null,
          collection_date: baseSample.collection_date,
          sample_type: baseSample.sample_type,
          status: baseSample.status ?? 'planned',
          lab_status: baseSample.lab_status ?? null,
          processing_lab_id: baseSample.processing_lab_id ?? null,
          version: 1
        };
        const cloudResult = await sampleCloudClient.createSampleViaSyncChanges(cloudPayload);
        if (cloudResult.ok) {
          createdViaCloudFirst = true;
        } else {
          try {
            const windows = BrowserWindow.getAllWindows();
            const entry = { ts: new Date().toISOString(), message: 'sample:create-cloud-first failed', data: { status: cloudResult.status, error: cloudResult.error } };
            windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
          } catch {}
        }
      }

      const createdSample = await databaseService.createSample({
        ...baseSample,
        sync_status: createdViaCloudFirst ? 'synced' : baseSample.sync_status
      });
      
      // Also create the storage directory for the new sample using the shared storage service
      try {
        await storageService.createSampleDirectory(createdSample.id, createdSample.name);
        console.log(`✅ Created storage directory for new sample: ${createdSample.name}`);
      } catch (storageError) {
        console.warn('⚠️ Failed to create storage directory for new sample:', storageError);
        // Don't fail sample creation if storage directory creation fails
      }
      
      // Broadcast sample update to all renderer windows
      try {
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          win.webContents.send('sample:update', { action: 'created', sample: createdSample });
        });
      } catch (broadcastErr) {
        console.warn('⚠️ Failed to broadcast sample update:', broadcastErr);
      }
      // Enqueue outbox for sample create
      if (!createdViaCloudFirst) {
        try {
          await databaseService.enqueueOutbox('created', 'sample', createdSample.id, {
            organization_id: createdSample.organization_id,
            farm_id: createdSample.farm_id,
            project_id: createdSample.project_id,
            field_id: createdSample.field_id,
            plot_id: createdSample.plot_id,
            name: createdSample.name,
            description: createdSample.description,
            location: createdSample.location,
            collection_date: createdSample.collection_date,
            sample_type: createdSample.sample_type,
            user_id: createdSample.user_id,
            status: createdSample.status,
            lab_status: createdSample.lab_status,
            processing_lab_id: createdSample.processing_lab_id
          }, createdSample.version ?? 1, createdSample.updated_at);
        } catch (e) {
          console.warn('⚠️ Failed to enqueue sample outbox:', e);
        }
      }
      return createdSample;
    } catch (error) {
      console.error('Error creating sample:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-sample', async (event, id) => {
    try {
      return await databaseService.getSample(id);
    } catch (error) {
      console.error('Error getting sample:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-samples', async (event, userId) => {
    try {
      return await databaseService.getSamples(userId);
    } catch (error) {
      console.error('Error getting samples:', error);
      throw error;
    }
  });

  ipcMain.handle('database:delete-sample', async (event, id) => {
    try {
      return await databaseService.deleteSample(id);
    } catch (error) {
      console.error('Error deleting sample:', error);
      throw error;
    }
  });

  ipcMain.handle('database:update-sample', async (event, id: string, updates: any) => {
    try {
      const updatedSample = await databaseService.updateSample(id, updates);
      if (!updatedSample) {
        throw new Error(`Sample not found: ${id}`);
      }

      // Attempt cloud-first update via /sync/changes
      let cloudOk = false;
      try {
        const result = await sampleCloudClient.updateSampleViaSyncChanges({
          id: updatedSample.id,
          version: updatedSample.version ?? 1,
          data: {
            name: updatedSample.name,
            description: updatedSample.description ?? null,
            location: updatedSample.location ?? null,
            collection_date: updatedSample.collection_date,
            sample_type: updatedSample.sample_type,
            status: updatedSample.status ?? null,
            lab_status: updatedSample.lab_status ?? null,
            processing_lab_id: updatedSample.processing_lab_id ?? null,
            organization_id: updatedSample.organization_id ?? null,
            farm_id: updatedSample.farm_id ?? null,
            project_id: updatedSample.project_id ?? null,
            field_id: updatedSample.field_id ?? null,
            plot_id: updatedSample.plot_id ?? null,
            user_id: updatedSample.user_id
          }
        });
        cloudOk = result.ok;
        if (cloudOk) {
          // Mark as synced locally
          await databaseService.updateSample(id, { sync_status: 'synced', last_synced_at: new Date().toISOString() });
          console.log(`✅ Sample ${id} updated & synced to cloud`);
        }
      } catch (e) {
        console.warn('⚠️ Cloud update failed, falling back to outbox:', e);
      }

      // If cloud failed, enqueue to outbox for later sync
      if (!cloudOk) {
        try {
          await databaseService.enqueueOutbox('updated', 'sample', updatedSample.id, updatedSample, updatedSample.version ?? 1, updatedSample.updated_at);
        } catch (e) {
          console.warn('⚠️ Failed to enqueue sample update outbox:', e);
        }
      }

      // Broadcast update to all renderer windows
      try {
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          win.webContents.send('sample:update', { action: 'updated', sample: updatedSample });
        });
      } catch { /* non-fatal */ }

      return updatedSample;
    } catch (error) {
      console.error('Error updating sample:', error);
      throw error;
    }
  });

  ipcMain.handle('database:create-slide', async (event, slide) => {
    const sample = await databaseService.getSample(slide.sample_id);
    const createdSlide = await databaseService.createSlide(slide);
    
    // Create slide directory upon creation
    try {
      if (sample) {
        await storageService.createSlideDirectory(slide.sample_id, createdSlide.id, createdSlide.description, sample.name, createdSlide.slide_number);
      } else {
        await storageService.createSlideDirectory(slide.sample_id, createdSlide.id, createdSlide.description);
      }
    } catch (error) {
      console.warn('⚠️ Failed to create storage directory for new slide:', error);
      // Don't fail slide creation if storage directory creation fails
    }
    
    // Broadcast slide update to all renderer windows
    try {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        win.webContents.send('slide:update', { action: 'created', slide: createdSlide });
      });
    } catch (broadcastErr) {
      console.warn('⚠️ Failed to broadcast slide update:', broadcastErr);
    }
    // Enqueue outbox for slide create
    try {
      await databaseService.enqueueOutbox('created', 'slide', createdSlide.id, {
        sample_id: createdSlide.sample_id,
        name: createdSlide.name,
        slide_number: createdSlide.slide_number,
        description: createdSlide.description,
        status: 'draft',
        source: 'desktop'
      }, 1, createdSlide.updated_at);
    } catch (e) {
      console.warn('⚠️ Failed to enqueue slide outbox:', e);
    }
    return createdSlide;
  });

  ipcMain.handle('database:get-slides', async (event, sampleId) => {
    try {
      return await databaseService.getSlides(sampleId);
    } catch (error) {
      console.error('Error getting slides:', error);
      throw error;
    }
  });

  ipcMain.handle('slide:get', async (event, id) => {
    try {
      return await databaseService.getSlide(id);
    } catch (error) {
      console.error('Error getting slide:', error);
      throw error;
    }
  });

  ipcMain.handle('slide:update', async (event, id, updates) => {
    try {
      const updatedSlide = await databaseService.updateSlide(id, updates);
      
      // Broadcast slide update to all renderer windows
      try {
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          win.webContents.send('slide:update', { action: 'updated', slide: updatedSlide });
        });
      } catch (broadcastErr) {
        console.warn('⚠️ Failed to broadcast slide update:', broadcastErr);
      }
      
      return updatedSlide;
    } catch (error) {
      console.error('Error updating slide:', error);
      throw error;
    }
  });

  ipcMain.handle('slide:delete', async (event, id) => {
    try {
      const result = await databaseService.deleteSlide(id);
      
      // Broadcast slide deletion to all renderer windows
      try {
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          win.webContents.send('slide:update', { action: 'deleted', slideId: id });
        });
      } catch (broadcastErr) {
        console.warn('⚠️ Failed to broadcast slide deletion:', broadcastErr);
      }
      
      return result;
    } catch (error) {
      console.error('Error deleting slide:', error);
      throw error;
    }
  });

  // App-level verification IPC
  ipcMain.handle('app:verify-persistence', async () => {
    try {
      await verifyPersistenceOnStartup();
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  });

  ipcMain.handle('database:create-frame', async (event, frame) => {
    try {
      const created = await databaseService.createFrame(frame);
      // Enqueue outbox for write sync of frame
      try {
        await databaseService.enqueueOutbox('created', 'frame', created.id, {
          sample_id: created.sample_id,
          slide_id: created.slide_id,
          gridPosition: created.gridPosition,
          depth_level: created.depth_level,
          image_number: created.image_number,
          file_path: created.file_path,
          file_type: created.file_type,
          metadata: created.metadata,
          source: 'desktop'
        }, 1, created.updated_at);
      } catch (e) {
        console.warn('⚠️ Failed to enqueue frame outbox:', e);
      }
      return created;
    } catch (error) {
      console.error('Error creating frame:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-frames', async (event, slideId) => {
    try {
      return await databaseService.getFrames(slideId);
    } catch (error) {
      console.error('Error getting frames:', error);
      throw error;
    }
  });

  ipcMain.handle('database:generate-filename', async (event, params) => {
    try {
      return await databaseService.generateFileName(params);
    } catch (error) {
      console.error('Error generating filename:', error);
      throw error;
    }
  });

  ipcMain.handle('database:create-media-file', async (event, mediaFile) => {
    try {
      const created = await databaseService.createMediaFile(mediaFile);
      const bucket = resolveMediaBucket();
      const userId = await resolveActiveUserId();
      const cloudPath = buildCloudMediaPath({ filename: created.filename, sampleId: created.sampleId, slideId: created.slideId, gridPosition: created.gridPosition, depthLevel: created.depthLevel }, userId);
      // Resolve farm key from sample context so media goes to the sample OWNER's account
      let farmKey: string | undefined;
      try {
        const sample = await databaseService.getSample(created.sampleId);
        if (sample && (sample as any).farm_id) {
          const conn = FarmConnections.getConnectionByOwner((sample as any).farm_id);
          if (conn) farmKey = conn.apiKey;
        }
      } catch { /* best-effort */ }
      // Automatic background upload to cloud
      try {
        const destPath = cloudPath;
        const res = await performCloudUpload(bucket, destPath, created.filePath, farmKey);
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          win.webContents.send('media:upload-status', { id: created.id, ok: res.ok, path: res.path || destPath, error: res.error || null });
        });

        if (res.ok) {
          const link = await linkUploadedMedia({
            bucket,
            path: res.path || destPath,
            mime: created.fileType,
            size: created.fileSize,
            metadata: created.metadata,
            entityType: 'slide',
            entityId: created.slideId,
            sampleId: created.sampleId,
            slideId: created.slideId,
            gridPosition: created.gridPosition,
            depthLevel: created.depthLevel,
            mediaNumber: created.mediaNumber,
            farmKey,
          });
          const windows2 = BrowserWindow.getAllWindows();
          windows2.forEach(win => {
            win.webContents.send('media:link-status', { id: created.id, ok: link.ok, path: res.path || destPath, error: link.error || null });
          });
        }
      } catch (uplErr) {
        console.warn('⚠️ Auto upload scheduling failed:', uplErr);
      }
      return created;
    } catch (error) {
      console.error('Error creating media file:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-media-for-grid-position', async (event, sampleId, slideId, gridPosition) => {
    try {
      return await databaseService.getMediaForGridPosition(sampleId, slideId, gridPosition);
    } catch (error) {
      console.error('Error getting media for grid position:', error);
      throw error;
    }
  });

  // Recent media listing for simple UI hook
  ipcMain.handle('database:get-recent-media', async (_event, limit?: number) => {
    try {
      const windows = BrowserWindow.getAllWindows();
      const sendDiag = (message: string, data?: any) => {
        const entry = { ts: new Date().toISOString(), message, data };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      };
      if (typeof (databaseService as any).getRecentMedia === 'function') {
        const rows = await (databaseService as any).getRecentMedia(limit || 10);
        sendDiag('database:get-recent-media', { count: (rows || []).length });
        return rows;
      }
      sendDiag('database:get-recent-media: unavailable');
      return [];
    } catch (error) {
      console.error('Error getting recent media:', error);
      throw error;
    }
  });

  // Upload a specific media by id (builds path internally)
  ipcMain.handle('cloud:upload-media-by-id', async (_event, mediaId: string) => {
    try {
      if (!mediaId) return { ok: false, error: 'Missing mediaId' };
      const media = await (databaseService as any).getMediaFile?.(mediaId) || await (databaseService as any).getMedia?.(mediaId);
      if (!media) return { ok: false, error: 'Media not found' };
      const bucket = resolveMediaBucket();
      const userId = await resolveActiveUserId();
      const destPath = buildCloudMediaPath({ filename: media.filename, sampleId: media.sampleId, slideId: media.slideId, gridPosition: media.gridPosition, depthLevel: media.depthLevel }, userId);
      // Resolve farm key from sample context
      let farmKey: string | undefined;
      try {
        const sample = await databaseService.getSample(media.sampleId);
        if (sample && (sample as any).farm_id) {
          const conn = FarmConnections.getConnectionByOwner((sample as any).farm_id);
          if (conn) farmKey = conn.apiKey;
        }
      } catch { /* best-effort */ }
      const res = await performCloudUpload(bucket, destPath, media.filePath, farmKey);
      if (res.ok) {
        await linkUploadedMedia({
          bucket,
          path: res.path || destPath,
          mime: media.fileType,
          size: media.fileSize,
          metadata: media.metadata,
          entityType: 'slide',
          entityId: media.slideId,
          sampleId: media.sampleId,
          slideId: media.slideId,
          gridPosition: media.gridPosition,
          depthLevel: media.depthLevel,
          mediaNumber: media.mediaNumber,
          farmKey,
        });
      }
      return res;
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

  ipcMain.handle('database:get-media-for-slide', async (event, sampleId, slideId) => {
    try {
      return await databaseService.getMediaForSlide(sampleId, slideId);
    } catch (error) {
      console.error('Error getting media for slide:', error);
      throw error;
    }
  });

  // Organism annotations IPC
  ipcMain.handle('database:create-organism-annotation', async (_event, annotation) => {
    try {
      return await databaseService.createOrganismAnnotation(annotation);
    } catch (error) {
      console.error('Error creating organism annotation:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-organisms-for-media', async (_event, mediaId) => {
    try {
      return await databaseService.getOrganismsForMedia(mediaId);
    } catch (error) {
      console.error('Error getting organisms for media:', error);
      throw error;
    }
  });

  // Microscope settings IPC
  ipcMain.handle('database:upsert-microscope-settings', async (_event, settings) => {
    try {
      return await databaseService.upsertMicroscopeSettings(settings);
    } catch (error) {
      console.error('Error upserting microscope settings:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-microscope-settings', async (_event, mediaId) => {
    try {
      return await databaseService.getMicroscopeSettingsForMedia(mediaId);
    } catch (error) {
      console.error('Error getting microscope settings:', error);
      throw error;
    }
  });

  ipcMain.handle('database:upsert-slide-defaults', async (_event, slideId, settings) => {
    try {
      return await databaseService.upsertSlideDefaults(slideId, settings);
    } catch (error) {
      console.error('Error upserting slide defaults:', error);
      throw error;
    }
  });

  ipcMain.handle('database:get-slide-defaults', async (_event, slideId) => {
    try {
      return await databaseService.getSlideDefaults(slideId);
    } catch (error) {
      console.error('Error getting slide defaults:', error);
      throw error;
    }
  });

  // File system IPC handlers
  ipcMain.handle('filesystem:save-media', async (event, sourcePath, params) => {
    try {
      return await fileSystemService.saveMediaFile(sourcePath, params);
    } catch (error) {
      console.error('Error saving media file:', error);
      throw error;
    }
  });

  ipcMain.handle('filesystem:get-sample-media', async (event, sampleId) => {
    try {
      return await fileSystemService.getSampleMedia(sampleId);
    } catch (error) {
      console.error('Error getting sample media:', error);
      throw error;
    }
  });

  ipcMain.handle('filesystem:delete-media', async (event, filePath) => {
    try {
      return await fileSystemService.deleteMediaFile(filePath);
    } catch (error) {
      console.error('Error deleting media file:', error);
      throw error;
    }
  });

  ipcMain.handle('filesystem:get-storage-stats', async (event) => {
    try {
      return await fileSystemService.getStorageStats();
    } catch (error) {
      console.error('Error getting storage stats:', error);
      throw error;
    }
  });

  ipcMain.handle('filesystem:export-sample', async (event, sampleId, exportPath) => {
    try {
      return await fileSystemService.exportSampleData(sampleId, exportPath);
    } catch (error) {
      console.error('Error exporting sample data:', error);
      throw error;
    }
  });

  ipcMain.handle('filesystem:import-media', async (event, sourcePaths, params) => {
    try {
      return await fileSystemService.importMediaFiles(sourcePaths, params);
    } catch (error) {
      console.error('Error importing media files:', error);
      throw error;
    }
  });

  const routeDeltaByTenant = async (delta: any) => {
    if (!tenantDbManager || typeof (tenantDbManager as any).getAllServices !== 'function') {
      return await databaseService.saveSyncDelta(delta);
    }

    const activeInfo = (tenantDbManager as any).getActiveServiceInfo?.() || { key: 'active', service: databaseService };
    const allServices: Array<{ key: string; service: any }> = (tenantDbManager as any).getAllServices?.() || [activeInfo];
    const sampleTenantCache = new Map<string, { key: string; service: any }>();
    const slideTenantCache = new Map<string, { key: string; service: any }>();

    const buckets = new Map<string, { service: any; delta: any }>();

    const ensureBucket = (key: string, service: any): { service: any; delta: any } => {
      if (!buckets.has(key)) {
        buckets.set(key, {
          service,
          delta: {
            since: delta.since ?? null,
            cursor: delta.cursor ?? null,
            hasMore: delta.hasMore ?? false,
            limit: delta.limit ?? null,
            created: [],
            updated: [],
            tombstones: []
          }
        });
      }
      return buckets.get(key) as { service: any; delta: any };
    };

    const findTenantForSampleId = async (sampleId: string) => {
      if (sampleTenantCache.has(sampleId)) return sampleTenantCache.get(sampleId) || null;
      for (const entry of allServices) {
        // eslint-disable-next-line no-await-in-loop
        const found = await entry.service.getSample(sampleId).catch(() => null);
        if (found) {
          const match = { key: entry.key, service: entry.service };
          sampleTenantCache.set(sampleId, match);
          return match;
        }
      }
      return null;
    };

    const findTenantForSlideId = async (slideId: string) => {
      if (slideTenantCache.has(slideId)) return slideTenantCache.get(slideId) || null;
      for (const entry of allServices) {
        // eslint-disable-next-line no-await-in-loop
        const found = await entry.service.getSlide(slideId).catch(() => null);
        if (found) {
          const match = { key: entry.key, service: entry.service };
          slideTenantCache.set(slideId, match);
          return match;
        }
      }
      return null;
    };

    const resolveTenantForRecord = async (rec: any) => {
      if (rec?.type === 'sample') {
        const orgId = rec?.data?.organization_id ?? null;
        const farmId = rec?.data?.farm_id ?? null;
        if (orgId || farmId) {
          return (tenantDbManager as any).getServiceForTenant(orgId, farmId);
        }
        const existing = await findTenantForSampleId(rec.id);
        if (existing) return existing;
      }

      if (rec?.type === 'slide') {
        const sampleId = rec?.data?.sample_id;
        if (sampleId) {
          const sampleTenant = await findTenantForSampleId(sampleId);
          if (sampleTenant) return sampleTenant;
        }
        const slideTenant = await findTenantForSlideId(rec.id);
        if (slideTenant) return slideTenant;
      }

      return activeInfo;
    };

    for (const rec of delta?.created || []) {
      const tenantInfo = await resolveTenantForRecord(rec);
      const bucket = ensureBucket(tenantInfo.key, tenantInfo.service);
      bucket.delta.created.push(rec);
    }

    for (const rec of delta?.updated || []) {
      const tenantInfo = await resolveTenantForRecord(rec);
      const bucket = ensureBucket(tenantInfo.key, tenantInfo.service);
      bucket.delta.updated.push(rec);
    }

    for (const rec of delta?.tombstones || []) {
      let tenantInfo = activeInfo;
      if (rec?.type === 'sample') {
        tenantInfo = (await findTenantForSampleId(rec.id)) || activeInfo;
      } else if (rec?.type === 'slide') {
        tenantInfo = (await findTenantForSlideId(rec.id)) || activeInfo;
      }
      const bucket = ensureBucket(tenantInfo.key, tenantInfo.service);
      bucket.delta.tombstones.push(rec);
    }

    let created = 0;
    let updated = 0;
    let deleted = 0;
    for (const entry of buckets.values()) {
      // eslint-disable-next-line no-await-in-loop
      const res = await entry.service.saveSyncDelta(entry.delta);
      created += res?.created ?? 0;
      updated += res?.updated ?? 0;
      deleted += res?.deleted ?? 0;
    }

    return { created, updated, deleted, cursor: delta?.cursor ?? null };
  };

  // Sync delta application
  ipcMain.handle('sync:apply-delta', async (_event, delta) => {
    try {
      return await routeDeltaByTenant(delta);
    } catch (error) {
      console.error('Error applying sync delta:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:get-stats', async () => {
    try {
      return await databaseService.getSyncStats();
    } catch (error) {
      console.error('Error getting sync stats:', error);
      throw error;
    }
  });

  // Alignment IPC
  ipcMain.handle('alignment:get-status', async (_event, userId) => {
    try {
      return await databaseService.getAlignmentStatus(userId || 'sync');
    } catch (error) {
      console.error('Error getting alignment status:', error);
      throw error;
    }
  });

  // Outbox / conflicts IPC
  ipcMain.handle('sync:enqueue', async (_event, item) => {
    try {
      const { op, type, entityId, payload, version, updatedAt } = item;
      return await databaseService.enqueueOutbox(op, type, entityId, payload, version, updatedAt);
    } catch (error) {
      console.error('Error enqueueing outbox item:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:get-conflicts', async () => {
    try {
      return await databaseService.getConflicts();
    } catch (error) {
      console.error('Error getting conflicts:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:resolve-conflict', async (_event, conflictId, action) => {
    try {
      await databaseService.resolveConflict(conflictId, action);
      return { ok: true };
    } catch (error) {
      console.error('Error resolving conflict:', error);
      throw error;
    }
  });

  // Periodic outbox worker
  // (API_BASE, API_KEY, AUTH_TOKEN) declared at top for wider scope
  const processOutboxForService = async (service: any, tenantKey: string, activeUserId: string | null) => {
    try {
      // Promote retryable error rows back to pending so they can be re-sent automatically.
      // Skip non-retryable errors (auth/quota/user-cancelled) and cap retries.
      try {
        const errored = await service.getOutbox?.('error', 200);
        const maxAutoRetries = 8;
        let promoted = 0;

        for (const row of errored || []) {
          const retries = Number(row?.retries || 0);
          const lastError = String(row?.last_error || '').toUpperCase();
          const isNonRetryable =
            lastError.includes('AUTH_REQUIRED') ||
            lastError.includes('QUOTA_EXCEEDED') ||
            lastError.includes('FREE TIER') ||
            lastError.includes('RATE LIMIT') ||
            lastError.includes('CANCELLED BY USER');

          if (isNonRetryable) continue;
          if (retries >= maxAutoRetries) continue;

          await service.retryOutboxItem(row.id);
          promoted += 1;
        }

        if (promoted > 0) {
          console.log(`🔁 Outbox worker (${tenantKey}): re-queued ${promoted} retryable error item(s)`);
        }
      } catch (retryPrepErr) {
        console.warn(`⚠️ Outbox worker (${tenantKey}): failed preparing error retries`, retryPrepErr);
      }

      const pending = await service.getPendingOutbox(50);
      if (pending.length === 0) return;

      await service.incrementMetric?.('attempts', pending.length);
      console.log(`🛰️ Outbox worker (${tenantKey}): processing ${pending.length} item(s)`);

      const created = pending.filter((p: any) => p.op === 'created').map((p: any) => {
        const data = { ...(p.payload || {}) };
        if (activeUserId && !data.user_id) data.user_id = activeUserId;
        return { id: p.entity_id, type: p.type, updatedAt: p.updated_at, version: p.version ?? 1, data };
      });
      const updated = pending.filter((p: any) => p.op === 'updated').map((p: any) => {
        const data = { ...(p.payload || {}) };
        if (activeUserId && !data.user_id) data.user_id = activeUserId;
        return { id: p.entity_id, type: p.type, updatedAt: p.updated_at, version: p.version ?? 1, data };
      });
      const deleted = pending.filter((p: any) => p.op === 'deleted').map((p: any) => ({ id: p.entity_id, type: p.type, deletedAt: p.updated_at, version: p.version ?? 1, user_id: activeUserId || null }));

      const buildSyncHeaders = (mode: 'jwt' | 'apiKey' | 'farmKey', farmKey?: string): Record<string, string> => {
        const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-Device-ID': getDeviceFingerprint() };
        if (mode === 'jwt' && AUTH_TOKEN) {
          h['Authorization'] = `Bearer ${AUTH_TOKEN}`;
        } else if (mode === 'apiKey' && API_KEY) {
          h['X-API-Key'] = API_KEY;
          h['Authorization'] = `ApiKey ${API_KEY}`;
        } else if (mode === 'farmKey' && farmKey) {
          h['X-API-Key'] = farmKey;
          h['Authorization'] = `ApiKey ${farmKey}`;
        }
        return h;
      };

      // Determine auth strategy per item: if item has a farm_id with a known connection
      // that has autoSubmit=true, AND the lab has no connected farms with autoSubmit on, 
      // skip auto-sync. Items without farm_id use lab JWT/API key.
      // Strategy: group by farm, send one batch per farm.

      const defaultAuthModes: Array<'jwt' | 'apiKey'> = [];
      if (AUTH_TOKEN) defaultAuthModes.push('jwt');
      if (API_KEY) defaultAuthModes.push('apiKey');

      // Separate items into farm-key groups and default group
      const itemToFarmKey = new Map<string, { key: string; connId: string }>();
      const defaultItems: any[] = [];
      const farmGroupItems = new Map<string, any[]>();

      for (const p of pending) {
        const farmId = p.payload?.farm_id;
        if (farmId) {
          const conn = FarmConnections.getConnectionByOwner(farmId);
          if (conn && conn.apiKey) {
            // Only auto-sync if autoSubmit is true
            if (!conn.autoSubmit) {
              // Skip — hold for manual send
              continue;
            }
            const key = conn.apiKey;
            itemToFarmKey.set(p.entity_id, { key, connId: conn.id });
            if (!farmGroupItems.has(key)) farmGroupItems.set(key, []);
            farmGroupItems.get(key)!.push(p);
            continue;
          }
        }
        // No farm context — use default auth
        defaultItems.push(p);
      }

      if (defaultAuthModes.length === 0 && farmGroupItems.size === 0) {
        return; // no auth available, no farm keys — can't send anything
      }

      // Collate into groups
      const groups: Array<{ label: string; items: any[]; authMode: 'jwt' | 'apiKey' | 'farmKey'; farmKey?: string }> = [];
      if (defaultItems.length > 0) {
        groups.push({ label: 'default', items: defaultItems, authMode: defaultAuthModes[0] || 'apiKey' });
      }
      for (const [key, items] of farmGroupItems) {
        groups.push({ label: `farm-key:${key.slice(0,12)}`, items, authMode: 'farmKey', farmKey: key });
      }

      let totalAccepted = 0;
      let totalUnaccepted = 0;

      for (const group of groups) {
        const groupItems = group.items;
        if (groupItems.length === 0) continue;

        const gCreated = groupItems.filter((p: any) => p.op === 'created').map((p: any) => {
          const data = { ...(p.payload || {}) };
          if (activeUserId && !data.user_id) data.user_id = activeUserId;
          return { id: p.entity_id, type: p.type, updatedAt: p.updated_at, version: p.version ?? 1, data };
        });
        const gUpdated = groupItems.filter((p: any) => p.op === 'updated').map((p: any) => {
          const data = { ...(p.payload || {}) };
          if (activeUserId && !data.user_id) data.user_id = activeUserId;
          return { id: p.entity_id, type: p.type, updatedAt: p.updated_at, version: p.version ?? 1, data };
        });
        const gDeleted = groupItems.filter((p: any) => p.op === 'deleted').map((p: any) => ({ id: p.entity_id, type: p.type, deletedAt: p.updated_at, version: p.version ?? 1, user_id: activeUserId || null }));

        const headers = buildSyncHeaders(group.authMode, group.farmKey);
        const resp = await fetch(`${API_BASE}/sync/changes`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ created: gCreated, updated: gUpdated, deleted: gDeleted }),
        });

        if (resp.status === 200) {
          const body = await resp.json().catch(() => ({ accepted: { created: 0, updated: 0, deleted: 0 }, message: 'OK' }));
          const acc = body.accepted || { created: 0, updated: 0, deleted: 0 };
          const acceptedIds = new Set<string>([...(acc.created || []), ...(acc.updated || []), ...(acc.deleted || [])].map(String));
          const acceptedRows = groupItems.filter((p: any) => acceptedIds.has(String(p.entity_id)));
          const unacceptedRows = groupItems.filter((p: any) => !acceptedIds.has(String(p.entity_id)));

          if (acceptedRows.length > 0) {
            await service.markOutboxResult(acceptedRows.map((p: any) => p.id), 'sent');
            // Increment sample count on farm connection
            if (group.farmKey) {
              for (const p of acceptedRows) {
                if (p.type === 'sample') {
                  const info = itemToFarmKey.get(p.entity_id);
                  if (info) FarmConnections.incrementSampleCount(info.connId);
                }
              }
            }
          }
          for (const row of unacceptedRows) {
            await service.markOutboxResult([row.id], 'error', 'SYNC_NOT_ACCEPTED_BY_SERVER');
            await service.retryOutboxItem(row.id);
          }
          totalAccepted += acceptedRows.length;
          totalUnaccepted += unacceptedRows.length;
          console.log(`🛰️ Outbox ${group.label}: accepted ${acceptedRows.length}, unaccepted ${unacceptedRows.length} (auth: ${group.authMode})`);
        } else {
          const text = (await resp.text()).slice(0, 200);
          await service.markOutboxResult(groupItems.map((p: any) => p.id), 'error', `HTTP ${resp.status}: ${text}`);
          totalUnaccepted += groupItems.length;
          console.warn(`⚠️ Outbox ${group.label}: failed with ${resp.status}`);
        }
      }

      await service.incrementMetric?.('successes', totalAccepted);
      await service.appendMetricsRun?.({ ts: new Date().toISOString(), batch_size: pending.length, status: totalUnaccepted > 0 ? 'partial' : 'ok', attempts: 1, successes: totalAccepted, conflicts: 0, errors: totalUnaccepted, auth_errors: 0 });
      await service.setLastOutboxRun?.();
    } catch (err) {
      console.error(`Outbox worker error (${tenantKey}):`, err);
      await service.incrementMetric?.('errors', 1);
      await service.appendMetricsRun?.({ ts: new Date().toISOString(), batch_size: 0, status: 'error', attempts: 1, successes: 0, conflicts: 0, errors: 1, auth_errors: 0 });
    }
  };

  async function processOutboxBatch() {
    try {
      // Resolve active user id from JWT (self-contained, no network call)
      let activeUserId: string | null = null;
      try {
        if (AUTH_TOKEN) {
          const parts = AUTH_TOKEN.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
            activeUserId = payload.sub || null;
          }
        }
      } catch {
        // ignore user resolution errors; proceed without user_id
      }

      let servicesToProcess: Array<{ key: string; service: any }> = [];
      if (tenantDbManager && typeof (tenantDbManager as any).getAllServices === 'function') {
        servicesToProcess = (tenantDbManager as any).getAllServices();
      }
      if (servicesToProcess.length === 0) {
        servicesToProcess = [{ key: 'active', service: databaseService }];
      }

      for (const entry of servicesToProcess) {
        // eslint-disable-next-line no-await-in-loop
        await processOutboxForService(entry.service, entry.key, activeUserId);
      }
    } catch (err) {
      console.error('Outbox worker error:', err);
    }
  }
  setInterval(processOutboxBatch, 5000);
  // Auth token IPC
  ipcMain.handle('auth:set-token', async (_event, token: string) => {
    AUTH_TOKEN = token || null;
    if (!AUTH_TOKEN) {
      REFRESH_TOKEN = null;
      await persistRefreshToken(null);
    }
    updateAuthToken(AUTH_TOKEN); // Keep cloudSync in sync
    refreshCloudSyncAuthState();
    try {
      if (cameraService && typeof (cameraService as any).setCloudSyncConfig === 'function') {
        (cameraService as any).setCloudSyncConfig({
          bucket: resolveMediaBucket(),
          userId: await resolveActiveUserId(),
          buildCloudPath: buildCloudMediaPath
        });
        console.log('☁️ Camera service cloud sync refreshed after auth:set-token');
      }
    } catch (syncConfigErr) {
      console.warn('⚠️ Failed to refresh camera cloud sync config on auth:set-token:', (syncConfigErr as Error).message);
    }
    // Broadcast updated auth state to all windows, resolving email if possible
    try {
      const windows = BrowserWindow.getAllWindows();
      const sendDiag = (message: string, data?: any) => {
        const entry = { ts: new Date().toISOString(), message, data };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      };
      if (AUTH_TOKEN) {
        let email: string | null = null;
        try {
          const parts = AUTH_TOKEN.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
            email = payload.email || payload.user_metadata?.email || null;
          }
        } catch {
          // ignore user lookup errors
        }
        sendDiag('auth:set-token → signed-in', { email, tokenTail: AUTH_TOKEN.slice(-8) });
        
        // Account switch notification
        try {
          const lastAccount = app.getPath('userData') + '/last_account.txt';
          let previousEmail: string | null = null;
          if (fs.existsSync(lastAccount)) {
            previousEmail = fs.readFileSync(lastAccount, 'utf8').trim();
          }
          
          if (previousEmail && previousEmail !== email) {
            sendDiag('auth:account-switch', { from: previousEmail, to: email });
            windows.forEach(win => {
              win.webContents.send('auth:account-switched', { 
                previousAccount: previousEmail, 
                currentAccount: email 
              });
            });
          }
          
          // Save current account
          fs.writeFileSync(lastAccount, email || '', 'utf8');
        } catch (accountErr) {
          console.warn('Could not track account switch:', accountErr);
        }
        
        // NOTE: Legacy orphan sample migration disabled.
        // Pre-existing samples with user_id='user-123' will NOT be assigned to the logged-in user.
        // Users should start fresh or manually import their data.
        // Original code looked for getSamples('user-123') and reassigned to authenticated user.
        
        // Auto-extract tenant context from JWT claims
        try {
          const parts = AUTH_TOKEN!.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
            const orgId = payload.app_metadata?.organization_id || payload.organization_id || null;
            const farmId = payload.app_metadata?.farm_id || payload.farm_id || null;
            if (orgId && tenantDbManager) {
              tenantDbManager.setActiveTenant({ organization_id: orgId, farm_id: farmId, project_id: null });
              sendDiag('auth:set-token → tenant set from JWT', { organization_id: orgId, farm_id: farmId });
            }
          }
        } catch {
          // JWT parsing is best-effort
        }
        windows.forEach(win => {
          win.webContents.send('auth:state', { status: 'signed-in', email, token: AUTH_TOKEN });
        });
      } else {
        sendDiag('auth:set-token → signed-out');
        windows.forEach(win => {
          win.webContents.send('auth:state', { status: 'signed-out' });
        });
      }
    } catch (broadcastErr) {
      console.warn('⚠️ Failed to broadcast auth:state on set-token:', (broadcastErr as Error).message);
    }
    return { ok: true };
  });
  ipcMain.handle('auth:get-token', async () => {
    return { token: AUTH_TOKEN };
  });

  ipcMain.handle('auth:get-user-id', async () => {
    const userId = await resolveActiveUserId();
    return { userId };
  });

  // Token refresh — use stored refresh token to get a new access token
  ipcMain.handle('auth:refresh-token', async () => {
    if (!REFRESH_TOKEN) return { ok: false, error: 'No refresh token available' };
    return refreshAuthTokenWithRefreshToken(REFRESH_TOKEN, 'manual');
  });

  // Extract user profile info (orgs, farms, roles) from JWT claims
  ipcMain.handle('auth:get-user-profile', async () => {
    try {
      if (!AUTH_TOKEN) return { ok: false, error: 'Not authenticated' };
      // Decode JWT payload (base64url → JSON), no signature verification needed
      const parts = AUTH_TOKEN.split('.');
      if (parts.length !== 3) return { ok: false, error: 'Invalid token format' };
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      return {
        ok: true,
        profile: {
          sub: payload.sub || null,
          email: payload.email || null,
          role: payload.role || null,
          // Supabase stores custom claims under app_metadata or user_metadata
          app_metadata: payload.app_metadata || {},
          user_metadata: payload.user_metadata || {},
          // Extract org/farm if present in custom claims
          organization_id: payload.app_metadata?.organization_id || payload.organization_id || null,
          farm_id: payload.app_metadata?.farm_id || payload.farm_id || null,
          organizations: payload.app_metadata?.organizations || [],
          plan: payload.app_metadata?.plan || payload.user_metadata?.plan || null,
          exp: payload.exp || null,
        }
      };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // List user's organizations and farms (calls cloud API when available, falls back to JWT claims)
  ipcMain.handle('auth:get-user-orgs', async () => {
    try {
      if (!AUTH_TOKEN) return { ok: false, error: 'Not authenticated', organizations: [] };
      // Call the tenant hierarchy endpoint
      try {
        const base = resolveApiBase().replace(/\/$/, '');
        const resp = await fetch(`${base}/tenant/hierarchy`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${AUTH_TOKEN}`,
            'Content-Type': 'application/json',
          }
        });
        if (resp.ok) {
          const body = await resp.json();
          // Map the response structure: organization → farms (gardens) → projects (facilities)
          const org = body.organization || body;
          const mapped = {
            id: org.id || org.organization_id || 'unknown',
            name: org.name || org.organization_name || 'My Organization',
            role: org.role || 'member',
            farms: (org.farms || org.gardens || []).map((f: any) => ({
              id: f.id || f.farm_id || f.garden_id || 'unknown',
              name: f.name || f.farm_name || f.garden_name || 'Unknown Farm',
              location: f.location || null,
              status: f.status || 'active',
              pending_samples: f.pending_samples || f.pendingSamples || 0,
              projects: (f.projects || f.facilities || []).map((p: any) => ({
                id: p.id || p.project_id || p.facility_id || 'unknown',
                name: p.name || p.project_name || p.facility_name || 'Unknown Project',
                status: p.status || 'active'
              }))
            }))
          };
          return { ok: true, organizations: [mapped], source: 'api' };
        }
        // If 404, endpoint doesn't exist yet — fall through to JWT
        if (resp.status !== 404) {
          console.warn(`⚠️ /tenant/hierarchy returned ${resp.status}`);
        }
      } catch (fetchErr) {
        console.warn('Error fetching tenant hierarchy:', fetchErr);
        // Network error — fall through to JWT
      }
      // Fallback: parse JWT claims for org/farm info
      const parts = AUTH_TOKEN.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        const orgs = payload.app_metadata?.organizations || [];
        const orgId = payload.app_metadata?.organization_id || payload.organization_id || null;
        const farmId = payload.app_metadata?.farm_id || payload.farm_id || null;
        if (orgs.length > 0) {
          return { ok: true, organizations: orgs, source: 'jwt' };
        }
        if (orgId) {
          return { ok: true, organizations: [{ id: orgId, name: 'My Organization', farms: farmId ? [{ id: farmId, name: 'My Farm' }] : [] }], source: 'jwt' };
        }
      }
      return { ok: true, organizations: [], source: 'none' };
    } catch (err) {
      return { ok: false, error: (err as Error).message, organizations: [] };
    }
  });

  // Lab workflow handlers
  ipcMain.handle('lab:set-active-lab', async (_event, labId: string) => {
    try {
      ACTIVE_LAB_ID = labId;
      return { ok: true, labId };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  ipcMain.handle('lab:get-active-lab', async () => {
    return { ok: true, labId: ACTIVE_LAB_ID };
  });

  ipcMain.handle('lab:claim-sample', async (_event, sampleId: string) => {
    try {
      if (!AUTH_TOKEN) return { ok: false, error: 'Not authenticated' };
      if (!ACTIVE_LAB_ID) return { ok: false, error: 'No active lab set' };
      const base = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${base}/labs/${ACTIVE_LAB_ID}/claim-sample`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${AUTH_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sampleId
        })
      });
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        return { ok: false, status: resp.status, error: body.error || body.message || `HTTP ${resp.status}` };
      }
      const body = await resp.json();
      return { ok: true, sample: body.sample || body };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Keychain credential helpers
  ipcMain.handle('auth:get-saved-credentials', async () => {
    try {
      if (!keytar) return { email: '', password: '' };
      const accounts = await keytar.findCredentials(KEYTAR_SERVICE);
      const preferred = (accounts || []).find((entry: { account: string }) =>
        entry.account !== 'api-key' && entry.account.includes('@')
      );
      if (preferred) {
        const { account, password } = preferred;
        return { email: account, password };
      }
      return { email: '', password: '' };
    } catch (error) {
      console.error('Error getting saved credentials:', error);
      return { email: '', password: '' };
    }
  });
  ipcMain.handle('auth:save-credentials', async (_event, email: string, password: string) => {
    try {
      if (!keytar) return { ok: false };
      await keytar.setPassword(KEYTAR_SERVICE, email, password);
      return { ok: true };
    } catch (error) {
      console.error('Error saving credentials:', error);
      throw error;
    }
  });
  ipcMain.handle('auth:delete-credentials', async (_event, email?: string) => {
    try {
      if (!keytar) return { ok: false };
      if (email) {
        await keytar.deletePassword(KEYTAR_SERVICE, email);
      } else {
        const accounts = await keytar.findCredentials(KEYTAR_SERVICE);
        for (const acc of accounts) {
          if (acc.account === 'api-key') continue;
          await keytar.deletePassword(KEYTAR_SERVICE, acc.account);
        }
      }
      return { ok: true };
    } catch (error) {
      console.error('Error deleting credentials:', error);
      throw error;
    }
  });

  // Secure storage for API key (Keychain)
  ipcMain.handle('api:store-key', async (_event, apiKey: string) => {
    try {
      if (!keytar) return { ok: false, error: 'Keytar not available' };
      const value = (apiKey || '').trim();
      if (!value) return { ok: false, error: 'Empty key' };
      await keytar.setPassword(KEYTAR_SERVICE, 'api-key', value);
      API_KEY = value;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      console.log('🔐 API key stored in Keychain and applied');
      return { ok: true };
    } catch (error) {
      console.error('Error storing API key:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  ipcMain.handle('api:remove-key', async () => {
    try {
      if (!keytar) return { ok: false, error: 'Keytar not available' };
      await keytar.deletePassword(KEYTAR_SERVICE, 'api-key');
      API_KEY = null;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      console.log('🧹 API key removed from Keychain and cleared');
      return { ok: true };
    } catch (error) {
      console.error('Error removing API key:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Outbox UI controls IPC
  ipcMain.handle('sync:get-outbox', async (_event, status?: 'pending'|'sent'|'error'|'conflict') => {
    try {
      const rows = await databaseService.getOutbox(status);
      const classifyOutbox = (row: any) => {
        const statusValue = String(row?.status || '').toLowerCase();
        const errorText = String(row?.last_error || '');
        const errorUpper = errorText.toUpperCase();
        const retries = Number(row?.retries || 0);

        if (statusValue === 'pending') {
          return {
            reason: 'Queued for sync',
            retryable: true,
            nextAttemptHint: 'Will attempt automatically in the next sync cycle (about every 5s).'
          };
        }

        if (statusValue === 'sent') {
          return {
            reason: 'Synced',
            retryable: false,
            nextAttemptHint: 'No action needed.'
          };
        }

        if (statusValue === 'conflict') {
          return {
            reason: 'Conflict with cloud version',
            retryable: false,
            nextAttemptHint: 'Resolve conflict in Sync tools (accept server or force client).'
          };
        }

        // error status classification
        if (errorUpper.includes('AUTH_REQUIRED') || errorUpper.includes('HTTP 401') || errorUpper.includes('HTTP 403')) {
          return {
            reason: 'Authentication required',
            retryable: false,
            nextAttemptHint: 'Sign in again; item will auto-retry after auth is restored.'
          };
        }

        if (errorUpper.includes('QUOTA_EXCEEDED') || errorUpper.includes('FREE TIER') || errorUpper.includes('HTTP 402')) {
          return {
            reason: 'Quota exceeded',
            retryable: false,
            nextAttemptHint: 'Upgrade quota/plan or reduce usage, then retry manually.'
          };
        }

        if (errorUpper.includes('RATE LIMIT') || errorUpper.includes('HTTP 429')) {
          return {
            reason: 'Rate limited',
            retryable: true,
            nextAttemptHint: 'Will auto-retry with backoff; manual retry is also available.'
          };
        }

        if (errorUpper.includes('SYNC_NOT_ACCEPTED_BY_SERVER')) {
          return {
            reason: 'Server did not accept write',
            retryable: true,
            nextAttemptHint: 'Will auto-retry; verify related sample/slide/frame exists in cloud.'
          };
        }

        if (errorUpper.includes('CANCELLED BY USER')) {
          return {
            reason: 'Cancelled by user',
            retryable: false,
            nextAttemptHint: 'Retry manually if you want to re-send this item.'
          };
        }

        const httpMatch = errorUpper.match(/HTTP\s+(\d{3})/);
        if (httpMatch) {
          const code = Number(httpMatch[1]);
          const retryable = code >= 500 || code === 408;
          return {
            reason: retryable ? `Transient server error (${code})` : `Request failed (${code})`,
            retryable,
            nextAttemptHint: retryable
              ? 'Will auto-retry; check network/backend availability.'
              : 'Review error details and retry manually after fixing input/permissions.'
          };
        }

        const retryable = retries < 8;
        return {
          reason: errorText ? 'Sync failed' : 'Unknown sync error',
          retryable,
          nextAttemptHint: retryable
            ? 'Will auto-retry shortly; you can also retry manually.'
            : 'Retry limit reached; investigate and retry manually when fixed.'
        };
      };

      const enrichedRows = (rows || []).map((row: any) => {
        const diag = classifyOutbox(row);
        return {
          ...row,
          reason: diag.reason,
          retryable: diag.retryable,
          nextAttemptHint: diag.nextAttemptHint
        };
      });

      // Only log if there are items to avoid spamming console
      if (enrichedRows && enrichedRows.length > 0) {
        console.log(`📦 Outbox [${status ?? 'all'}]: ${enrichedRows.length} item(s)`);
      }
      return enrichedRows;
    } catch (error) {
      console.error('Error getting outbox:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:retry-outbox', async (_event, id: number) => {
    try {
      await databaseService.retryOutboxItem(id);
      return { ok: true };
    } catch (error) {
      console.error('Error retrying outbox item:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:cancel-outbox', async (_event, id: number) => {
    try {
      await databaseService.cancelOutboxItem(id);
      return { ok: true };
    } catch (error) {
      console.error('Error cancelling outbox item:', error);
      throw error;
    }
  });

  ipcMain.handle('sync:flush-outbox', async () => {
    try {
      await processOutboxBatch();
      return { ok: true };
    } catch (error) {
      console.error('Error flushing outbox:', error);
      throw error;
    }
  });

  // Metrics IPC
  ipcMain.handle('metrics:get', async () => {
    try {
      return await (databaseService as any).getSyncMetrics?.();
    } catch (error) {
      console.error('Error getting sync metrics:', error);
      throw error;
    }
  });

  ipcMain.handle('metrics:get-trend', async (_event, limit?: number) => {
    try {
      return await (databaseService as any).getMetricsTrend?.(limit ?? 30);
    } catch (error) {
      console.error('Error getting metrics trend:', error);
      throw error;
    }
  });

  // Equipment IPC
  ipcMain.handle('equipment:get-current', async () => {
    try {
      return await (databaseService as any).getCurrentEquipment?.();
    } catch (error) {
      console.error('Error getting current equipment:', error);
      throw error;
    }
  });

  ipcMain.handle('equipment:set-current', async (_event, equipment: any) => {
    try {
      await (databaseService as any).setCurrentEquipment?.(equipment || {});
      const persisted = await (databaseService as any).getCurrentEquipment?.();
      // Use persisted if it exists and has keys; otherwise, fall back to the original payload
      const effective = (persisted && typeof persisted === 'object' && Object.keys(persisted).length > 0)
        ? persisted
        : (equipment || {});
      try {
        const windows = BrowserWindow.getAllWindows();
        windows.forEach(win => {
          try { win.webContents.send('equipment:update', effective); } catch {}
        });
      } catch {}
      return effective;
    } catch (error) {
      console.error('Error setting current equipment:', error);
      throw error;
    }
  });

  // Diagnostics IPC
  ipcMain.handle('database:get-samples-count', async () => {
    try {
      return await (databaseService as any).getSamplesCount?.();
    } catch (error) {
      console.error('Error getting samples count:', error);
      throw error;
    }
  });
  ipcMain.handle('database:get-db-path', async () => {
    try {
      return { path: (databaseService as any).getDbPath?.() };
    } catch (error) {
      console.error('Error getting DB path:', error);
      throw error;
    }
  });

  ipcMain.handle('tenant:get-db-info', async () => {
    try {
      const mode = tenantDbManager?.getMode() ?? currentDbMode;
      const tenant = tenantDbManager?.getActiveTenant() || null;
      const path = (databaseService as any).getDbPath?.() || '';
      let samplesCount = 0;
      try {
        samplesCount = await (databaseService as any).getSamplesCount?.() ?? 0;
      } catch {
        samplesCount = 0;
      }
      return { mode, tenant, dbPath: path, samplesCount };
    } catch (error) {
      console.error('Error getting tenant DB info:', error);
      throw error;
    }
  });

  // Tenant context IPC
  ipcMain.handle('tenant:get-context', async () => {
    return tenantDbManager?.getActiveTenant() || null;
  });

  ipcMain.handle('tenant:set-context', async (_event, ctx: TenantContext | null) => {
    if (tenantDbManager) {
      tenantDbManager.setActiveTenant(ctx || null);
      const effective = tenantDbManager.getActiveTenant();
      try {
        const windows = BrowserWindow.getAllWindows();
        const entry = { ts: new Date().toISOString(), message: 'tenant:set-context', data: { tenant: effective } };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      } catch {}
      return effective;
    }
    return ctx || null;
  });

  ipcMain.handle('alignment:get-details', async (_event, sampleId) => {
    try {
      return await databaseService.getAlignmentDetails(sampleId);
    } catch (error) {
      console.error('Error getting alignment details:', error);
      throw error;
    }
  });

  ipcMain.handle('alignment:reconcile-sample', async (_event, sampleId) => {
    try {
      // Create missing frames for media grid positions
      const result = await (databaseService as any).reconcileSample?.(sampleId);
      return result || { createdFrames: 0 };
    } catch (error) {
      console.error('Error reconciling sample:', error);
      throw error;
    }
  });

  // Dev-only: seed default samples for quick testing
  ipcMain.handle('dev:seed-samples', async () => {
    try {
      const DEV_USER = 'user-123';
      const existing = await databaseService.getSamples(DEV_USER);
      if (existing && existing.length > 0) {
        return { ok: true, created: 0, message: 'Samples already exist' };
      }
      const now = new Date().toISOString();
      const samplesToCreate = [
        { user_id: DEV_USER, name: 'Garden Soil A', description: 'Topsoil after spring planting', location: 'Backyard Garden, Zone 3', collection_date: now, sample_type: 'soil' as const },
        { user_id: DEV_USER, name: 'Compost Pile', description: 'Mature compost blend', location: 'Compost Bin NE', collection_date: now, sample_type: 'compost_pile' as const }
      ];
      const createdSamples: any[] = [];
      let enqueued = 0;
      for (const s of samplesToCreate) {
        const created = await databaseService.createSample(s as any);
        createdSamples.push(created);
        try { await storageService.createSampleDirectory(created.id, created.name); } catch {}
        // Enqueue outbox for sample create
        try {
          console.log('🧩 Outbox enqueue (sample):', created.id);
          await databaseService.enqueueOutbox('created', 'sample', created.id, {
            name: created.name,
            description: created.description,
            location: created.location,
            collection_date: created.collection_date,
            sample_type: created.sample_type,
            user_id: created.user_id
          }, 1, created.updated_at);
        } catch {
          // ignore
        }
        enqueued += 1;
        // Create two basic slides per sample
        const slides = [
          { sample_id: created.id, name: 'Slide 1', slide_number: 1, description: 'Initial scan' },
          { sample_id: created.id, name: 'Slide 2', slide_number: 2, description: 'Deeper layer' }
        ];
        for (const sl of slides) {
          const createdSlide = await databaseService.createSlide(sl as any);
          try { await storageService.createSlideDirectory(created.id, createdSlide.id, createdSlide.description, created.name, createdSlide.slide_number); } catch {}
          // Enqueue outbox for slide create
          try {
            console.log('🧩 Outbox enqueue (slide):', createdSlide.id);
            await databaseService.enqueueOutbox('created', 'slide', createdSlide.id, {
              sample_id: createdSlide.sample_id,
              name: createdSlide.name,
              slide_number: createdSlide.slide_number,
              description: createdSlide.description
            }, 1, createdSlide.updated_at);
          } catch {
            // ignore
          }
          enqueued += 1;
        }
      }
      return { ok: true, created: createdSamples.length, enqueued };
    } catch (error) {
      console.error('Error seeding samples:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Dev helper: enqueue existing dev samples/slides to outbox
  ipcMain.handle('dev:enqueue-existing', async () => {
    try {
      // Fetch all samples regardless of user for debugging/queueing
      const samples = await databaseService.getSamples('');
      let enqueued = 0;
      for (const s of samples) {
        // Enqueue sample
        try {
          console.log('🧩 Outbox enqueue existing (sample):', s.id);
          await databaseService.enqueueOutbox('created', 'sample', s.id, {
            name: s.name,
            description: s.description,
            location: s.location,
            collection_date: s.collection_date,
            sample_type: s.sample_type,
            user_id: s.user_id
          }, 1, s.updated_at);
        } catch {
          // ignore
        }
        enqueued += 1;
        // Enqueue slides
        const slides = await databaseService.getSlides(s.id);
        for (const sl of slides) {
          try {
            console.log('🧩 Outbox enqueue existing (slide):', sl.id);
            await databaseService.enqueueOutbox('created', 'slide', sl.id, {
              sample_id: sl.sample_id,
              name: sl.name,
              slide_number: sl.slide_number,
              description: sl.description
            }, 1, sl.updated_at);
          } catch {
            // ignore
          }
          enqueued += 1;
        }
      }
      // Return also current pending count for quick visibility
      const pendingRows = await databaseService.getOutbox('pending');
      return { ok: true, enqueued, pending: (pendingRows || []).length };
    } catch (error) {
      console.error('Error enqueueing existing dev samples:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Dev-only: create a tiny mock media file and record for quick testing
  ipcMain.handle('dev:create-media', async () => {
    try {
      // Ensure we have at least one sample and slide
      const samples = await databaseService.getSamples('');
      let sample = samples[0];
      if (!sample) {
        const now = new Date().toISOString();
        try {
          sample = await databaseService.createSample({
            user_id: 'user-123',
            name: 'Dev Sample',
            description: 'Auto-created for testing',
            location: 'Local Dev',
            collection_date: now,
            sample_type: 'soil'
          } as any);
          try { await storageService.createSampleDirectory(sample.id, sample.name); } catch {}
        } catch (createErr) {
          return { ok: false, error: 'Failed to create sample' };
        }
      }
      const slides = await databaseService.getSlides(sample.id);
      let slide = slides[0];
      if (!slide) {
        slide = await databaseService.createSlide({ sample_id: sample.id, name: 'Slide A', slide_number: 1, description: 'Auto slide' } as any);
        try { await storageService.createSlideDirectory(sample.id, slide.id, slide.description, sample.name, slide.slide_number); } catch {}
      }

      // Prepare a tiny file in userData/media/images
      const userMediaDir = path.join(app.getPath('userData'), 'media', 'images');
      await fs.promises.mkdir(userMediaDir, { recursive: true });
      const fname = `dev-${Date.now()}.jpg`;
      const filePath = path.join(userMediaDir, fname);
      // Write minimal bytes (not a real image but sufficient for upload testing)
      const minimalJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
      await fs.promises.writeFile(filePath, minimalJpeg);
      const stat = await fs.promises.stat(filePath);

      // Create media record
      const mediaRecord = {
        filename: fname,
        filePath,
        fileType: 'image/jpeg',
        fileSize: stat.size,
        timestamp: new Date().toISOString(),
        sampleId: sample.id,
        slideId: slide.id,
        gridPosition: 'A1',
        depthLevel: 1,
        mediaNumber: 1,
        organisms: null
      };
      const created = await databaseService.createMediaFile(mediaRecord as any);
      try {
        const windows = BrowserWindow.getAllWindows();
        const entry = { ts: new Date().toISOString(), message: 'dev:create-media', data: { id: created.id, filename: created.filename } };
        windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
      } catch {}

      // Schedule upload + link like the normal flow
      try {
        const bucket = resolveMediaBucket();
        const userId = await resolveActiveUserId();
        const destPath = buildCloudMediaPath({ filename: created.filename, sampleId: created.sampleId, slideId: created.slideId, gridPosition: created.gridPosition, depthLevel: created.depthLevel }, userId);
        (async () => {
          const res = await performCloudUpload(bucket, destPath, created.filePath);
          const windows = BrowserWindow.getAllWindows();
          windows.forEach(win => {
            win.webContents.send('media:upload-status', { id: created.id, ok: res.ok, path: res.path || destPath, error: res.error || null });
          });
          try {
            const entry = { ts: new Date().toISOString(), message: 'media:upload-status', data: { id: created.id, ok: res.ok } };
            windows.forEach(win => { try { win.webContents.send('diag:log', entry); } catch {} });
          } catch {}
          if (res.ok) {
            const link = await linkUploadedMedia({
              bucket,
              path: res.path || destPath,
              mime: created.fileType,
              size: created.fileSize,
              metadata: created.metadata,
              entityType: 'slide',
              entityId: created.slideId,
              sampleId: created.sampleId,
              slideId: created.slideId,
              gridPosition: created.gridPosition,
              depthLevel: created.depthLevel,
              mediaNumber: created.mediaNumber
            });
            const windows2 = BrowserWindow.getAllWindows();
            windows2.forEach(win => {
              win.webContents.send('media:link-status', { id: created.id, ok: link.ok, path: res.path || destPath, error: link.error || null });
            });
            try {
              const entry2 = { ts: new Date().toISOString(), message: 'media:link-status', data: { id: created.id, ok: link.ok } };
              windows2.forEach(win => { try { win.webContents.send('diag:log', entry2); } catch {} });
            } catch {}
          }
        })();
      } catch (err) {
        console.warn('⚠️ Dev media upload scheduling failed:', err);
      }

      return { ok: true, id: created.id, filename: created.filename, created };
    } catch (error) {
      console.error('Error creating dev media:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // Open external URLs (used by OAuth flows)
  ipcMain.handle('app:open-external', async (_event, url: string) => {
    try {
      await shell.openExternal(url);
      return { ok: true };
    } catch (error) {
      console.error('Error opening external URL:', error);
      throw error;
    }
  });

  // API health proxy to avoid renderer CORS
  ipcMain.handle('api:health', async () => {
    try {
      const base = resolveApiBase();
      const endpoints = [`${base.replace(/\/$/, '')}/health`, `${base.replace(/\/$/, '')}/api/health`];
      for (const url of endpoints) {
        try {
          const resp = await fetch(url, { method: 'GET' });
          const bodyText = await resp.text();
          // Treat any HTTP response as reachable; ok only for 2xx
          return { ok: resp.status >= 200 && resp.status < 300, status: resp.status, url, body: bodyText };
        } catch (e) {
          // try next endpoint
        }
      }
      return { ok: false, status: 0, error: 'unreachable' };
    } catch (error) {
      console.error('Error checking API health:', error);
      return { ok: false, status: 0, error: (error as Error).message };
    }
  });

  // Expose API key presence for diagnostics
  ipcMain.handle('api:key-present', async () => {
    try {
      return { keyPresent: Boolean(API_KEY) };
    } catch (error) {
      return { keyPresent: false };
    }
  });

  // Allow runtime API key updates without restart
  ipcMain.handle('api:set-key', async (_event, apiKey: string) => {
    try {
      API_KEY = (apiKey || '').trim() || null;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

  // Return resolved API base for diagnostics
  ipcMain.handle('api:get-base', async () => {
    try {
      return { base: resolveApiBase() };
    } catch (error) {
      return { base: 'http://localhost:8000/api/v1' };
    }
  });

  // Generic API fetch proxy (adds Authorization and uses API_BASE)
  // Supports per-farm API key routing via options.farmId — when set,
  // sync/storage requests use the farm's key instead of the lab's own JWT.
  ipcMain.handle('api:fetch', async (_event, path: string, options?: { method?: string; headers?: Record<string,string>; body?: string; farmId?: string }) => {
    try {
      const base = resolveApiBase().replace(/\/$/, '');
      const url = path.startsWith('http') ? path : `${base}${path.startsWith('/') ? '' : '/'}${path}`;
      const headers: Record<string,string> = {
        'Content-Type': 'application/json',
        ...(options?.headers || {})
      };
      let authMode: 'api-key'|'farm-key'|'jwt'|'none' = 'none';
      let preferApiKeyForRoute = false;
      let isSyncRoute = false;
      try {
        const u = new URL(url);
        const p = u.pathname || '';
        preferApiKeyForRoute = /\/storage\//.test(p) || /\/media\/link$/.test(p) || /\/monitor\//.test(p);
        isSyncRoute = /\/sync\//.test(p);
      } catch {}

      // Resolve farm-specific API key if a farmId was passed
      let resolveFarmKey = () => {
        const fid = options?.farmId;
        if (!fid) return null;
        const conn = FarmConnections.getConnection(fid);
        return conn?.apiKey || null;
      };

      // ── Strategy 1: Per-farm API key (lab syncing Farmer A's data) ──
      const farmKey = resolveFarmKey();
      if (farmKey) {
        headers['X-API-Key'] = farmKey;
        headers['Authorization'] = `ApiKey ${farmKey}`;
        authMode = 'farm-key';
        const resp = await fetch(url, {
          method: options?.method || 'GET',
          headers,
          body: options?.body
        });
        const contentType = resp.headers.get('content-type') || '';
        const body = contentType.includes('application/json') ? await resp.json().catch(() => null) : await resp.text();
        if (resp.ok) {
          FarmConnections.incrementSampleCount(options!.farmId!);
        }
        return { ok: resp.ok, status: resp.status, url, body, auth: authMode };
      }

      // ── Strategy 2: Lab's own JWT (authenticated as lab user) ──
      if (isSyncRoute && AUTH_TOKEN && API_KEY) {
        headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
        authMode = 'jwt';
        const resp = await fetch(url, {
          method: options?.method || 'GET',
          headers,
          body: options?.body
        });
        const contentType = resp.headers.get('content-type') || '';
        const body = contentType.includes('application/json') ? await resp.json().catch(() => null) : await resp.text();
        // If JWT fails with auth error, attempt refresh then fall back to API key
        const jwtError = body?.error?.code || body?.error || '';
        const needsRefresh = resp.status === 401 && (jwtError === 'TOKEN_EXPIRED' || jwtError === 'TOKEN_MISSING');
        const needsFallback = resp.status === 403 && (jwtError === 'INVALID_TOKEN');
        if (needsRefresh || needsFallback) {
          console.warn(`⚠️ JWT auth rejected for ${path} (${resp.status} ${jwtError}), attempting recovery...`);
          // Try refreshing the token first (only for TOKEN_EXPIRED)
          if (needsRefresh && REFRESH_TOKEN) {
            try {
              const refreshed = await refreshAuthTokenWithRefreshToken(REFRESH_TOKEN, 'api-fetch');
              if (refreshed.ok && AUTH_TOKEN) {
                console.log(`✅ Token refreshed, retrying ${path} with new JWT`);
                headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
                const retryResp = await fetch(url, {
                  method: options?.method || 'GET',
                  headers,
                  body: options?.body
                });
                const retryCT = retryResp.headers.get('content-type') || '';
                const retryBody = retryCT.includes('application/json') ? await retryResp.json().catch(() => null) : await retryResp.text();
                if (retryResp.ok) {
                  return { ok: true, status: retryResp.status, url, body: retryBody, auth: 'jwt' };
                }
                console.warn(`⚠️ JWT retry still failed for ${path}, falling back to API key`);
              }
            } catch (refreshErr) {
              console.warn(`⚠️ Token refresh failed during api:fetch retry:`, (refreshErr as Error).message);
            }
          }
          // Fall back to API key auth
          delete headers['Authorization'];
          headers['X-API-Key'] = API_KEY;
          headers['Authorization'] = `ApiKey ${API_KEY}`;
          const retryResp = await fetch(url, {
            method: options?.method || 'GET',
            headers,
            body: options?.body
          });
          const retryContentType = retryResp.headers.get('content-type') || '';
          const retryBody = retryContentType.includes('application/json') ? await retryResp.json().catch(() => null) : await retryResp.text();
          return { ok: retryResp.ok, status: retryResp.status, url, body: retryBody, auth: 'api-key' };
        }
        return { ok: resp.ok, status: resp.status, url, body, auth: authMode };
      }
      
      // Standard auth header selection
      if (isSyncRoute) {
        if (AUTH_TOKEN) {
          headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
          authMode = 'jwt';
        } else if (API_KEY) {
          headers['X-API-Key'] = API_KEY;
          headers['Authorization'] = `ApiKey ${API_KEY}`;
          authMode = 'api-key';
        }
      } else if (preferApiKeyForRoute && API_KEY) {
        headers['Authorization'] = `ApiKey ${API_KEY}`;
        headers['X-API-Key'] = API_KEY;
        authMode = 'api-key';
      } else if (AUTH_TOKEN) {
        headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
        authMode = 'jwt';
      } else if (API_KEY) {
        headers['Authorization'] = `ApiKey ${API_KEY}`;
        headers['X-API-Key'] = API_KEY;
        authMode = 'api-key';
      }
      const resp = await fetch(url, {
        method: options?.method || 'GET',
        headers,
        body: options?.body
      });
      const contentType = resp.headers.get('content-type') || '';
      let body = contentType.includes('application/json') ? await resp.json().catch(() => null) : await resp.text();
      // Auto-retry on 401 TOKEN_EXPIRED for standard path: try refresh → API key fallback
      let jwtError = (typeof body === 'object' && body !== null) ? (body as any)?.error?.code || (body as any)?.error || '' : '';
      if (typeof jwtError !== 'string') jwtError = '';
      if (resp.status === 401 && authMode === 'jwt' && REFRESH_TOKEN) {
        try {
          console.warn(`⚠️ Standard API call got 401, attempting token refresh...`);
          const refreshed = await refreshAuthTokenWithRefreshToken(REFRESH_TOKEN, 'api-fetch-standard');
          if (refreshed.ok && AUTH_TOKEN) {
            headers['Authorization'] = `Bearer ${AUTH_TOKEN}`;
            const retryResp = await fetch(url, {
              method: options?.method || 'GET',
              headers,
              body: options?.body
            });
            const retryCT = retryResp.headers.get('content-type') || '';
            body = retryCT.includes('application/json') ? await retryResp.json().catch(() => null) : await retryResp.text();
            return { ok: retryResp.ok, status: retryResp.status, url, body, auth: 'jwt' };
          }
        } catch (refreshErr) {
          console.warn(`⚠️ Token refresh failed during standard API call:`, (refreshErr as Error).message);
        }
        // Fall back to API key if available
        if (API_KEY) {
          console.warn(`⚠️ Standard API call falling back to API key...`);
          delete headers['Authorization'];
          headers['X-API-Key'] = API_KEY;
          headers['Authorization'] = `ApiKey ${API_KEY}`;
          const retryResp = await fetch(url, {
            method: options?.method || 'GET',
            headers,
            body: options?.body
          });
          const retryCT = retryResp.headers.get('content-type') || '';
          body = retryCT.includes('application/json') ? await retryResp.json().catch(() => null) : await retryResp.text();
          return { ok: retryResp.ok, status: retryResp.status, url, body, auth: 'api-key' };
        }
      }
      return { ok: resp.ok, status: resp.status, url, body, auth: authMode };
    } catch (error) {
      console.error('API fetch proxy error:', error);
      return { ok: false, status: 0, error: (error as Error).message, auth: 'none' };
    }
  });

  // Cloud storage: upload a local file to bucket/path via presigned URL, fallback to proxy
  ipcMain.handle('cloud:upload-file', async (_event, params: { bucket: string; path: string; filePath: string }) => {
    try {
      const { bucket, path: destPath, filePath } = params || ({} as any);
      if (!bucket || !destPath || !filePath) {
        return { ok: false, error: 'Missing bucket, path or filePath' };
      }
      const fileStat = await fs.promises.stat(filePath);
      const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
      // First, request a presigned upload token from the API
      const base = resolveApiBase().replace(/\/$/, '');
      const authHeaders: Record<string,string> = {};
      // Prefer JWT for storage routes
      if (AUTH_TOKEN) {
        authHeaders['Authorization'] = `Bearer ${AUTH_TOKEN}`;
      } else if (API_KEY) {
        authHeaders['X-API-Key'] = API_KEY;
        authHeaders['Authorization'] = `ApiKey ${API_KEY}`;
      }
      const presignedResp = await fetch(`${base}/storage/presigned-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          bucket,
          path: destPath,
          expected_size_bytes: expectedSizeBytes,
        })
      });
      if (!presignedResp.ok) {
        const t = await presignedResp.text().catch(() => '');
        return { ok: false, error: `Presigned request failed: ${presignedResp.status} ${t}` };
      }
      const presigned = await presignedResp.json().catch(() => null) as { url?: string; token?: string } | null;
      const token = presigned?.token || '';
      const signedUrl = presigned?.url || '';
      // Direct upload via presigned URL (Authorization: Bearer <token>)
      if (signedUrl && token) {
        try {
          const fileBuffer = await fs.promises.readFile(filePath);
          const bodyBytes = new Uint8Array(fileBuffer);
          const contentType = detectMimeType(filePath);
          const directResp = await fetch(signedUrl, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': contentType
            },
            body: bodyBytes
          });
          if (directResp.ok) {
            return { ok: true, path: destPath };
          }
        } catch (e) {
          // Fall through to proxy upload on error
        }
      }
      // Fallback: upload via server-side proxy endpoint (multipart/form-data)
      try {
        // Use undici FormData available in Node/Electron
        const fd = new (global as any).FormData();
        fd.append('bucket', bucket);
        fd.append('path', destPath);
        // Create read stream for file content
        fd.append('file', fs.createReadStream(filePath) as any);
        const proxyResp = await fetch(`${base}/storage/upload`, {
          method: 'POST',
          headers: { ...authHeaders },
          body: fd
        });
        if (!proxyResp.ok) {
          const t = await proxyResp.text().catch(() => '');
          return { ok: false, error: `Proxy upload failed: ${proxyResp.status} ${t}` };
        }
        const body = await proxyResp.json().catch(() => ({ path: destPath }));
        return { ok: true, path: body?.path || destPath };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

  // Broadcast auth state to all renderer windows
  ipcMain.on('auth:broadcast-state', (_event, info: { status: 'signed-in'|'signed-out'; email?: string|null; token?: string|null }) => {
    try {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        win.webContents.send('auth:state', info);
      });
    } catch (e) {
      console.warn('⚠️ Failed to broadcast auth:state:', (e as Error).message);
    }
  });

  // Email/password sign-in via backend auth proxy (avoids asar module resolution issues)
  ipcMain.handle('supabase:sign-in-password', async (_event, params: { email: string; password: string; url?: string; anonKey?: string }) => {
    try {
      const { email, password } = params;
      const apiBase = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${apiBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, error: body?.message || body?.details || `HTTP ${resp.status}` };
      }
      const token = body?.access_token || null;
      const refreshToken = body?.refresh_token || null;
      if (refreshToken) {
        REFRESH_TOKEN = refreshToken;
        await persistRefreshToken(refreshToken);
      }
      return token ? { ok: true, token } : { ok: false, error: 'No access token returned' };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Get user via JWT decode (no network call needed — token is self-contained)
  ipcMain.handle('supabase:get-user', async (_event, token?: string) => {
    try {
      const t = token || AUTH_TOKEN;
      if (!t) return { ok: true, user: null };
      const parts = t.split('.');
      if (parts.length !== 3) return { ok: false, error: 'Invalid token format' };
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      const email = payload.email || payload.user_metadata?.email || null;
      return {
        ok: true,
        user: payload.sub ? {
          id: payload.sub,
          email,
          role: payload.role || null,
          app_metadata: payload.app_metadata || {},
          user_metadata: payload.user_metadata || {},
        } : null,
      };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Camera IPC handlers are now managed by CameraSDKService
  // No duplicate handlers needed here

  // Storage settings IPC handlers are now managed by StorageService
  // No duplicate handlers needed here

  // Dialog IPC handlers are managed by FileSystemService
  // No duplicate handlers needed here

  // File system IPC handlers are managed by FileSystemService
  // No duplicate handlers needed here

  // Media export IPC handlers
  ipcMain.handle('media:export-sample', async (event, sampleId, exportDir) => {
    try {
      return await mediaCaptureService.exportSampleMedia(sampleId, exportDir);
    } catch (error) {
      console.error('Error exporting sample media:', error);
      throw error;
    }
  });

  // Application settings IPC handlers
  ipcMain.handle('settings:get', async () => {
    try {
      // Return combined settings from all services
      return {
        camera: await cameraService.getSettings(),
        storage: await storageService.getConfiguration(),
        // Add more service settings as needed
      };
    } catch (error) {
      console.error('Error getting application settings:', error);
      throw error;
    }
  });
  // ── API Key Management IPC Handlers ──────────────────────────────────────

  // Generate a new API key for the authenticated user
  ipcMain.handle('api-keys:generate', async (_event, params: { label?: string; scopes?: string[]; expiresInDays?: number }) => {
    try {
      const token = AUTH_TOKEN;
      if (!token) return { ok: false, error: 'Not authenticated' };
      const base = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${base}/api/keys/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(params),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, error: body?.message || body?.error || `HTTP ${resp.status}` };
      }
      return { ok: true, key: body };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // List all API keys for the authenticated user
  ipcMain.handle('api-keys:list', async () => {
    try {
      const token = AUTH_TOKEN;
      if (!token) return { ok: false, error: 'Not authenticated', keys: [] };
      const base = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${base}/api/keys`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, error: body?.error || `HTTP ${resp.status}`, keys: [] };
      }
      return { ok: true, keys: body.keys || [] };
    } catch (err) {
      return { ok: false, error: (err as Error).message, keys: [] };
    }
  });

  // Revoke (delete) an API key
  ipcMain.handle('api-keys:revoke', async (_event, keyId: string) => {
    try {
      const token = AUTH_TOKEN;
      if (!token) return { ok: false, error: 'Not authenticated' };
      const base = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${base}/api/keys/${keyId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, error: body?.message || body?.error || `HTTP ${resp.status}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Verify an API key (public — no auth required; used when connecting to another user's key)
  ipcMain.handle('api-keys:verify', async (_event, apiKey: string) => {
    try {
      const base = resolveApiBase().replace(/\/$/, '');
      const resp = await fetch(`${base}/api/keys/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: apiKey }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { ok: false, error: body?.message || body?.error || `HTTP ${resp.status}` };
      }
      return { ok: true, info: body };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // ── Multi-Farm Connection IPC Handlers ──────────────────────────────────

  // List all connected farms
  ipcMain.handle('farm-connections:list', async () => {
    try {
      const connections = FarmConnections.getConnections();
      return { ok: true, connections };
    } catch (err) {
      return { ok: false, error: (err as Error).message, connections: [] };
    }
  });

  // Add a new farm connection (verify key, then store locally)
  ipcMain.handle('farm-connections:add', async (_event, params: { farmLabel: string; apiKey: string }) => {
    try {
      const { farmLabel, apiKey } = params;
      if (!apiKey || !farmLabel) return { ok: false, error: 'farmLabel and apiKey are required' };

      // Verify the key against the backend
      const base = resolveApiBase().replace(/\/$/, '');
      const verifyResp = await fetch(`${base}/api/keys/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: apiKey }),
      });
      const verifyBody = await verifyResp.json().catch(() => ({}));
      if (!verifyResp.ok || !verifyBody.ok) {
        return { ok: false, error: verifyBody?.message || verifyBody?.error || 'Invalid API key' };
      }

      // Store locally (plaintext key lives only on this machine)
      const conn = FarmConnections.addConnection({
        farmLabel,
        ownerEmail: verifyBody.ownerEmail || verifyBody.ownerId,
        ownerId: verifyBody.ownerId,
        apiKey,
        scopes: verifyBody.scopes || [],
        verifiedAt: new Date().toISOString(),
      });

      return { ok: true, connection: conn };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Remove a farm connection
  ipcMain.handle('farm-connections:remove', async (_event, id: string) => {
    try {
      const removed = FarmConnections.removeConnection(id);
      return { ok: removed, error: removed ? undefined : 'Connection not found' };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Get a specific connection (used by sync to look up the key for a sample)
  ipcMain.handle('farm-connections:get', async (_event, id: string) => {
    try {
      const conn = FarmConnections.getConnection(id);
      return { ok: true, connection: conn || null };
    } catch (err) {
      return { ok: false, error: (err as Error).message, connection: null };
    }
  });

  // Get connection by owner ID (used when a sample is tagged with farmer's user ID)
  ipcMain.handle('farm-connections:get-by-owner', async (_event, ownerId: string) => {
    try {
      const conn = FarmConnections.getConnectionByOwner(ownerId);
      return { ok: true, connection: conn || null };
    } catch (err) {
      return { ok: false, error: (err as Error).message, connection: null };
    }
  });

  // Update a connection's label
  ipcMain.handle('farm-connections:update', async (_event, params: { id: string; farmLabel?: string }) => {
    try {
      const conn = FarmConnections.updateConnection(params.id, { farmLabel: params.farmLabel });
      return { ok: true, connection: conn };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  // Increment sample count for a connection (called when sync routes a sample)
  ipcMain.handle('farm-connections:increment-sample', async (_event, id: string) => {
    try {
      FarmConnections.incrementSampleCount(id);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });
}

/**
 * Set up security features
 * This function configures security settings for the application
 */
function setupSecurity(): void {
  // Disable navigation to external URLs
  app.on('web-contents-created', (event, contents) => {
    contents.on('will-navigate', (event, navigationUrl) => {
      const parsedUrl = new URL(navigationUrl);
      
      // Only allow navigation to local files
      if (parsedUrl.origin !== 'file://') {
        event.preventDefault();
      }
    });
  });
}

// Initialize the application
initializeApp(); 