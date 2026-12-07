/**
 * App-level IPC handlers: version/name/path info and external URL opening.
 * Extracted from the main-process monolith (`main/index.ts`).
 */
import { app, ipcMain, shell } from 'electron';

export function registerAppIpcHandlers(): void {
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

  // Open external URLs (used by OAuth flows)
  // ── App Utilities ────────────────────────────────────────────
  ipcMain.handle('app:open-external', async (_event, url: string) => {
    try {
      const parsed = new URL(String(url || ''));
      // Only ever hand web/mail links to the OS. `file:`, custom app schemes
      // and `smb:` etc. can launch local handlers.
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'mailto:') {
        console.warn('[app:open-external] blocked scheme:', parsed.protocol);
        return { ok: false, error: `Blocked URL scheme: ${parsed.protocol}` };
      }
      await shell.openExternal(parsed.toString());
      return { ok: true };
    } catch (error) {
      console.error('Error opening external URL:', error);
      throw error;
    }
  });

}
