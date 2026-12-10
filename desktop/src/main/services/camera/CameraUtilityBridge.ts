/**
 * CameraUtilityBridge — Manages the isolated camera utility process lifecycle.
 *
 * Forks a child process that hosts all camera drivers. If the child crashes
 * (e.g., libtoupcam.dylib segfault), the bridge auto-restarts it and
 * transparently reconnects.
 *
 * The bridge exposes the same API as CameraSDKService so the IPC handlers
 * and main process code don't need to change.
 */

import { fork, ChildProcess } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { BrowserWindow, app } from 'electron';

const CAMERA_LOG_MAX_BYTES = 2 * 1024 * 1024;

function appendCameraLog(line: string): void {
  try {
    const file = path.join(app.getPath('userData'), 'camera.log');
    try {
      const stat = fs.statSync(file);
      if (stat.size > CAMERA_LOG_MAX_BYTES) {
        fs.renameSync(file, `${file}.1`);
      }
    } catch {
      /* first write */
    }
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${line}\n`, 'utf8');
  } catch {
    /* logging must never break camera startup */
  }
}

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}

export class CameraUtilityBridge {
  private child: ChildProcess | null = null;
  private requestId = 0;
  private pending = new Map<string, PendingRequest>();
  private mainWindow: BrowserWindow | null = null;
  private frameCallback: ((frameData: any) => void) | null = null;
  private stateCallback: ((state: any) => void) | null = null;
  private captureHandler: ((frameData: any, options?: any) => Promise<any>) | null = null;
  private ready = false;
  private restarting = false;
  private restartAttempts = 0;
  private maxRestarts = 5;
  private healthCheckTimer: ReturnType<typeof setInterval> | null = null;
  private utilityPath: string;

  constructor(mainWindow?: BrowserWindow) {
    this.mainWindow = mainWindow || null;

    // Resolve the compiled utility process entry point
    // In dev: ts compiles src/main/utility → dist/main/utility/
    // __dirname = dist/main/services/camera/ → go up two levels to dist/main/
    const isDev = process.env.NODE_ENV === 'development' || !process.resourcesPath;
    if (isDev) {
      this.utilityPath = path.resolve(__dirname, '..', '..', 'utility', 'camera-utility.js');
    } else {
      const unpackedPath = path.join(
        process.resourcesPath, 'app.asar.unpacked', 'dist', 'main', 'utility', 'camera-utility.js'
      );
      const asarPath = path.join(
        process.resourcesPath, 'app.asar', 'dist', 'main', 'utility', 'camera-utility.js'
      );
      this.utilityPath = fs.existsSync(unpackedPath) ? unpackedPath : asarPath;
    }
  }

  /**
   * Start the camera utility process. Returns when ready.
   */
  async start(): Promise<void> {
    if (this.child && this.ready) return;

    return new Promise((resolve, reject) => {
      try {
        console.log(`📷 CameraUtilityBridge: forking utility at ${this.utilityPath}`);
        this.child = fork(this.utilityPath, [], {
          stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
          env: {
            ...process.env,
            // `process.resourcesPath` is Electron-main-only. The utility child
            // is a plain Node process, so pass the packaged resource root
            // explicitly for native addon/dylib lookup.
            DEEPSOIL_RESOURCES_PATH: process.resourcesPath || '',
          },
        });

        this.child.stdout?.on('data', (data) => {
          const text = data.toString().trim();
          console.log(`📷 [camera-utility] ${text}`);
          appendCameraLog(`[utility] ${text}`);
        });

        this.child.stderr?.on('data', (data) => {
          const text = data.toString().trim();
          console.warn(`📷 [camera-utility:err] ${text}`);
          appendCameraLog(`[utility:err] ${text}`);
        });

        const readyTimeout = setTimeout(() => {
          if (!this.ready) {
            this.child?.kill();
            reject(new Error('Camera utility process startup timed out after 15s'));
          }
        }, 15000);

        this.child.on('message', (msg: any) => {
          if (msg.type === 'ready') {
            this.ready = true;
            this.restartAttempts = 0;
            clearTimeout(readyTimeout);
            this.startHealthCheck();
            console.log('📷 CameraUtilityBridge: utility process ready');
            appendCameraLog('[bridge] utility ready');
            resolve();
            return;
          }

          if (msg.type === 'crash') {
            console.error('📷 CameraUtilityBridge: utility reported crash:', msg.error);
            return;
          }

          if (msg.type === 'frame' && this.frameCallback) {
            // The utility encodes preview frames (JPEG) or sends packed RGB24.
            // Pass the payload through untouched — re-encoding a 25 MB buffer
            // here is pure overhead.
            try {
              this.frameCallback({
                encoding: msg.encoding || 'rgb24',
                data: msg.data,
                width: msg.width || 0,
                height: msg.height || 0,
                sourceWidth: msg.sourceWidth || msg.width || 0,
                sourceHeight: msg.sourceHeight || msg.height || 0,
                timestamp: msg.timestamp || Date.now(),
              });
            } catch (err) {
              // Frame handling error — non-fatal
            }
            return;
          }

          if (msg.type === 'state-update' && this.stateCallback) {
            this.stateCallback(msg.state);
            return;
          }

          // Response to a pending request
          if (typeof msg.id !== 'undefined') {
            const pending = this.pending.get(msg.id);
            if (pending) {
              clearTimeout(pending.timeout);
              this.pending.delete(msg.id);
              if (msg.ok) {
                pending.resolve(msg.result);
              } else {
                pending.reject(new Error(msg.error || 'Unknown camera error'));
              }
            }
          }
        });

        this.child.on('exit', (code, signal) => {
          console.warn(`📷 CameraUtilityBridge: child exited (code=${code}, signal=${signal})`);
          appendCameraLog(`[bridge] child exited code=${code} signal=${signal}`);
          this.ready = false;
          this.stopHealthCheck();
          this.rejectAllPending(new Error(`Camera utility process exited (code=${code})`));

          // Auto-restart unless we're shutting down
          if (!this.restarting && this.restartAttempts < this.maxRestarts) {
            this.restartAttempts++;
            console.log(`📷 CameraUtilityBridge: auto-restarting (attempt ${this.restartAttempts}/${this.maxRestarts})...`);
            setTimeout(() => this.restart(), 2000);
          }
        });

        this.child.on('error', (err) => {
          console.error('📷 CameraUtilityBridge: fork error:', err.message);
          clearTimeout(readyTimeout);
          reject(err);
        });

      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Restart the utility process after a crash.
   */
  private async restart(): Promise<void> {
    this.restarting = true;
    try {
      this.cleanup();
      await this.start();
    } catch (err) {
      console.error('📷 CameraUtilityBridge: restart failed:', err);
    } finally {
      this.restarting = false;
    }
  }

  /**
   * Gracefully stop the utility process.
   */
  async stop(): Promise<void> {
    this.restarting = true; // prevent auto-restart
    this.stopHealthCheck();
    this.rejectAllPending(new Error('Camera utility process shutting down'));
    this.cleanup();
    console.log('📷 CameraUtilityBridge: stopped');
  }

  private cleanup(): void {
    if (this.child) {
      try { this.child.kill('SIGTERM'); } catch { /* ok */ }
      this.child = null;
    }
    this.ready = false;
  }

  // ── Health check ──────────────────────────────────────────────────────

  private startHealthCheck(): void {
    this.stopHealthCheck();
    this.healthCheckTimer = setInterval(() => {
      if (this.ready) return;
      // If child exited without us noticing, trigger restart
      if (!this.child && !this.restarting && this.restartAttempts < this.maxRestarts) {
        console.warn('📷 CameraUtilityBridge: health check failed — restarting');
        this.restart();
      }
    }, 5000);
  }

  private stopHealthCheck(): void {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
  }

  // ── Request/response ──────────────────────────────────────────────────

  private call(method: string, args: any[] = []): Promise<any> {
    if (!this.ready || !this.child) {
      return Promise.reject(new Error('Camera utility process not ready'));
    }

    return new Promise((resolve, reject) => {
      const id = String(++this.requestId);
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Camera request '${method}' timed out after 30s`));
      }, 30000);

      this.pending.set(id, { resolve, reject, timeout });
      this.child!.send({ id, method, args });
    });
  }

  private rejectAllPending(err: Error): void {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timeout);
      pending.reject(err);
    }
    this.pending.clear();
  }

  // ── Public API (mirrors CameraSDKService) ─────────────────────────────

  setFrameCallback(cb: (frameData: any) => void): void {
    this.frameCallback = cb;
  }

  setStateCallback(cb: (state: any) => void): void {
    this.stateCallback = cb;
  }

  setCaptureHandler(handler: (frameData: any, options?: any) => Promise<any>): void {
    this.captureHandler = handler;
  }

  async getAvailableCameras() { return this.call('getAvailableCameras'); }
  async getUSBDeviceInventory() { return this.call('getUSBDeviceInventory'); }
  async getDiagnostics() { return this.call('getDiagnostics'); }
  async getStatus() { return this.call('getStatus'); }
  async connectToCamera(id: string) { return this.call('connectToCamera', [id]); }
  async disconnectCamera() { return this.call('disconnectCamera'); }
  async startCameraPreview() { return this.call('startCameraPreview'); }
  async stopCameraPreview() { return this.call('stopCameraPreview'); }
  async captureImage(opts?: any) {
    const raw = await this.call('captureImage', [opts]);
    if (this.captureHandler) {
      return this.captureHandler(raw, opts);
    }
    return raw;
  }
  async captureStillImage(opts?: any) {
    const result = await this.captureImage(opts);
    if (result && result.filePath) {
      return {
        success: true,
        filepath: result.filePath,
        filename: result.filename,
        fileSize: result.fileSize,
      };
    }
    return result;
  }
  async captureVideo(duration: number, opts?: any) { return this.call('captureVideo', [duration, opts]); }
  async captureVideoMP4(duration: number, opts?: any) { return this.call('captureVideoMP4', [duration, opts]); }
  async getStillResolutions() { return this.call('getStillResolutions'); }
  async getExposure() { return this.call('getExposure'); }
  async setExposure(v: number) { return this.call('setExposure', [v]); }
  async getSettings() { return this.call('getStatus'); }
  async updateSettings(s: any) { return this.call('updateSettings', [s]); }
  async getCameraStream() { return this.call('getCameraStream'); }
  async getLatestFrame() { return this.call('getLatestFrame'); }
  async getLatestCapturedImage() {
    const frame = await this.call('getLatestFrame');
    if (!frame || !frame.data) return null;
    return `data:image/jpeg;base64,${frame.data}`;
  }
  async setFrameCallbackForRenderer() { return this.call('setFrameCallbackForRenderer'); }
  async setFrameSkipInterval(i: number) { return this.call('setFrameSkipInterval', [i]); }
  async getFrameSkipSettings() { return this.call('getFrameSkipSettings'); }

  // Cloud sync is handled in main process — pass-through
  async setCloudSyncConfig(_config: any) {
    // Cloud sync runs in main process, not utility
  }
}
