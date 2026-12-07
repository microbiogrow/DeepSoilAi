/**
 * Tests for the IPC sender guard.
 *
 * The guard monkey-patches `ipcMain.handle`/`ipcMain.on` so every handler is
 * wrapped with a sender-frame check. These tests exercise the wrapper
 * directly with forged events.
 */
const handlers: Record<string, (event: any, ...args: any[]) => any> = {};
const listeners: Record<string, (event: any, ...args: any[]) => void> = {};

const mockApp = { isPackaged: true };

jest.mock('electron', () => ({
  app: mockApp,
  ipcMain: {
    handle: (channel: string, fn: (event: any, ...args: any[]) => any) => {
      handlers[channel] = fn;
    },
    on: (channel: string, fn: (event: any, ...args: any[]) => void) => {
      listeners[channel] = fn;
    },
  },
}));

// Importing installs the guard (module side effect).
import '../../ipc-guard';
import { ipcMain } from 'electron';

const invoke = (channel: string, frameUrl: string | null, ...args: any[]) =>
  (handlers[channel] as any)(
    { senderFrame: frameUrl === null ? null : { url: frameUrl } },
    ...args
  );

describe('ipc sender guard', () => {
  let warnSpy: jest.SpyInstance;
  beforeAll(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (ipcMain as any).handle('guard:test', (event: any, value: string) => `ok:${value}`);
  });

  afterAll(() => {
    warnSpy.mockRestore();
  });

  it('allows calls from the packaged file:// renderer', () => {
    expect(invoke('guard:test', 'file:///Applications/DeepSoilAI/index.html', 'a')).toBe('ok:a');
  });

  it('allows loopback during development', () => {
    mockApp.isPackaged = false;
    try {
      expect(invoke('guard:test', 'http://localhost:5173/index.html', 'b')).toBe('ok:b');
    } finally {
      mockApp.isPackaged = true;
    }
  });

  it('rejects remote origins', () => {
    expect(() => invoke('guard:test', 'https://evil.example/x', 'c')).toThrow(/untrusted sender/);
  });

  it('rejects loopback in a packaged build', () => {
    expect(() => invoke('guard:test', 'http://localhost:5173/index.html', 'd')).toThrow(/untrusted sender/);
  });

  it('rejects events without a sender frame', () => {
    expect(() => invoke('guard:test', null, 'e')).toThrow(/untrusted sender/);
  });

  it('drops fire-and-forget events from untrusted senders', () => {
    const listener = jest.fn();
    (ipcMain as any).on('guard:evt', listener);
    listeners['guard:evt']({ senderFrame: { url: 'https://evil.example' } });
    expect(listener).not.toHaveBeenCalled();
    listeners['guard:evt']({ senderFrame: { url: 'file:///app/index.html' } });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
