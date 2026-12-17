/**
 * TypeScript definitions for Electron APIs exposed to the renderer process
 */

interface ElectronAppInfo {
  getInfo: () => Promise<{
    version: string;
    appName: string;
    electronVersion: string;
    nodeVersion: string;
    platform: string;
    arch: string;
  }>;
}

interface ElectronUpdatesAPI {
  getUpdateStatus: () => Promise<{
    updateAvailable: boolean;
    updateDownloaded: boolean;
  }>;
  checkForUpdates: () => Promise<any>;
  downloadUpdate: () => Promise<{ status: string }>;
  installUpdate: () => Promise<{ status: string }>;
  
  // Event listeners
  onUpdateAvailable: (callback: (info: any) => void) => void;
  onUpdateDownloaded: (callback: (info: any) => void) => void;
  onDownloadProgress: (callback: (progressObj: { 
    bytesPerSecond: number;
    percent: number;
    transferred: number;
    total: number;
  }) => void) => void;
}

interface StreamInfo {
  type: string;
  useWebAPI?: boolean;
  captureMethod?: string;
  resolution?: string;
}

interface ElectronAPIBridge {
  // App information
  getAppVersion: () => Promise<string>;
  getAppName: () => Promise<string>;
  getAppPath: () => Promise<string>;
  
  // Camera operations
  getAvailableCameras: () => Promise<any[]>;
  getCameraDiagnostics: () => Promise<any>;
  getUSBDeviceInventory: () => Promise<{ devices: any[]; timestamp: number; platform: string }>;
  connectCamera: (cameraId: string) => Promise<void>;
  disconnectCamera: () => Promise<void>;
  startCameraPreview: () => Promise<void>;
  stopCameraPreview: () => Promise<void>;
  captureImage: (options?: any) => Promise<any>;
  captureStillImage: (options?: any) => Promise<{ success: boolean; filepath?: string; filename?: string; error?: string }>;
  captureVideo: (duration: number, options?: any) => Promise<any>;
  captureVideoMP4: (duration: number, options?: any) => Promise<{ success: boolean; filepath?: string; filename?: string; error?: string }>;
  getStillResolutions: () => Promise<Array<{width: number, height: number}>>;
  getCameraStatus: () => Promise<any>;
  getCameraStream: () => Promise<MediaStream>;
  getCameraStreamInfo: () => Promise<StreamInfo>;
  setFrameCallback: (callbackId: string) => Promise<void>;
  getLatestCapturedImage: () => Promise<string | null>;
  getLatestFrame: () => Promise<any>;
  getExposure: () => Promise<number>;
  setExposure: (exposure: number) => Promise<void>;
  setFrameSkip: (interval: number) => Promise<void>;
  getFrameSkip: () => Promise<number>;
  
  // Database operations
  createSample: (sampleData: any) => Promise<any>;
  getSample: (id: string) => Promise<any>;
  getSamples: (userId: string) => Promise<any[]>;
  deleteSample: (id: string) => Promise<boolean>;
  createSlide: (slideData: any) => Promise<any>;
  getSlides: (sampleId: string) => Promise<any[]>;
  getSampleDilutions: (sampleId: string) => Promise<any[]>;
  createSampleDilution: (sampleId: string, payload: any) => Promise<any>;
  createFrame: (frameData: any) => Promise<any>;
  getFrames: (slideId: string) => Promise<any[]>;
  generateFilename: (params: any) => Promise<string>;
  createMediaFile: (mediaFile: any) => Promise<any>;
  getMediaForGridPosition: (sampleId: string, slideId: string, gridPosition: string) => Promise<any[]>;
  getMediaForSlide: (sampleId: string, slideId: string) => Promise<any[]>;
  // Metadata services
  createOrganismAnnotation: (annotation: any) => Promise<any>;
  getOrganismsForMedia: (mediaId: string) => Promise<any[]>;
  saveOrganismAnnotations: (mediaId: string, items: any[]) => Promise<any>;
  syncMediaLabels: (mediaId: string) => Promise<any>;
  syncPendingLabels: (limit?: number) => Promise<any>;
  retryMediaUpload: (mediaId: string) => Promise<any>;
  getMediaUploadState: (mediaId: string) => Promise<any>;
  upsertMicroscopeSettings: (settings: any) => Promise<any>;
  getMicroscopeSettingsForMedia: (mediaId: string) => Promise<any | null>;
  upsertSlideDefaults: (slideId: string, settings: any) => Promise<any>;
  getSlideDefaults: (slideId: string) => Promise<any | null>;
  
  // Additional slide operations
  getSlide: (id: string) => Promise<any>;
  updateSlide: (id: string, slideData: any) => Promise<any>;
  deleteSlide: (id: string) => Promise<void>;
  
  // Additional frame operations
  getFrame: (id: string) => Promise<any>;
  updateFrame: (id: string, frameData: any) => Promise<any>;
  deleteFrame: (id: string) => Promise<void>;
  
