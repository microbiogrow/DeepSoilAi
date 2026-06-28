/**
 * Camera IPC handlers for the Electron main process.
 *
 * Registers all ipcMain.handle() calls related to camera operations:
 * detection, connection, preview, capture, exposure, and streaming.
 */
import { ipcMain } from 'electron';
import { CameraSDKService } from '../services/camera.js';
import { cameraDriverManager } from '../services/camera/CameraDriverManager.js';

export interface CameraIpcContext {
  cameraService: any;
}

/**
 * Register all camera IPC handlers under the given context.
 * Must be called after the camera service is initialized.
 */
export function registerCameraIpcHandlers(ctx: CameraIpcContext): void {
  const { cameraService } = ctx;

  // Camera detection
  ipcMain.handle('camera:get-available', () => cameraService.getAvailableCameras());
  ipcMain.handle('camera:get-diagnostics', () => cameraDriverManager.getDiagnostics());
  ipcMain.handle('camera:get-usb-inventory', () => cameraService.getUSBDeviceInventory());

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

  // Stream info — always available (MockCameraDriver handles fallback internally)
  ipcMain.handle('camera:get-stream', () => (cameraService as CameraSDKService).getCameraStream());
  ipcMain.handle('camera:get-stream-info', () => (cameraService as CameraSDKService).getCameraStream());
  ipcMain.handle('camera:get-latest-frame', () => (cameraService as CameraSDKService).getLatestFrame());
  ipcMain.handle('camera:get-latest-image', () => (cameraService as CameraSDKService).getLatestCapturedImage());

  // Frame streaming
  ipcMain.handle('camera:set-frame-callback', (event, callbackId) => {
    return (cameraService as CameraSDKService).setFrameCallbackForRenderer(event.sender, callbackId);
  });
  ipcMain.handle('camera:set-frame-skip', (_event, interval) =>
    (cameraService as CameraSDKService).setFrameSkipInterval(interval));
  ipcMain.handle('camera:get-frame-skip', () =>
    (cameraService as CameraSDKService).getFrameSkipSettings());
}
