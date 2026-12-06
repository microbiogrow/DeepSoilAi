import { app, protocol, BrowserWindow, ipcMain, shell } from 'electron';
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
import { cameraDriverManager } from './services/camera/CameraDriverManager';
import { fileSystemService } from './services/filesystem';
import { StorageService } from './services/storage';
import { MediaCaptureService } from './services/media-capture';
import { DatabaseServiceInterface } from './services/database-interface';
import TenantDatabaseManager, { TenantContext } from './services/tenant-database-manager';
import { AutoUpdaterService } from './services/auto-updater';
import { initCloudSync, updateApiKey } from './services/cloudSync.js';
import * as FarmConnections from './services/farmConnections.js';

// ── Extracted modules (architectural debt cleanup Phase 1) ──
import {
  resolveApiBase,
  resolveApiV1Base,
  resolveApiKey,
  resolveSupabaseEnv,
  resolveMediaBucket,
} from './config.js';
import { getDeviceFingerprint } from './device-fingerprint.js';
import {
  setCloudAuthState,
  detectMimeType,
  buildCloudMediaPath,
  performCloudUpload,
  performCloudDownload,
  linkUploadedMedia,
} from './cloud-upload.js';
import { SampleCloudClient, setSampleCloudAuthState } from './sample-cloud-client.js';
import { setupContentSecurityPolicy } from './csp.js';
import { setupSecurity } from './security.js';
import { CameraUtilityBridge } from './services/camera/CameraUtilityBridge.js';
import { registerCameraIpcHandlers } from './ipc/camera.js';
import { classifyOutbox } from './ipc/outbox-utils.js';

// Register the custom media scheme before app readiness/privilege setup.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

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
let cameraService: CameraUtilityBridge;
const mediaCaptureService = new MediaCaptureService(storageService);
console.log('✅ Media capture service initialized');


