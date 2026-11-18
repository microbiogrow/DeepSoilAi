import { BrowserWindow, ipcMain } from 'electron';

// Lazy-load electron-updater so the app still launches when the module
// is not bundled inside the ASAR (e.g. during development or if excluded).
let autoUpdater: any = null;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch {
  console.warn('[AutoUpdater] electron-updater not available – auto-updates disabled');
}

/**
 * AutoUpdater Service
 * This service manages automatic updates for the application
 */
export class AutoUpdaterService {
  private mainWindow: BrowserWindow | null = null;
  private updateCheckInterval: NodeJS.Timeout | null = null;
  private updateAvailable: boolean = false;
  private updateDownloaded: boolean = false;
  private downloadInProgress: boolean = false;

  /**
   * Initialize the auto updater service
   * @param mainWindow The main application window
   */
  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;
    this.setupAutoUpdater();
    this.setupUpdateCheckInterval();
    this.setupIpcHandlers();
  }

  /**
   * Set up the auto updater event handlers
   */
  private setupAutoUpdater(): void {
    if (!autoUpdater) return;

    // Configure logging and explicit manual-download behaviour
    autoUpdater.logger = console;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    
    // Set up event handlers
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
      let log_message = 'Download speed: ' + progressObj.bytesPerSecond;
      log_message = log_message + ' - Downloaded ' + progressObj.percent + '%';
      log_message = log_message + ' (' + progressObj.transferred + "/" + progressObj.total + ')';
      this.sendStatusToWindow(log_message);
      
      // Send progress to renderer
      this.mainWindow?.webContents.send('download-progress', progressObj);
    });

    autoUpdater.on('update-downloaded', (info: any) => {
      this.updateDownloaded = true;
      this.downloadInProgress = false;
      this.sendStatusToWindow('Update downloaded', info);
      this.mainWindow?.webContents.send('update-downloaded', info);
    });
  }
  
  /**
   * Set up periodic update checks
   */
  private setupUpdateCheckInterval(): void {
    // Check for updates periodically (every hour)
    const ONE_HOUR = 60 * 60 * 1000;
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates();
    }, ONE_HOUR);
    
    // Initial update check after 2 minutes (to not slow down app startup)
    setTimeout(() => {
      this.checkForUpdates();
    }, 2 * 60 * 1000);
  }
  
  /**
   * Set up IPC handlers for update-related actions from renderer
   */
  private setupIpcHandlers(): void {
    ipcMain.handle('check-for-updates', () => {
      return this.checkForUpdates();
    });
    
    ipcMain.handle('download-update', async () => {
      if (!autoUpdater) {
        return { status: 'no-updater' };
      }
      if (this.updateDownloaded) {
        return { status: 'downloaded' };
      }
      if (!this.updateAvailable) {
        return { status: 'no-update' };
      }
      if (this.downloadInProgress) {
        return { status: 'downloading' };
      }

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
    });
    
    ipcMain.handle('install-update', () => {
      if (this.updateDownloaded && autoUpdater) {
        autoUpdater.quitAndInstall();
        return Promise.resolve({ status: 'installing' });
      }
      return Promise.resolve({ status: 'no-update' });
    });
    
    ipcMain.handle('get-update-status', () => {
      return Promise.resolve({ 
        updateAvailable: this.updateAvailable,
        updateDownloaded: this.updateDownloaded
      });
    });
  }

  /**
   * Send status updates to the main window
   * @param text Status message
   * @param data Optional data to include
   */
  private sendStatusToWindow(text: string, data?: any): void {
    console.log('[AutoUpdater]', text, data || '');
  }

  /**
   * Check for updates
   */
  private async checkForUpdates(): Promise<any> {
    try {
      if (!autoUpdater || process.env.NODE_ENV === 'development') {
        console.log('[AutoUpdater] Skipping update check (updater unavailable or dev mode)');
        return { status: 'skipped', reason: autoUpdater ? 'development' : 'no-updater' };
      }
      
      console.log('[AutoUpdater] Checking for updates...');
      return await autoUpdater.checkForUpdates();
    } catch (error) {
      console.error('[AutoUpdater] Error checking for updates:', error);
      return { status: 'error', error };
    }
  }

  /**
   * Clean up resources when service is destroyed
   */
  public destroy(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
    }
  }
}