  // Media operations
  saveImage: (imageData: any) => Promise<any>;
  saveVideo: (videoData: any) => Promise<any>;
  getMedia: (frameId: string) => Promise<any[]>;
  deleteMedia: (id: string) => Promise<void>;
  exportSampleMedia: (sampleId: string, exportDir: string) => Promise<any>;
  
  // File system operations
  saveMediaFile: (sourcePath: string, params: any) => Promise<any>;
  getSampleMedia: (sampleId: string) => Promise<any[]>;
  deleteMediaFile: (mediaId: string) => Promise<boolean>;
  getStorageStats: () => Promise<any>;
  exportSampleData: (sampleId: string, exportPath: string) => Promise<boolean>;
  importMediaFiles: (sourcePaths: string[], params: any) => Promise<any[]>;
  copyFile: (sourcePath: string, destinationPath: string) => Promise<boolean>;
  
  // File system operations (to be implemented)
  openFile: () => Promise<any>;
  saveFile: (data: any) => Promise<void>;
  exportData: (data: any) => Promise<void>;
  
  // Settings operations
  getSettings: () => Promise<any>;
  updateSettings: (settings: any) => Promise<void>;

  // Equipment operations
  getCurrentEquipment: () => Promise<any>;
  setCurrentEquipment: (equipment: any) => Promise<any>;
  onEquipmentUpdate: (callback: (eq: any) => void) => (() => void) | void;
  
  // Storage operations
  getStorageSettings: () => Promise<any>;
  saveStorageSettings: (settings: any) => Promise<void>;
  selectSecondaryDirectory: () => Promise<{ filePaths: string[]; canceled: boolean } | undefined>;
  openStorageDirectory: () => Promise<void>;
  cleanupStorage: () => Promise<void>;
  
  // Event listeners
  onCameraUpdate: (callback: (data: any) => void) => void;
  onCameraFrame: (callback: (event: any, frameData: any) => void) => void;
  onSampleUpdate: (callback: (data: any) => void) => void;
  onSlideUpdate: (callback: (data: any) => void) => void;
  onMediaUpdate: (callback: (data: any) => void) => void;
  removeAllListeners: (channel: string) => void;

  showOpenDialog: (options: Electron.OpenDialogOptions) => Promise<Electron.OpenDialogReturnValue>;
  showSaveDialog: (options: Electron.SaveDialogOptions) => Promise<Electron.SaveDialogReturnValue>;
  writeFile: (path: string, content: string) => Promise<void>;
  
  // Debug operations for packaged app diagnostics
  logToMain?: (message: string, data?: any) => Promise<void>;
  checkCameraConnection?: () => Promise<boolean>;

  // Auth operations
  setAuthToken: (token: string) => Promise<any>;
  getAuthToken: () => Promise<{ token?: string | null }>;
  getAuthUserId: () => Promise<{ userId: string | null }>;
  refreshAuthToken: () => Promise<any>;
  getUserProfile: () => Promise<any>;
  getUserOrgs: () => Promise<any>;
  getSavedCredentials: () => Promise<{ email: string; password: string }>;
  saveCredentials: (email: string, password: string) => Promise<void>;
  deleteCredentials: (email?: string) => Promise<void>;
  onAuthState: (callback: (info: { status: 'signed-in' | 'signed-out'; token?: string | null }) => void) => (() => void) | void;
  onAccountSwitched: (callback: (info: { previousEmail: string; currentEmail: string; message: string }) => void) => (() => void) | void;
  onAuthRequired: (callback: () => void) => (() => void) | void;
  onOAuthCallback: (callback: (url: string) => void) => (() => void) | void;
  getSupabaseUser: (token?: string) => Promise<any>;
  
  // Lab workflow operations
  setActiveLab: (labId: string) => Promise<any>;
  getActiveLab: () => Promise<{ ok: boolean; labId: string | null }>;
  claimSample: (sampleId: string) => Promise<any>;

  // Tenant context operations
  setTenantContext: (context: { organization_id?: string | null; farm_id?: string | null; project_id?: string | null }) => Promise<void>;

  // Sample update operation (was missing)
  updateSample: (id: string, updates: any) => Promise<any | null>;

  // API operations
  apiHealth: () => Promise<any>;
  getApiKeyPresent: () => Promise<boolean>;
  setApiKey: (apiKey: string) => Promise<void>;
  storeApiKey: (apiKey: string) => Promise<void>;
  removeApiKey: () => Promise<void>;
  getApiBase: () => Promise<string>;
  apiFetch: (path: string, options?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<any>;

  // Cloud operations
  uploadCloudFile: (bucket: string, path: string, filePath: string) => Promise<any>;
  uploadMediaById: (mediaId: string) => Promise<any>;
  downloadCloudFile: (bucket: string, path: string, destinationPath: string, farmId?: string) => Promise<any>;
  cloudGet: (path: string, options?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<any>;
  syncNow: () => Promise<any>;
  labClaimSample: (sampleId: string) => Promise<any>;
  openExternalUrl: (url: string) => Promise<void>;
}

interface Window {
  electron: {
    appInfo: ElectronAppInfo;
    updates?: ElectronUpdatesAPI;
  };
  electronAPI: ElectronAPIBridge;
}
