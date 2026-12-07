import { BrowserWindow } from 'electron';

// Lazy-load electron-updater so the app still launches when the module
// is not bundled inside the ASAR (e.g. during development or if excluded).
let autoUpdater: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  autoUpdater = require('electron-updater').autoUpdater;
} catch {
  console.warn('[AutoUpdater] electron-updater not available – auto-updates disabled');
}

/**
 * AutoUpdater Service
 *
 * Owns the electron-updater lifecycle only. IPC channels are registered
 * exactly once by the main process and delegate here, so re-creating the
 * app window (macOS dock activation) can never double-register a handler.
 */
export class AutoUpdaterService {
  private mainWindow: BrowserWindow | null = null;
  private updateCheckInterval: NodeJS.Timeout | null = null;
  private initialCheckTimer: NodeJS.Timeout | null = null;
  private updateAvailable = false;
  private updateDownloaded = false;
  private downloadInProgress = false;

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;
    this.setupAutoUpdater();
    this.setupUpdateCheckInterval();
  }

  /** Point the service at a newly created window. */
  setWindow(mainWindow: BrowserWindow | null): void {
    this.mainWindow = mainWindow;
  }

  get isAvailable(): boolean {
    return Boolean(autoUpdater);
  }

  getStatus(): { updateAvailable: boolean; updateDownloaded: boolean; downloading: boolean } {
    return {
      updateAvailable: this.updateAvailable,
      updateDownloaded: this.updateDownloaded,
      downloading: this.downloadInProgress,
    };
  }

  private setupAutoUpdater(): void {
    if (!autoUpdater) return;

    // Configure logging and explicit manual-download behaviour
    autoUpdater.logger = console;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;

    autoUpdater.on('checking-for-update', () => {
      this.sendStatusToWindow('Checking for update...');
    });

    autoUpdater.on('update-available', (info: any) => {
      this.updateAvailable = true;
      this.sendStatusToWindow('Update available.', info);
      this.mainWindow?.webContents.send('update-available', info);
    });

    autoUpdater.on('update-not-available', (info: any) => {
      this.sendStatusToWindow('Update not available.', info);
    });

    autoUpdater.on('error', (err: any) => {
      this.sendStatusToWindow('Error in auto-updater. ' + err);
    });

    autoUpdater.on('download-progress', (progressObj: any) => {
      this.sendStatusToWindow(
        `Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent}% ` +
          `(${progressObj.transferred}/${progressObj.total})`
      );
      this.mainWindow?.webContents.send('download-progress', progressObj);
    });

    autoUpdater.on('update-downloaded', (info: any) => {
      this.updateDownloaded = true;
      this.downloadInProgress = false;
      this.sendStatusToWindow('Update downloaded', info);
      this.mainWindow?.webContents.send('update-downloaded', info);
    });
  }

  private setupUpdateCheckInterval(): void {
    // Check for updates periodically (every hour)
    const ONE_HOUR = 60 * 60 * 1000;
    this.updateCheckInterval = setInterval(() => {
      void this.checkForUpdates();
    }, ONE_HOUR);

    // Initial update check after 2 minutes (to not slow down app startup)
    this.initialCheckTimer = setTimeout(() => {
      void this.checkForUpdates();
    }, 2 * 60 * 1000);
  }

  async checkForUpdates(): Promise<any> {
    try {
      if (!autoUpdater || process.env.NODE_ENV === 'development') {
        return { status: 'skipped', reason: autoUpdater ? 'development' : 'no-updater' };
      }
      console.log('[AutoUpdater] Checking for updates...');
      return await autoUpdater.checkForUpdates();
    } catch (error) {
      console.error('[AutoUpdater] Error checking for updates:', error);
      return { status: 'error', error: (error as Error).message };
    }
  }

  async downloadUpdate(): Promise<{ status: string; error?: string }> {
    if (!autoUpdater) return { status: 'no-updater' };
    if (this.updateDownloaded) return { status: 'downloaded' };
    if (!this.updateAvailable) return { status: 'no-update' };
    if (this.downloadInProgress) return { status: 'downloading' };

    this.downloadInProgress = true;
    try {
      await autoUpdater.downloadUpdate();
      return { status: 'downloading' };
    } catch (error) {
      this.downloadInProgress = false;
      const message = error instanceof Error ? error.message : String(error);
      this.sendStatusToWindow('Download failed: ' + message);
      return { status: 'error', error: message };
    }
  }

  installUpdate(): { status: string } {
    if (this.updateDownloaded && autoUpdater) {
      autoUpdater.quitAndInstall();
      return { status: 'installing' };
    }
    return { status: 'no-update' };
  }

  private sendStatusToWindow(text: string, data?: any): void {
    console.log('[AutoUpdater]', text, data || '');
  }

  /** Clean up timers. IPC handlers live in the main process and stay valid. */
  public destroy(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
    }
    if (this.initialCheckTimer) {
      clearTimeout(this.initialCheckTimer);
      this.initialCheckTimer = null;
    }
  }
}
