/**
 * Sync metrics + equipment IPC handlers.
 * Extracted from the main-process monolith (`main/index.ts`).
 */
import { BrowserWindow, ipcMain } from 'electron';

export interface MetricsIpcContext {
  databaseService: any;
}

export function registerMetricsIpcHandlers(ctx: MetricsIpcContext): void {
  const { databaseService } = ctx;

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

}
