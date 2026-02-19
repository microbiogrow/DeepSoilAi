import '@testing-library/jest-dom';

// Mock Electron API for tests
Object.defineProperty(window, 'electronAPI', {
  value: {
    getAppVersion: jest.fn().mockResolvedValue('1.0.0'),
    getAppName: jest.fn().mockResolvedValue('DeepSoilAI Desktop'),
    getAppPath: jest.fn().mockResolvedValue('/test/path'),
    getAvailableCameras: jest.fn().mockResolvedValue([]),
    connectCamera: jest.fn().mockResolvedValue(undefined),
    disconnectCamera: jest.fn().mockResolvedValue(undefined),
    // Legacy names used elsewhere
    startPreview: jest.fn().mockResolvedValue(undefined),
    stopPreview: jest.fn().mockResolvedValue(undefined),
    // Camera stream manager relies on these
    startCameraPreview: jest.fn().mockResolvedValue(undefined),
    stopCameraPreview: jest.fn().mockResolvedValue(undefined),
    setFrameCallback: jest.fn().mockResolvedValue(undefined),
    getCameraStatus: jest.fn().mockResolvedValue({ isConnected: true, isPreviewActive: true }),
    captureImage: jest.fn().mockResolvedValue({}),
    captureVideo: jest.fn().mockResolvedValue({}),
    createSample: jest.fn().mockResolvedValue({}),
    getSamples: jest.fn().mockResolvedValue([]),
    getSample: jest.fn().mockResolvedValue({}),
    updateSample: jest.fn().mockResolvedValue({}),
    deleteSample: jest.fn().mockResolvedValue(undefined),
    createSlide: jest.fn().mockResolvedValue({}),
    getSlides: jest.fn().mockResolvedValue([]),
    getSlide: jest.fn().mockResolvedValue({}),
    updateSlide: jest.fn().mockResolvedValue({}),
    deleteSlide: jest.fn().mockResolvedValue(undefined),
    createFrame: jest.fn().mockResolvedValue({}),
    getFrames: jest.fn().mockResolvedValue([]),
    getFrame: jest.fn().mockResolvedValue({}),
    updateFrame: jest.fn().mockResolvedValue({}),
    deleteFrame: jest.fn().mockResolvedValue(undefined),
    saveImage: jest.fn().mockResolvedValue({}),
    saveVideo: jest.fn().mockResolvedValue({}),
    getMedia: jest.fn().mockResolvedValue([]),
    deleteMedia: jest.fn().mockResolvedValue(undefined),
    openFile: jest.fn().mockResolvedValue({}),
    saveFile: jest.fn().mockResolvedValue(undefined),
    exportData: jest.fn().mockResolvedValue(undefined),
    getSettings: jest.fn().mockResolvedValue({}),
    updateSettings: jest.fn().mockResolvedValue(undefined),
    // API helpers for cloud key
    getApiKeyPresent: jest.fn().mockResolvedValue({ keyPresent: false }),
    storeApiKey: jest.fn().mockResolvedValue({ ok: true }),
    setApiKey: jest.fn().mockResolvedValue({ ok: true }),
    removeApiKey: jest.fn().mockResolvedValue({ ok: true }),
    onCameraUpdate: jest.fn(),
    onCameraFrame: jest.fn((handler: any) => {
      // store the handler for tests to trigger
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__mockCameraFrameHandler = handler;
    }),
    onSampleUpdate: jest.fn(),
    onMediaUpdate: jest.fn(),
    removeAllListeners: jest.fn(),
  },
  writable: true,
});

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Mock IntersectionObserver
global.IntersectionObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock requestAnimationFrame
global.requestAnimationFrame = jest.fn(callback => setTimeout(callback, 0));
global.cancelAnimationFrame = jest.fn(id => clearTimeout(id)); 

// Mock HTMLMediaElement methods not implemented by jsdom
Object.defineProperty((global as any).HTMLMediaElement.prototype, 'pause', {
  configurable: true,
  value: jest.fn(),
});

Object.defineProperty((global as any).HTMLMediaElement.prototype, 'play', {
  configurable: true,
  value: jest.fn().mockResolvedValue(undefined),
});