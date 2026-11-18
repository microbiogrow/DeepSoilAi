import { contextBridge, ipcRenderer } from 'electron';

/**
 * Expose protected methods that allow the renderer process to use
 * the ipcRenderer without exposing the entire object
 * This provides a secure way for the renderer to communicate with the main process
 */
// Expose electron API for app info
contextBridge.exposeInMainWorld('electron', {
  // App info API
  appInfo: {
    getInfo: () => ipcRenderer.invoke('get-app-info')
  },
  
  // Updates API
  updates: {
    getUpdateStatus: () => ipcRenderer.invoke('get-update-status'),
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    downloadUpdate: () => ipcRenderer.invoke('download-update'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    
    // Event listeners
    onUpdateAvailable: (callback: (info: any) => void) => {
      ipcRenderer.on('update-available', (_event, info) => callback(info));
    },
    onUpdateDownloaded: (callback: (info: any) => void) => {
      ipcRenderer.on('update-downloaded', (_event, info) => callback(info));
    },
    onDownloadProgress: (callback: (progressObj: any) => void) => {
      ipcRenderer.on('download-progress', (_event, progressObj) => callback(progressObj));
    }
  }
});

contextBridge.exposeInMainWorld('electronAPI', {
  // App information
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  getAppName: () => ipcRenderer.invoke('app:get-name'),
  getAppPath: () => ipcRenderer.invoke('app:get-path'),
  
  // Camera operations
  getAvailableCameras: () => ipcRenderer.invoke('camera:get-available'),
  getCameraDiagnostics: () => ipcRenderer.invoke('camera:get-diagnostics'),
  getUSBDeviceInventory: () => ipcRenderer.invoke('camera:get-usb-inventory'),
  connectCamera: (cameraId: string) => ipcRenderer.invoke('camera:connect', cameraId),
  disconnectCamera: () => ipcRenderer.invoke('camera:disconnect'),
  startCameraPreview: () => ipcRenderer.invoke('camera:start-preview'),
  stopCameraPreview: () => ipcRenderer.invoke('camera:stop-preview'),
  captureImage: (options?: any) => ipcRenderer.invoke('camera:capture-image', options),
  captureStillImage: (options?: any) => ipcRenderer.invoke('camera:capture-still-image', options),
  captureVideo: (duration: number, options?: any) => ipcRenderer.invoke('camera:capture-video', duration, options),
  captureVideoMP4: (duration: number, options?: any) => ipcRenderer.invoke('camera:capture-video-mp4', duration, options),
  getStillResolutions: () => ipcRenderer.invoke('camera:get-still-resolutions'),
  getCameraStatus: () => ipcRenderer.invoke('camera:get-status'),
  getCameraStream: () => ipcRenderer.invoke('camera:get-stream'),
  getCameraStreamInfo: () => ipcRenderer.invoke('camera:get-stream-info'),
  setFrameCallback: (callbackId: string) => ipcRenderer.invoke('camera:set-frame-callback', callbackId),
  getLatestCapturedImage: () => ipcRenderer.invoke('camera:get-latest-image'),
  getLatestFrame: () => ipcRenderer.invoke('camera:get-latest-frame'),
  getExposure: () => ipcRenderer.invoke('camera:get-exposure'),
  setExposure: (exposure: number) => ipcRenderer.invoke('camera:set-exposure', exposure),
  setFrameSkip: (interval: number) => ipcRenderer.invoke('camera:set-frame-skip', interval),
  getFrameSkip: () => ipcRenderer.invoke('camera:get-frame-skip'),
  
  // Database operations
  createSample: (sampleData: any) => ipcRenderer.invoke('database:create-sample', sampleData),
  getSample: (id: string) => ipcRenderer.invoke('database:get-sample', id),
  getSamples: (userId: string) => ipcRenderer.invoke('database:get-samples', userId),
  updateSample: (id: string, updates: any) => ipcRenderer.invoke('database:update-sample', id, updates),
  deleteSample: (id: string) => ipcRenderer.invoke('database:delete-sample', id),
  createSlide: (slideData: any) => ipcRenderer.invoke('database:create-slide', slideData),
  getSlides: (sampleId: string) => ipcRenderer.invoke('database:get-slides', sampleId),
  createFrame: (frameData: any) => ipcRenderer.invoke('database:create-frame', frameData),
  getFrames: (slideId: string) => ipcRenderer.invoke('database:get-frames', slideId),
  generateFilename: (params: any) => ipcRenderer.invoke('database:generate-filename', params),
  createMediaFile: (mediaFile: any) => ipcRenderer.invoke('database:create-media-file', mediaFile),
  getMediaForGridPosition: (sampleId: string, slideId: string, gridPosition: string) => ipcRenderer.invoke('database:get-media-for-grid-position', sampleId, slideId, gridPosition),
  getMediaForSlide: (sampleId: string, slideId: string) => ipcRenderer.invoke('database:get-media-for-slide', sampleId, slideId),
  getRecentMedia: (limit?: number) => ipcRenderer.invoke('database:get-recent-media', limit),

  // Metadata services: organism annotations
  createOrganismAnnotation: (annotation: any) => ipcRenderer.invoke('database:create-organism-annotation', annotation),
  getOrganismsForMedia: (mediaId: string) => ipcRenderer.invoke('database:get-organisms-for-media', mediaId),

  // Metadata services: microscope settings (upsert by mediaId)
  upsertMicroscopeSettings: (settings: any) => ipcRenderer.invoke('database:upsert-microscope-settings', settings),
  getMicroscopeSettingsForMedia: (mediaId: string) => ipcRenderer.invoke('database:get-microscope-settings', mediaId),
  upsertSlideDefaults: (slideId: string, settings: any) => ipcRenderer.invoke('database:upsert-slide-defaults', slideId, settings),
  getSlideDefaults: (slideId: string) => ipcRenderer.invoke('database:get-slide-defaults', slideId),
  
  // Additional slide operations (to be implemented)
  getSlide: (id: string) => ipcRenderer.invoke('slide:get', id),
  updateSlide: (id: string, slideData: any) => ipcRenderer.invoke('slide:update', id, slideData),
  deleteSlide: (id: string) => ipcRenderer.invoke('slide:delete', id),
  
  // Additional frame operations (to be implemented)
  getFrame: (id: string) => ipcRenderer.invoke('frame:get', id),
  updateFrame: (id: string, frameData: any) => ipcRenderer.invoke('frame:update', id, frameData),
  deleteFrame: (id: string) => ipcRenderer.invoke('frame:delete', id),
  
  // File system operations
  saveMediaFile: (sourcePath: string, params: any) => ipcRenderer.invoke('filesystem:save-media', sourcePath, params),
  getSampleMedia: (sampleId: string) => ipcRenderer.invoke('filesystem:get-sample-media', sampleId),
  deleteMediaFile: (mediaId: string) => ipcRenderer.invoke('filesystem:delete-media', mediaId),
  getStorageStats: () => ipcRenderer.invoke('filesystem:get-storage-stats'),
  exportSampleData: (sampleId: string, exportPath: string) => ipcRenderer.invoke('filesystem:export-sample', sampleId, exportPath),
  importMediaFiles: (sourcePaths: string[], params: any) => ipcRenderer.invoke('filesystem:import-media', sourcePaths, params),
  
  // Media operations (to be implemented)
  saveImage: (imageData: any) => ipcRenderer.invoke('media:save-image', imageData),
  saveVideo: (videoData: any) => ipcRenderer.invoke('media:save-video', videoData),
  getMedia: (frameId: string) => ipcRenderer.invoke('media:get-all', frameId),
  deleteMedia: (id: string) => ipcRenderer.invoke('media:delete', id),
  exportSampleMedia: (sampleId: string, exportDir: string) => ipcRenderer.invoke('media:export-sample', sampleId, exportDir),
  
  // File system operations (to be implemented)
  openFile: () => ipcRenderer.invoke('file:open'),
  saveFile: (data: any) => ipcRenderer.invoke('file:save', data),
  exportData: (data: any) => ipcRenderer.invoke('file:export', data),
  
  // Settings operations (to be implemented)
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (settings: any) => ipcRenderer.invoke('camera:update-settings', settings),
  
  // Storage operations
  getStorageSettings: () => ipcRenderer.invoke('storage:get-settings'),
  saveStorageSettings: (settings: any) => ipcRenderer.invoke('storage:save-settings', settings),
  selectSecondaryDirectory: () => ipcRenderer.invoke('storage:select-secondary-directory'),
  openStorageDirectory: () => ipcRenderer.invoke('storage:open-directory'),
  cleanupStorage: () => ipcRenderer.invoke('storage:cleanup'),

  // Sync operations
  applySyncDelta: (delta: any) => ipcRenderer.invoke('sync:apply-delta', delta),
  getSyncStats: () => ipcRenderer.invoke('sync:get-stats'),
  enqueueOutbox: (item: any) => ipcRenderer.invoke('sync:enqueue', item),
  getSyncConflicts: () => ipcRenderer.invoke('sync:get-conflicts'),
  resolveSyncConflict: (conflictId: number, action: 'accept_server'|'force_client') => ipcRenderer.invoke('sync:resolve-conflict', conflictId, action),
  // Outbox controls
  getOutbox: (status?: 'pending'|'sent'|'error'|'conflict') => ipcRenderer.invoke('sync:get-outbox', status),
  retryOutboxItem: (id: number) => ipcRenderer.invoke('sync:retry-outbox', id),
  cancelOutboxItem: (id: number) => ipcRenderer.invoke('sync:cancel-outbox', id),
  flushOutboxNow: () => ipcRenderer.invoke('sync:flush-outbox'),
  // Auth — API key-based (no JWT)
  getApiKeyPresent: () => ipcRenderer.invoke('api:key-present'),
  setApiKey: (apiKey: string) => ipcRenderer.invoke('api:set-key', apiKey),
  storeApiKey: (apiKey: string) => ipcRenderer.invoke('api:store-key', apiKey),
  removeApiKey: () => ipcRenderer.invoke('api:remove-key'),
  getApiKeyIdentity: () => ipcRenderer.invoke('api:get-identity'),
  setApiKeyIdentity: (identity: any) => ipcRenderer.invoke('api:set-identity', identity),
  getApiBase: () => ipcRenderer.invoke('api:get-base'),
  apiFetch: (path: string, options?: { method?: string; headers?: Record<string,string>; body?: string }) => ipcRenderer.invoke('api:fetch', path, options),
  apiHealth: () => ipcRenderer.invoke('api:health'),
  getAuthUserId: () => ipcRenderer.invoke('auth:get-user-id'),
  setAuthToken: (token: string) => ipcRenderer.invoke('auth:set-token', token),
  getAuthToken: () => ipcRenderer.invoke('auth:get-token'),
  refreshAuthToken: () => ipcRenderer.invoke('auth:refresh-token'),
  getUserProfile: () => ipcRenderer.invoke('auth:get-user-profile'),
  getUserOrgs: () => ipcRenderer.invoke('auth:get-user-orgs'),
  getSavedCredentials: () => ipcRenderer.invoke('auth:get-saved-credentials'),
  saveCredentials: (email: string, password: string) => ipcRenderer.invoke('auth:save-credentials', email, password),
  deleteCredentials: (email?: string) => ipcRenderer.invoke('auth:delete-credentials', email),
  getSupabaseUser: (token?: string) => ipcRenderer.invoke('supabase:get-user', token),
  claimSample: (sampleId: string) => ipcRenderer.invoke('lab:claim-sample', sampleId),
  labClaimSample: (sampleId: string) => ipcRenderer.invoke('lab:claim-sample', sampleId),
  openExternalUrl: (url: string) => ipcRenderer.invoke('app:open-external', url),
  getActiveLab: () => ipcRenderer.invoke('lab:get-active-lab'),
  setActiveLab: (labId: string) => ipcRenderer.invoke('lab:set-active-lab', labId),
  // API Key management (user-facing, generates dsa_k_* keys for lab/farm connections)
  generateApiKey: (params?: { label?: string; scopes?: string[]; expiresInDays?: number }) => ipcRenderer.invoke('api-keys:generate', params || {}),
  listApiKeys: () => ipcRenderer.invoke('api-keys:list'),
  revokeApiKey: (keyId: string) => ipcRenderer.invoke('api-keys:revoke', keyId),
  verifyApiKey: (apiKey: string) => ipcRenderer.invoke('api-keys:verify', apiKey),
  // Multi-Farm Connections (lab desktop connects to multiple farmer accounts)
  listFarmConnections: () => ipcRenderer.invoke('farm-connections:list'),
  addFarmConnection: (params: { farmLabel: string; apiKey: string }) => ipcRenderer.invoke('farm-connections:add', params),
  removeFarmConnection: (id: string) => ipcRenderer.invoke('farm-connections:remove', id),
  getFarmConnection: (id: string) => ipcRenderer.invoke('farm-connections:get', id),
  getFarmConnectionByOwner: (ownerId: string) => ipcRenderer.invoke('farm-connections:get-by-owner', ownerId),
  updateFarmConnection: (params: { id: string; farmLabel?: string }) => ipcRenderer.invoke('farm-connections:update', params),
  // Cloud uploads/downloads
  uploadCloudFile: (bucket: string, path: string, filePath: string) => ipcRenderer.invoke('cloud:upload-file', { bucket, path, filePath }),
  uploadMediaById: (mediaId: string) => ipcRenderer.invoke('cloud:upload-media-by-id', mediaId),
  cloudGet: (path: string, options?: { method?: string; headers?: Record<string,string>; body?: string }) => ipcRenderer.invoke('api:fetch', path, options),
  downloadCloudFile: (bucket: string, path: string, destinationPath: string, farmId?: string) =>
    ipcRenderer.invoke('cloud:download-file', { bucket, path, destinationPath, farmId }),
  syncNow: () => ipcRenderer.invoke('sync:flush-outbox'),
  copyFile: (sourcePath: string, destinationPath: string) => ipcRenderer.invoke('filesystem:copy-file', sourcePath, destinationPath),
  // API Key identity state broadcast (replaces auth:state)
  onApiKeyState: (callback: (info: { status: string; identity?: any }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: { status: string; identity?: any }) => callback(info);
    ipcRenderer.on('apikey:state', listener);
    return () => ipcRenderer.removeListener('apikey:state', listener);
  },
  onAuthState: (callback: (info: { status: 'signed-in' | 'signed-out'; email?: string | null; token?: string | null }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: any) => callback(info);
    ipcRenderer.on('auth:state', listener);
    return () => ipcRenderer.removeListener('auth:state', listener);
  },
  onAccountSwitched: (callback: (info: { previousEmail: string; currentEmail: string; message: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: any) => callback({
      previousEmail: info?.previousEmail || '',
      currentEmail: info?.identity?.email || info?.email || '',
      message: info?.message || 'Account switched',
    });
    ipcRenderer.on('apikey:state', listener);
    return () => ipcRenderer.removeListener('apikey:state', listener);
  },
  onAuthRequired: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('sync:auth-required', listener);
    return () => ipcRenderer.removeListener('sync:auth-required', listener);
  },
  onOAuthCallback: (callback: (url: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, url: string) => callback(url);
    ipcRenderer.on('oauth:callback', listener);
    return () => ipcRenderer.removeListener('oauth:callback', listener);
  },
  onMediaUploadStatus: (callback: (info: { id: string; ok: boolean; path?: string; error?: string|null }) => void) => {
    ipcRenderer.on('media:upload-status', (_event, info) => callback(info));
  },
  onMediaLinkStatus: (callback: (info: { id: string; ok: boolean; path?: string; error?: string|null }) => void) => {
    ipcRenderer.on('media:link-status', (_event, info) => callback(info));
  },
  // Quota exceeded notification
  onQuotaExceeded: (callback: (info: { error?: string; message: string; currentCount?: number; maxAllowed?: number; upgradeUrl: string }) => void) => {
    ipcRenderer.on('sync:quota-exceeded', (_event, info) => callback(info));
  },
  // Tenant context (org/farm/project) for multi-tenant samples
  getTenantContext: () => ipcRenderer.invoke('tenant:get-context'),
  setTenantContext: (ctx: { organization_id?: string|null; farm_id?: string|null; project_id?: string|null }) => ipcRenderer.invoke('tenant:set-context', ctx),
  getTenantDbInfo: () => ipcRenderer.invoke('tenant:get-db-info'),

  // Lightweight diagnostics logging
  onDiagLog: (callback: (entry: { ts: string; message: string; data?: any }) => void) => {
    ipcRenderer.on('diag:log', (_event, entry) => callback(entry));
  },
  logToMain: (message: string, data?: any) => {
    ipcRenderer.send('diag:log', { ts: new Date().toISOString(), message, data });
  },

  // Metrics
  getMetrics: () => ipcRenderer.invoke('metrics:get'),
  getMetricsTrend: (limit?: number) => ipcRenderer.invoke('metrics:get-trend', limit),
  // Equipment
  getCurrentEquipment: () => ipcRenderer.invoke('equipment:get-current'),
  setCurrentEquipment: (equipment: any) => ipcRenderer.invoke('equipment:set-current', equipment),
  onEquipmentUpdate: (callback: (eq: any) => void) => {
    const listener = (_event: any, eq: any) => callback(eq);
    ipcRenderer.on('equipment:update', listener);
    return () => ipcRenderer.removeListener('equipment:update', listener);
  },
  // Dev seed
  seedDevSamples: () => ipcRenderer.invoke('dev:seed-samples'),
  enqueueExistingDev: () => ipcRenderer.invoke('dev:enqueue-existing'),
  createDevMedia: () => ipcRenderer.invoke('dev:create-media'),
  // Diagnostics
  getSamplesCount: () => ipcRenderer.invoke('database:get-samples-count'),
  getDbPath: () => ipcRenderer.invoke('database:get-db-path'),

  // Alignment operations
  getAlignmentStatus: (userId?: string) => ipcRenderer.invoke('alignment:get-status', userId),
  getAlignmentDetails: (sampleId: string) => ipcRenderer.invoke('alignment:get-details', sampleId),
  reconcileSample: (sampleId: string) => ipcRenderer.invoke('alignment:reconcile-sample', sampleId),
  
  // Event listeners for real-time updates
  onCameraUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on('camera:update', (event, data) => callback(data));
  },

  onCameraFrame: (callback: (event: any, frameData: any) => void) => {
    ipcRenderer.on('camera:frame-data', (event, data) => callback(event, data));
  },
  
  onSampleUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on('sample:update', (event, data) => callback(data));
  },
  onSlideUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on('slide:update', (event, data) => callback(data));
  },
  // Allow renderer to request a manual persistence verification run
  verifyPersistence: () => ipcRenderer.invoke('app:verify-persistence')
  ,
  onMediaUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on('media:update', (event, data) => callback(data));
  },
  
  // Remove event listeners
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },

  showOpenDialog: (options: Electron.OpenDialogOptions) => ipcRenderer.invoke('dialog:open', options),
  showSaveDialog: (options: Electron.SaveDialogOptions) => ipcRenderer.invoke('dialog:save', options),
  writeFile: (path: string, content: string) => ipcRenderer.invoke('fs:writeFile', { path, content }),
  isPackaged: process.env.NODE_ENV === 'production',
  checkCameraConnection: async () => {
    const status = await ipcRenderer.invoke('camera:get-status');
    return Boolean(status?.isConnected);
  },
});

/**
 * Type definitions for the exposed API
 * This ensures type safety when using the API in the renderer process
 */
// Type declarations are handled in src/renderer/types/electron.d.ts 