let mainWindow: BrowserWindow | null = null;
const API_BASE = resolveApiBase();
let API_KEY: string | null = resolveApiKey();
let ACTIVE_LAB_ID: string | null = null;
// Deprecated — kept for compilation compatibility, always null. All auth via API key.
let AUTH_TOKEN: string | null = null;
// Cache API key identity (resolved via GET /api/keys/whoami)
let API_KEY_IDENTITY: { userId: string; email: string | null; planId: string; role: string; labs: Array<{ id: string; name: string }> } | null = null;
let DESKTOP_SESSION_ID: string = `desktop-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
const KEYTAR_SERVICE = 'DeepSoilAI Desktop';
const sampleCloudClient = new SampleCloudClient();

function refreshCloudSyncAuthState(): void {
  // Sync auth state to extracted modules
  setCloudAuthState(API_KEY, AUTH_TOKEN);
  setSampleCloudAuthState(API_KEY, AUTH_TOKEN);

  initCloudSync({
    apiBase: resolveApiV1Base(),
    apiKey: API_KEY,
  });
}

/**
 * Broadcast API key state change to all renderer windows.
 * This is the mechanism by which App.tsx learns that a key
 * has been applied and can set apiKeyReady = true.
 */
function broadcastApiKeyState(status: 'resolved' | 'applied' | 'cleared'): void {
  BrowserWindow.getAllWindows().forEach((win) => {
    try {
      win.webContents.send('apikey:state', { status, identity: API_KEY_IDENTITY });
    } catch { /* window may be closing */ }
  });
}

console.log(`[config] API_BASE resolved to ${API_BASE}`);
if (!API_KEY) {
  console.warn('[config] API key not found in env; desktop will rely on user-provided key in Settings for API calls.');
}


function resolveActiveUserId(): string|null {
  if (API_KEY_IDENTITY?.userId) return API_KEY_IDENTITY.userId;
  return null;
}

async function saveCapturedFrame(rawFrame: any, options?: any): Promise<any> {
  const metadata = options?.metadata || {};
  const sampleId = metadata.sampleId;
  const slideId = metadata.slideId;
  const gridPosition = metadata.gridPosition || 'A1';
  const depthLevel = Number(metadata.depthLevel || 1);
  const mediaNumber = Number(metadata.mediaNumber || 1);
  const format = options?.format || 'jpg';
  const quality = Number(options?.quality || 85);

  if (!rawFrame?.data || !rawFrame?.width || !rawFrame?.height) {
    throw new Error('Camera capture returned no frame data');
  }

  const rawBuffer = Buffer.from(rawFrame.data, 'base64');
  const sampleName = metadata.sampleName || sampleId || 'sample';
  const slideNumber = Number(metadata.slideNumber || 1);
  const captureDate = new Date().toISOString().split('T')[0];

  const { fullPath, filename } = await storageService.getOrganizedMediaPath(
    sampleName,
    slideNumber,
    captureDate,
    gridPosition,
    depthLevel,
    mediaNumber,
    format
  );

  await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const sharp = require('sharp');
  let image = sharp(rawBuffer, {
    raw: {
      width: Number(rawFrame.width),
      height: Number(rawFrame.height),
      channels: 3,
    },
  });

  if (format === 'png') {
    image = image.png({ compressionLevel: 6, quality });
  } else if (format === 'tiff') {
    image = image.tiff({ quality, compression: 'lzw' });
  } else {
    image = image.jpeg({ quality });
  }

  const outputBuffer = await image.toBuffer();
  await fs.promises.writeFile(fullPath, outputBuffer);
  const stats = await fs.promises.stat(fullPath);

  const mediaId = `media-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const mediaFile = await databaseService.createMediaFile({
    id: mediaId,
    filename,
    filePath: fullPath,
    fileType: 'image',
    fileSize: stats.size,
    timestamp: new Date().toISOString(),
    metadata,
    sampleId,
    slideId,
    gridPosition,
    depthLevel,
    mediaNumber,
    organisms: metadata.organisms || [],
  });

  let ownerUserId = resolveActiveUserId();
  let farmKey: string | undefined;
  try {
    const sample = await databaseService.getSample(sampleId);
    if (sample) {
      if ((sample as any).user_id) ownerUserId = (sample as any).user_id;
      if ((sample as any).farm_id) {
        const conn = FarmConnections.getConnectionByOwner((sample as any).farm_id);
        if (conn) farmKey = conn.apiKey;
      }
    }
  } catch { /* best-effort */ }

  const bucket = resolveMediaBucket();
  const cloudPath = buildCloudMediaPath(
    { filename, sampleId, slideId, gridPosition, depthLevel },
    ownerUserId
  );

  const upload = await performCloudUpload(bucket, cloudPath, fullPath, farmKey);
  let linkOk = false;
  let linkError: string | null = null;
  if (upload.ok) {
    const link = await linkUploadedMedia({
      bucket,
      path: upload.path || cloudPath,
      mime: 'image/jpeg',
      size: stats.size,
      metadata,
      entityType: 'slide',
      entityId: slideId,
      sampleId,
      slideId,
      gridPosition,
      depthLevel,
      mediaNumber,
      farmKey,
    });
    linkOk = link.ok;
    linkError = link.error || null;
  }

  if (mainWindow) {
    try {
      mainWindow.webContents.send('media:upload-status', {
        id: mediaFile.id,
        ok: upload.ok,
        path: cloudPath,
        error: upload.error || linkError || null,
      });
      mainWindow.webContents.send('media:link-status', {
        id: mediaFile.id,
        ok: linkOk,
        path: upload.path || cloudPath,
        error: linkError,
      });
    } catch { /* window may be closing */ }
  }

  return {
    success: true,
    filePath: fullPath,
    filepath: fullPath,
    filename,
    fileSize: stats.size,
    mediaId: mediaFile.id,
    uploadOk: upload.ok,
    linkOk,
    uploadError: upload.error || linkError || null,
  };
}

/**
 * Resolve API key identity from the main process via the api-fetch handler.
 * Called after api:set-key to populate API_KEY_IDENTITY so sync can run.
 */
