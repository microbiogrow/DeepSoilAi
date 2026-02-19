import { cameraStreamManager } from '../cameraStreamManager';

// Helper to access the mock handler installed by setupTests
const getMockFrameHandler = () => (window as any).__mockCameraFrameHandler as ((e: any, d: any) => void) | undefined;

describe('cameraStreamManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset internal state by detaching aggregator and clearing handlers
    cameraStreamManager.detachAggregator();
    cameraStreamManager.clearFrameHandlers();
  });

  test('startPreview enforces single-flight', async () => {
    const api = (window as any).electronAPI;
    // Call twice concurrently
    await Promise.all([cameraStreamManager.startPreview(), cameraStreamManager.startPreview()]);
    expect(api.startCameraPreview).toHaveBeenCalledTimes(1);
  });

  test('stopPreview enforces single-flight', async () => {
    const api = (window as any).electronAPI;
    await Promise.all([cameraStreamManager.stopPreview(), cameraStreamManager.stopPreview()]);
    expect(api.stopCameraPreview).toHaveBeenCalledTimes(1);
  });

  test('ensureFrameCallback only sets when channel changes', async () => {
    const api = (window as any).electronAPI;
    await cameraStreamManager.ensureFrameCallback('camera-preview');
    await cameraStreamManager.ensureFrameCallback('camera-preview');
    expect(api.setFrameCallback).toHaveBeenCalledTimes(1);
    await cameraStreamManager.ensureFrameCallback('another-channel');
    expect(api.setFrameCallback).toHaveBeenCalledTimes(2);
  });

  test('ensureFrameListener registers aggregator only once', async () => {
    const api = (window as any).electronAPI;
    await cameraStreamManager.ensureFrameListener();
    await cameraStreamManager.ensureFrameListener();
    // First call removes existing listeners and registers new one
    expect(api.removeAllListeners).toHaveBeenCalledWith('camera:frame-data');
    expect(api.onCameraFrame).toHaveBeenCalledTimes(1);
  });

  test('register/unregister frame handler receives dispatched frames', async () => {
    const handler = jest.fn();
    await cameraStreamManager.ensureFrameListener();
    cameraStreamManager.registerFrameHandler(handler);

    const dispatch = getMockFrameHandler();
    expect(typeof dispatch).toBe('function');
    dispatch && dispatch({ type: 'frame' }, { width: 10, height: 10, data: new Uint8Array(300) });
    expect(handler).toHaveBeenCalledTimes(1);

    cameraStreamManager.unregisterFrameHandler(handler);
    dispatch && dispatch({ type: 'frame' }, { width: 20, height: 20, data: new Uint8Array(1200) });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
