/**
 * IPC sender validation.
 *
 * Every `ipcMain.handle` / `ipcMain.on` channel must only be callable from a
 * frame we actually render: the packaged `file://` app or the Vite dev server
 * on localhost. Patching the `ipcMain` API once means new handlers are covered
 * automatically and cannot silently regress.
 *
 * Import this module before any module that registers handlers.
 */
import { app, ipcMain, IpcMainEvent, IpcMainInvokeEvent } from 'electron';

const GUARD_FLAG = Symbol.for('dsai.ipcSenderGuardInstalled');

function isTrustedSender(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  try {
    const url = event.senderFrame?.url || '';
    if (!url) return false;
    const parsed = new URL(url);
    if (parsed.protocol === 'file:') return true;
    const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (isLoopback && (!app.isPackaged || process.env.NODE_ENV === 'development')) return true;
    return false;
  } catch {
    return false;
  }
}

export function installIpcSenderGuard(): void {
  if ((ipcMain as any)[GUARD_FLAG]) return;
  (ipcMain as any)[GUARD_FLAG] = true;
  const originalHandle = ipcMain.handle.bind(ipcMain);
  const originalOn = ipcMain.on.bind(ipcMain);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (ipcMain as any).handle = (channel: string, listener: (event: IpcMainInvokeEvent, ...args: any[]) => any) =>
    originalHandle(channel, (event, ...args) => {
      if (!isTrustedSender(event)) {
        console.warn(`[ipc] blocked untrusted invoke on '${channel}' from ${event.senderFrame?.url || 'unknown'}`);
        throw new Error('IPC request rejected: untrusted sender');
      }
      return listener(event, ...args);
    });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (ipcMain as any).on = (channel: string, listener: (event: IpcMainEvent, ...args: any[]) => void) =>
    originalOn(channel, (event, ...args) => {
      if (!isTrustedSender(event)) {
        console.warn(`[ipc] blocked untrusted event on '${channel}' from ${event.senderFrame?.url || 'unknown'}`);
        return;
      }
      listener(event, ...args);
    });
}

// Install on import so handlers registered by later module imports are covered.
installIpcSenderGuard();