async function resolveMainIdentity(): Promise<void> {
  if (!API_KEY) {
    API_KEY_IDENTITY = null;
    return;
  }
  try {
    const base = resolveApiBase().replace(/\/$/, '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `ApiKey ${API_KEY}`,
      'X-API-Key': API_KEY || '',
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(`${base}/api/keys/whoami`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!resp.ok) {
        console.warn('[main] identity resolution failed:', resp.status);
        API_KEY_IDENTITY = null;
        broadcastApiKeyState('cleared');
        return;
      }
      const body = await resp.json();
      API_KEY_IDENTITY = {
        userId: body.userId || '',
        email: body.email || null,
        planId: body.planId || 'free',
        role: body.role || 'user',
        labs: Array.isArray(body.labs) ? body.labs : [],
      };
      console.log('[main] Identity resolved:', API_KEY_IDENTITY.email || 'no email', 'labs:', API_KEY_IDENTITY.labs.length);
      broadcastApiKeyState('resolved');
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.warn('[main] identity resolution error:', err);
  }
}

/**
 * Create the main application window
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
          broadcastApiKeyState('applied');
          console.log('🔑 Loaded API key from Keychain');
        }
      }
    } catch (e) {
      console.warn('⚠️ Could not load API key from Keychain:', (e as Error).message);
    }
    // Resolve identity if API_KEY is set (from env or Keychain)
    // AWAITED before createWindow() so renderer sees populated identity on mount
    if (API_KEY) {
      try {
        await resolveMainIdentity();
      } catch (err) {
        console.warn('[main] startup identity resolution failed:', err);
      }
    }

    await fileSystemService.init();

    // Register a custom protocol to securely serve media files.
    // This allows a strict CSP while still loading local resources.
    protocol.registerFileProtocol('media', (request, callback) => {
      const mediaDir = path.resolve(app.getPath('userData'), 'media');
      const rawPath = request.url.startsWith('media://')
        ? request.url.slice('media://'.length)
        : request.url.slice('media:'.length);

      let decodedPath: string;
      try {
        decodedPath = decodeURIComponent(rawPath);
      } catch {
        return callback({ error: -6 });
      }

      const absolutePath = path.resolve(mediaDir, decodedPath);
      const relativePath = path.relative(mediaDir, absolutePath);

      if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
        console.error('❌ Security violation: Attempted to access file outside of media directory:', absolutePath);
        return callback({ error: -6 });
      }

      callback({ path: absolutePath });
    });

    setupContentSecurityPolicy();
    setupIpcHandlers();
    setupSecurity();

    createWindow();
    // Verify persistence after window creation for visibility into DB state
    verifyPersistenceOnStartup();

    // Initialize camera service via isolated utility process
    // If libtoupcam.dylib or any native addon crashes, only the utility process dies
    cameraService = new CameraUtilityBridge(mainWindow || undefined);
    try {
      await cameraService.start();
      console.log('✅ Camera utility process started');
    } catch (err) {
      console.error('❌ Camera utility process failed to start:', err);
    }

    cameraService.setCaptureHandler(saveCapturedFrame);
    console.log('📸 Capture handler registered');

    // Forward frame data from utility process to renderer.
    // The utility already downscales/encodes preview frames; forward as-is.
    let forwardedFrames = 0;
    let droppedFrames = 0;
    let forwardedBytes = 0;
    let lastFrameStatsAt = Date.now();

    cameraService.setFrameCallback((frameData: any) => {
      if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) {
        droppedFrames++;
        return;
      }

      const payload = {
        encoding: frameData.encoding || 'rgb24',
        data:
          typeof frameData.data === 'string'
            ? frameData.data
            : frameData.data?.toString?.('base64') ?? '',
        width: frameData.width,
        height: frameData.height,
        sourceWidth: frameData.sourceWidth || frameData.width,
        sourceHeight: frameData.sourceHeight || frameData.height,
        timestamp: frameData.timestamp,
      };

      forwardedFrames++;
      forwardedBytes += payload.data.length;

      mainWindow.webContents.send('camera:frame-data', payload);

      const now = Date.now();
      if (now - lastFrameStatsAt >= 10000) {
        const mbps = (forwardedBytes / 1024 / 1024) / ((now - lastFrameStatsAt) / 1000);
        console.log(
          `📷 [main] frames forwarded=${forwardedFrames} dropped=${droppedFrames} ` +
            `~${mbps.toFixed(2)} MB/s encoding=${payload.encoding} ` +
            `${payload.sourceWidth}x${payload.sourceHeight}->${payload.width}x${payload.height}`
        );
        forwardedFrames = 0;
        droppedFrames = 0;
        forwardedBytes = 0;
        lastFrameStatsAt = now;
      }
    });

    // Forward state updates to renderer
    cameraService.setStateCallback((camState: any) => {
      if (mainWindow) {
        mainWindow.webContents.send('camera:update', camState);
      }
    });
    
    // Initialize cloud sync module with current auth state
    refreshCloudSyncAuthState();
    console.log('☁️ Cloud sync module initialized');
    
    // Inject cloud sync config into camera service for automatic uploads
    if (cameraService && typeof (cameraService as any).setCloudSyncConfig === 'function') {
      const userId = resolveActiveUserId();
      (cameraService as any).setCloudSyncConfig({
        bucket: resolveMediaBucket(),
        userId,
        buildCloudPath: buildCloudMediaPath
      });
      console.log('☁️ Camera service cloud sync configured');
    }

    // Register central IPC handlers for camera operations
    registerCameraIpcHandlers({ cameraService });
    console.log('✅ Camera IPC handlers registered');
    
    console.log('🎉 All services initialized successfully');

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

// ── Database: Samples ──────────────────────────────────────
  // Database IPC handlers
  ipcMain.handle('database:create-sample', async (event, sample) => {
    try {
      const baseSample = { ...sample };
      const sampleId = baseSample.id || crypto.randomUUID();
      baseSample.id = sampleId;

      // Enforce authenticated user ownership; never trust renderer-supplied user_id
      // If farm_id is set and we have a farm connection, use the farmer's UUID as user_id.
      // Otherwise (lab owner's own sample), use the lab owner's API key identity.
      try {
        const farmId = baseSample.farm_id || null;
        if (farmId) {
          const conn = FarmConnections.getConnectionByOwner(farmId);
          if (conn?.ownerId) {
            baseSample.user_id = conn.ownerId;  // farmer's UUID
          } else {
            const realUserId = resolveActiveUserId();
            if (realUserId) baseSample.user_id = realUserId;
          }
        } else {
          // No farm_id — this is the lab owner's own sample
          const realUserId = resolveActiveUserId();
          if (realUserId) baseSample.user_id = realUserId;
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

  // ── Database: Slides ───────────────────────────────────────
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

  // ── Database: Frames ───────────────────────────────────────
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
      // Use the sample's owner (user_id) for the cloud path, not the lab operator.
      // This ensures media routes to the correct S3 prefix: users/<sampleOwner>/...
      let ownerUserId = resolveActiveUserId(); // fallback: lab owner
      let farmKey: string | undefined;
      try {
        const sample = await databaseService.getSample(created.sampleId);
        if (sample) {
          // Use the sample's user_id (farmer's UUID for farmer samples)
          if ((sample as any).user_id) ownerUserId = (sample as any).user_id;
          if ((sample as any).farm_id) {
            const conn = FarmConnections.getConnectionByOwner((sample as any).farm_id);
            if (conn) farmKey = conn.apiKey;
          }
        }
      } catch { /* best-effort */ }
      const cloudPath = buildCloudMediaPath({ filename: created.filename, sampleId: created.sampleId, slideId: created.slideId, gridPosition: created.gridPosition, depthLevel: created.depthLevel }, ownerUserId);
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
      const userId = resolveActiveUserId();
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
  // ── File System ────────────────────────────────────────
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

  ipcMain.handle('filesystem:delete-media', async (event, mediaId) => {
    try {
      const media = await databaseService.getMediaFile(mediaId);
      if (!media) return false;

      const deleted = await fileSystemService.deleteMediaFile(media.filePath);
      if (deleted) {
        await databaseService.deleteMediaFile(mediaId);
      }
      return deleted;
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

  // ── Sync: Delta & Outbox Processing ──────────────────────────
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
  // ── Sync: Delta Application ─────────────────────────────────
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
  // ── Sync: Enqueue & Conflicts ───────────────────────────────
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

  // ── Outbox Worker ─────────────────────────────────────────────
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
        const resp = await fetch(`${resolveApiV1Base()}/sync/changes`, {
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

  // ── API Key identity resolution IPC (replaces auth:set-token) ──
  // ── Auth & Identity ──────────────────────────────────────────
  ipcMain.handle('api:get-identity', async () => {
    return { identity: API_KEY_IDENTITY };
  });

  // Allow renderer to push resolved identity back to main process
  // (belt-and-suspenders: main resolves on startup, but renderer may beat it)
  ipcMain.handle('api:set-identity', async (_event, identity: typeof API_KEY_IDENTITY) => {
    if (identity && !API_KEY_IDENTITY) {
      API_KEY_IDENTITY = identity;
      console.log('[main] Identity set from renderer:', identity.email || 'no email');
      broadcastApiKeyState('resolved');
    }
    return { ok: true };
  });

  ipcMain.handle('auth:get-user-id', async () => {
    const userId = resolveActiveUserId();
    return { userId };
  });

  // Legacy token bridge — kept for renderer compatibility, but API key auth is primary.
  ipcMain.handle('auth:set-token', async (_event, token?: string) => {
    AUTH_TOKEN = (token || '').trim() || null;
    refreshCloudSyncAuthState();
    return { ok: true };
  });

  ipcMain.handle('auth:get-token', async () => {
    return { token: AUTH_TOKEN };
  });

  // Token refresh — deprecated, always returns error since we removed JWT
  ipcMain.handle('auth:refresh-token', async () => {
    return { ok: false, error: 'JWT auth removed — use API key only' };
  });

  // Extract user profile info — deprecated, returns API key identity instead
  ipcMain.handle('auth:get-user-profile', async () => {
    if (API_KEY_IDENTITY) {
      return {
        ok: true,
        profile: {
          sub: API_KEY_IDENTITY.userId,
          email: API_KEY_IDENTITY.email,
          role: API_KEY_IDENTITY.role,
          plan: API_KEY_IDENTITY.planId,
          organization_id: null,
          farm_id: null,
        }
      };
    }
    return { ok: false, error: 'Not authenticated — enter API key in Settings' };
  });

  // List user's organizations and farms — deprecated
  ipcMain.handle('auth:get-user-orgs', async () => {
    return { ok: true, organizations: [], source: 'api-key' };
  });

  // Lab workflow handlers
  // ── Lab Workflow ─────────────────────────────────────────────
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
      const base = resolveApiV1Base();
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
  // ── Keychain Credentials ────────────────────────────────────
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
  // ── API Key Storage ──────────────────────────────────────────
  ipcMain.handle('api:store-key', async (_event, apiKey: string) => {
    try {
      if (!keytar) return { ok: false, error: 'Keytar not available' };
      const value = (apiKey || '').trim();
      if (!value) return { ok: false, error: 'Empty key' };
      await keytar.setPassword(KEYTAR_SERVICE, 'api-key', value);
      API_KEY = value;
      API_KEY_IDENTITY = null;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      broadcastApiKeyState('applied');
      resolveMainIdentity().catch(err => console.warn('[main] background identity resolution failed:', err));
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
      API_KEY_IDENTITY = null;
      AUTH_TOKEN = null;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      broadcastApiKeyState('cleared');
      console.log('🧹 API key removed from Keychain and cleared');
      return { ok: true };
    } catch (error) {
      console.error('Error removing API key:', error);
      return { ok: false, error: (error as Error).message };
    }
  });

  // ── Outbox UI ────────────────────────────────────────────────
  // Outbox UI controls IPC
  ipcMain.handle('sync:get-outbox', async (_event, status?: 'pending'|'sent'|'error'|'conflict') => {
    try {
      const rows = await databaseService.getOutbox(status);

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
  // ── Metrics & Diagnostics ────────────────────────────────────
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

  // ── Tenant Context ───────────────────────────────────────────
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
  // ── Dev Helpers ──────────────────────────────────────────────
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
        const userId = resolveActiveUserId();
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
  // ── App Utilities ────────────────────────────────────────────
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
  // ── API Proxy ────────────────────────────────────────────────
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
      API_KEY_IDENTITY = null;
      updateApiKey(API_KEY);
      refreshCloudSyncAuthState();
      broadcastApiKeyState('applied');
      // Resolve identity in background — populates API_KEY_IDENTITY for sync
      resolveMainIdentity().catch(err => console.warn('[main] background identity resolution failed:', err));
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
      const baseUrl = new URL(base);
      let url: string;
      if (path.startsWith('http')) {
        const requestedUrl = new URL(path);
        if (requestedUrl.origin !== baseUrl.origin) {
          return { ok: false, status: 0, error: 'API fetch path must stay on the configured API host', auth: 'none' };
        }
        url = requestedUrl.toString();
      } else {
        url = `${base}${path.startsWith('/') ? '' : '/'}${path}`;
      }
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
          body: options?.body,
          signal: AbortSignal.timeout(20000)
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
          body: options?.body,
          signal: AbortSignal.timeout(20000)
        });
        const contentType = resp.headers.get('content-type') || '';
        const body = contentType.includes('application/json') ? await resp.json().catch(() => null) : await resp.text();
        // If JWT fails with auth error, fall back to API key (JWT refresh removed)
        const jwtError = body?.error?.code || body?.error || '';
        const needsFallback = resp.status === 401 || resp.status === 403;
        if (needsFallback) {
          console.warn(`⚠️ JWT auth rejected for ${path} (${resp.status} ${jwtError}), falling back to API key...`);
          // Fall back to API key auth
          delete headers['Authorization'];
          headers['X-API-Key'] = API_KEY;
          headers['Authorization'] = `ApiKey ${API_KEY}`;
          const retryResp = await fetch(url, {
            method: options?.method || 'GET',
            headers,
            body: options?.body,
          signal: AbortSignal.timeout(20000)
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
        body: options?.body,
          signal: AbortSignal.timeout(20000)
      });
      const contentType = resp.headers.get('content-type') || '';
      let body = contentType.includes('application/json') ? await resp.json().catch(() => null) : await resp.text();
      // Auto-retry on 401 for JWT path: fall back to API key (JWT refresh removed)
      let jwtError = (typeof body === 'object' && body !== null) ? (body as any)?.error?.code || (body as any)?.error || '' : '';
      if (typeof jwtError !== 'string') jwtError = '';
      if (resp.status === 401 && authMode === 'jwt' && API_KEY) {
        // Fall back to API key if available
        console.warn(`⚠️ Standard API call got 401, falling back to API key...`);
        delete headers['Authorization'];
        headers['X-API-Key'] = API_KEY;
        headers['Authorization'] = `ApiKey ${API_KEY}`;
        const retryResp = await fetch(url, {
          method: options?.method || 'GET',
          headers,
          body: options?.body,
          signal: AbortSignal.timeout(20000)
        });
        const retryCT = retryResp.headers.get('content-type') || '';
        body = retryCT.includes('application/json') ? await retryResp.json().catch(() => null) : await retryResp.text();
        return { ok: retryResp.ok, status: retryResp.status, url, body, auth: 'api-key' };
      }
      return { ok: resp.ok, status: resp.status, url, body, auth: authMode };
    } catch (error) {
      console.error('API fetch proxy error:', error);
      return { ok: false, status: 0, error: (error as Error).message, auth: 'none' };
    }
  });

  // Cloud storage: upload a local file to bucket/path via presigned URL, fallback to proxy
  // ── Cloud Upload ─────────────────────────────────────────────
  ipcMain.handle('cloud:upload-file', async (_event, params: { bucket: string; path: string; filePath: string }) => {
    try {
      const { bucket, path: destPath, filePath } = params || ({} as any);
      if (!bucket || !destPath || !filePath) {
        return { ok: false, error: 'Missing bucket, path or filePath' };
      }
      if (!fileSystemService.isInsideMediaDirectory(filePath)) {
        return { ok: false, error: 'filePath must be inside the media directory' };
      }
      const fileStat = await fs.promises.stat(filePath);
      const expectedSizeBytes = Math.max(0, Number(fileStat.size || 0));
      // First, request a presigned upload token from the API
      const base = resolveApiV1Base();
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

  // Cloud storage: download an object via signed URL into the media directory
  ipcMain.handle('cloud:download-file', async (_event, params: { bucket: string; path: string; destinationPath: string; farmId?: string }) => {
    try {
      const { bucket, path: objectPath, destinationPath, farmId } = params || ({} as any);
      if (!bucket || !objectPath || !destinationPath) {
        return { ok: false, error: 'Missing bucket, path or destinationPath' };
      }
      if (!fileSystemService.isInsideMediaDirectory(destinationPath)) {
        return { ok: false, error: 'destinationPath must be inside the media directory' };
      }
      const farmKey = farmId ? FarmConnections.getConnection(farmId)?.apiKey || undefined : undefined;
      return await performCloudDownload(bucket, objectPath, destinationPath, farmKey);
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  });

  // Broadcast auth state to all renderer windows
  // ── Auth Broadcast ───────────────────────────────────────────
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
  // ── Supabase Auth Proxy ─────────────────────────────────────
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
      // Refresh token ignored — all auth is API-key based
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
  // ── Media Export ─────────────────────────────────────────────
  ipcMain.handle('media:export-sample', async (event, sampleId, exportDir) => {
    try {
      return await fileSystemService.exportSampleData(sampleId, exportDir);
    } catch (error) {
      console.error('Error exporting sample media:', error);
      throw error;
    }
  });

  // Application settings IPC handlers
  // ── Settings ─────────────────────────────────────────────────
  ipcMain.handle('settings:get', async () => {
    try {
      // Return combined settings from all services
      return {
        camera: cameraService ? await cameraService.getSettings() : {},
        storage: await storageService.getConfiguration(),
        // Add more service settings as needed
      };
    } catch (error) {
      console.error('Error getting application settings:', error);
      throw error;
    }
  });
  // ── API Key Management ──────────────────────────────────────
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
  // ── Farm Connections ────────────────────────────────────────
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

// Initialize the application
initializeApp(); 