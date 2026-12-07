type FrameHandler = (event: any, frameData: any) => void;

function base64ToUint8Array(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch (_) {
    return null;
  }
}

function toUint8Array(data: any): Uint8Array | null {
  if (!data) {
    return null;
  }

  if (data instanceof Uint8Array) {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }

  if (Array.isArray(data)) {
    return Uint8Array.from(data);
  }

  if (typeof data === 'string') {
    // Main process forwards frames as base64 strings over IPC.
    return base64ToUint8Array(data);
  }

  if (typeof data === 'object' && Array.isArray((data as any).data)) {
    return Uint8Array.from((data as any).data);
  }

  return null;
}

function isJpegFrame(frameData: any): boolean {
  if (!frameData) return false;
  const encoding = String(frameData.encoding || '').toLowerCase();
  if (encoding === 'jpeg' || encoding === 'jpg' || encoding === 'image/jpeg') return true;
  return typeof frameData.data === 'string' && frameData.data.startsWith('/9j/');
}

class CameraStreamManager {
  private handlers: Set<FrameHandler> = new Set();
  private aggregatorRegistered = false;
  private setupInProgress = false;
  private stopInProgress = false;
  private previewActive = false;
  private currentCallbackChannel?: string;
  private underlyingListener?: FrameHandler;

  async startPreview(): Promise<void> {
    if (this.setupInProgress || this.previewActive) {
      return;
    }
    this.setupInProgress = true;
    try {
      await window.electronAPI.startCameraPreview();
      this.previewActive = true;
    } finally {
      this.setupInProgress = false;
    }
  }

  async stopPreview(): Promise<void> {
    if (this.stopInProgress) {
      return;
    }
    this.stopInProgress = true;
    try {
      await window.electronAPI.stopCameraPreview();
      this.previewActive = false;
      this.currentCallbackChannel = undefined;
    } finally {
      this.stopInProgress = false;
    }
  }

  async getStatus(): Promise<any> {
    return window.electronAPI.getCameraStatus();
  }

  async ensureFrameCallback(channelName: string): Promise<void> {
    if (this.currentCallbackChannel === channelName) {
      return;
    }
    await window.electronAPI.setFrameCallback(channelName);
    this.currentCallbackChannel = channelName;
  }

  async ensureFrameListener(): Promise<void> {
    if (this.aggregatorRegistered) {
      return;
    }

    try {
      window.electronAPI.removeAllListeners('camera:frame-data');
    } catch (_) {
      // ignore
    }

    this.underlyingListener = (event: any, frameData: any) => {
      for (const handler of this.handlers) {
        try {
          handler(event, frameData);
        } catch (_) {
          // ignore handler errors
        }
      }
    };

    window.electronAPI.onCameraFrame(this.underlyingListener);
    this.aggregatorRegistered = true;
  }

  registerFrameHandler(handler: FrameHandler): void {
    this.handlers.add(handler);
  }

  unregisterFrameHandler(handler: FrameHandler): void {
    this.handlers.delete(handler);
  }

  clearFrameHandlers(): void {
    this.handlers.clear();
  }

  detachAggregator(): void {
    try {
      window.electronAPI.removeAllListeners('camera:frame-data');
    } catch (_) {
      // ignore
    }
    this.aggregatorRegistered = false;
    this.underlyingListener = undefined;
    this.currentCallbackChannel = undefined;
    this.handlers.clear();
  }

  fullReset(): void {
    this.detachAggregator();
    this.previewActive = false;
    this.setupInProgress = false;
    this.stopInProgress = false;
  }

  // ---- DOM lifecycle helpers ----
  ensureContainer(containerId: string = 'camera-preview-container'): HTMLElement {
    let container = document.getElementById(containerId);
    if (!container) {
      const mainContent =
        (document.querySelector('.main-content') as HTMLElement) ||
        (document.querySelector('.content') as HTMLElement) ||
        (document.querySelector('main') as HTMLElement) ||
        document.body;
      container = document.createElement('div');
      container.id = containerId;
      container.className = 'w-full bg-gray-100 rounded flex items-center justify-center mb-3 overflow-hidden';
      (container as HTMLElement).style.height = '70vh';
      (container as HTMLElement).style.minHeight = '550px';
      mainContent.appendChild(container);
    }
    return container as HTMLElement;
  }

  createFreshVideoElement(container?: HTMLElement): HTMLVideoElement {
    const host = container || this.ensureContainer();
    // Empty container completely
    while (host.firstChild) {
      host.removeChild(host.firstChild);
    }
    const video = document.createElement('video');
    video.id = 'camera-preview';
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'contain';
    video.style.backgroundColor = '#000';
    video.muted = true;
    video.playsInline = true;
    video.autoplay = false;
    host.appendChild(video);
    return video;
  }

  cleanupVideoElement(): void {
    const videoElement = document.getElementById('camera-preview') as HTMLVideoElement | null;
    if (!videoElement) return;
    try {
      if (typeof videoElement.pause === 'function') {
        try {
          videoElement.pause();
        } catch (_) {}
      }
      if (videoElement.srcObject) {
        const stream = videoElement.srcObject as MediaStream;
        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach((track) => track.stop());
        }
        videoElement.srcObject = null as any;
      }
      if (videoElement.src) {
        try {
          videoElement.removeAttribute('src');
          videoElement.load();
        } catch (_) {}
      }
    } catch (_) {}
  }

  cleanupImageElement(): void {
    try {
      const imgElement = document.getElementById('camera-preview-img') as HTMLImageElement | null;
      if (imgElement && imgElement.src) {
        try {
          imgElement.removeAttribute('src');
        } catch (_) {}
      }
    } catch (_) {}
  }

  cleanupCanvas(): void {
    try {
      const canvas = document.getElementById('toupcam-canvas') as HTMLCanvasElement | null;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          try {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          } catch (_) {}
        }
        // The canvas is owned by React. Removing it here makes React's
        // virtual DOM point at a detached node, so the next live frame is
        // drawn off-screen and the preview stays black. Only clear it.
      }
    } catch (_) {}
  }

  cleanupAllPreviewElements(): void {
    this.cleanupVideoElement();
    this.cleanupImageElement();
    this.cleanupCanvas();
  }

  // ---- Canvas rendering helpers ----
  /**
   * Creates a reusable frame handler that renders RGB24 frameData into the given canvas.
   * Options allow preview scaling and throttling. Provide getPaused() to support pause state.
   */
  createCanvasFrameHandler(
    canvas: HTMLCanvasElement,
    options?: {
      previewWidth?: number;
      previewHeight?: number;
      getPreviewSize?: () => { width: number; height: number };
      minFrameIntervalMs?: number; // throttle interval (fallback)
      getMinIntervalMs?: () => number; // dynamic throttle provider
      logIntervalMs?: number; // lightweight log frequency
      getPaused?: () => boolean;
    }
  ): FrameHandler {
    let previewWidth = options?.previewWidth ?? canvas.width;
    let previewHeight = options?.previewHeight ?? canvas.height;
    const getPreviewSize = options?.getPreviewSize;
    const getMinInterval = options?.getMinIntervalMs ?? (() => {
      if (typeof options?.minFrameIntervalMs === 'number') {
        return Math.max(16, Math.floor(options.minFrameIntervalMs));
      }
      // Read preferred FPS from localStorage; default 12 FPS for usable live focus
      try {
        const raw = window.localStorage.getItem('dsai.camera.previewFPS');
        const parsed = raw ? parseInt(raw, 10) : 12;
        const fps = Math.max(10, Math.min(30, Number.isFinite(parsed) ? parsed : 12));
        return Math.floor(1000 / fps);
      } catch (_) {
        return 84; // ~12 FPS fallback
      }
    });
    const logIntervalMs = options?.logIntervalMs ?? 2000;
    const getPaused = options?.getPaused ?? (() => false);

    const ctx = canvas.getContext('2d');
    let previewImageData: ImageData | null = null;
    let cachedSourceWidth = 0;
    let cachedSourceHeight = 0;
    let cachedPreviewWidth = 0;
    let cachedPreviewHeight = 0;
    let xMap: Int32Array | null = null;
    let yMap: Int32Array | null = null;

    let lastFrameTime = 0;
    let lastLogTime = 0;
    let didLogFirstValidFrame = false;

    // JPEG preview path (encoded in the camera utility process)
    let jpegInFlight = false;
    let pendingJpegFrame: any = null;
    let lastJpegErrorAt = 0;

    const computeTargetSize = (srcW: number, srcH: number) => {
      const safeW = srcW > 0 ? srcW : 1280;
      const safeH = srcH > 0 ? srcH : 960;
      let boxW = Number(options?.previewWidth) || canvas.clientWidth || safeW;
      let boxH = Number(options?.previewHeight) || canvas.clientHeight || safeH;
      if (getPreviewSize) {
        try {
          const next = getPreviewSize();
          if (next && next.width > 0) boxW = next.width;
          if (next && next.height > 0) boxH = next.height;
        } catch (_) {
          // ignore sizing errors
        }
      }
      let width = Math.min(safeW, Math.max(320, Math.floor(boxW)));
      let height = Math.round(width * (safeH / safeW));
      if (boxH > 0 && height > boxH) {
        height = Math.floor(boxH);
        width = Math.round(height * (safeW / safeH));
      }
      return { width: Math.max(1, width), height: Math.max(1, height) };
    };

    const drawJpegFrame = async (frameData: any) => {
      jpegInFlight = true;
      try {
        if (getPaused()) return;
        const base64 = typeof frameData.data === 'string' ? frameData.data : '';
        if (!base64) return;
        const bytes = base64ToUint8Array(base64);
        if (!bytes || bytes.length === 0) return;

        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'image/jpeg' });
        const bitmap = await createImageBitmap(blob);
        try {
          const srcW = Number(frameData.width) || bitmap.width;
          const srcH = Number(frameData.height) || bitmap.height;
          const target = computeTargetSize(srcW, srcH);
          if (canvas.width !== target.width || canvas.height !== target.height) {
            canvas.width = target.width;
            canvas.height = target.height;
          }
          if (ctx) {
            ctx.drawImage(bitmap, 0, 0, target.width, target.height);
          }
          if (!didLogFirstValidFrame) {
            console.log(
              `✅ First JPEG frame rendered: ${srcW}x${srcH} -> ${target.width}x${target.height}, ` +
                `${Math.round(bytes.length / 1024)}KB`
            );
            didLogFirstValidFrame = true;
          }
        } finally {
          bitmap.close?.();
        }
      } catch (err) {
        const now = Date.now();
        if (now - lastJpegErrorAt > logIntervalMs) {
          lastJpegErrorAt = now;
          try { console.error('❌ Error decoding JPEG frame:', err); } catch (_) {}
        }
      } finally {
        jpegInFlight = false;
        const next = pendingJpegFrame;
        pendingJpegFrame = null;
        if (next) void drawJpegFrame(next);
      }
    };

    return (_event: any, frameData: any) => {
      if (isJpegFrame(frameData)) {
        if (getPaused()) return;
        const now = Date.now();
        if (now - lastFrameTime < getMinInterval()) return;
        lastFrameTime = now;
        if (jpegInFlight) {
          // Latest-frame-wins: keep only the newest frame queued.
          pendingJpegFrame = frameData;
          return;
        }
        void drawJpegFrame(frameData);
        return;
      }

      // Respect pause state
      if (getPaused()) {
        if (lastFrameTime === 0) {
          // lightweight initial pause log
          try { console.log('⏸️ Frame processing paused'); } catch (_) {}
        }
        return;
      }

      const minFrameInterval = getMinInterval();
      const now = Date.now();
      if (now - lastFrameTime < minFrameInterval) {
        return;
      }

      if (getPreviewSize) {
        try {
          const next = getPreviewSize();
          const nextWidth = Math.max(1, Math.floor(next.width || previewWidth));
          const nextHeight = Math.max(1, Math.floor(next.height || previewHeight));
          if (nextWidth !== previewWidth || nextHeight !== previewHeight) {
            previewWidth = nextWidth;
            previewHeight = nextHeight;
            previewImageData = null;
            xMap = null;
            yMap = null;
          }
        } catch (_) {
          // ignore sizing errors
        }
      }

      if (!frameData || !frameData.data) {
        if (now - lastLogTime > logIntervalMs) {
          try { console.warn('❌ Missing frame data for canvas render'); } catch (_) {}
          lastLogTime = now;
        }
        return;
      }

      try {
        const width = Number(frameData.width || 0);
        const height = Number(frameData.height || 0);
        const rgb = toUint8Array(frameData.data);
        if (!rgb || rgb.length === 0) {
          if (now - lastLogTime > logIntervalMs) {
            try { console.warn('❌ Frame payload had no usable byte buffer'); } catch (_) {}
            lastLogTime = now;
          }
          return;
        }

        const expectedRgbLength = Math.max(0, Number(width || 0) * Number(height || 0) * 3);
        if (!expectedRgbLength || rgb.length < expectedRgbLength) {
          if (now - lastLogTime > logIntervalMs) {
            try {
              console.warn(`❌ Invalid RGB frame size. expected>=${expectedRgbLength}, actual=${rgb.length}, width=${width}, height=${height}`);
            } catch (_) {}
            lastLogTime = now;
          }
          return;
        }

        if (!didLogFirstValidFrame) {
          try {
            console.log(`✅ First valid frame payload received: ${width}x${height}, rgbBytes=${rgb.length}`);
          } catch (_) {}
          didLogFirstValidFrame = true;
        }

        if (!previewImageData || previewWidth !== cachedPreviewWidth || previewHeight !== cachedPreviewHeight) {
          if (canvas.width !== previewWidth || canvas.height !== previewHeight) {
            canvas.width = previewWidth;
            canvas.height = previewHeight;
          }
          previewImageData = new ImageData(previewWidth, previewHeight);
          cachedPreviewWidth = previewWidth;
          cachedPreviewHeight = previewHeight;
        }

        if (
          !xMap ||
          !yMap ||
          width !== cachedSourceWidth ||
          height !== cachedSourceHeight
        ) {
          xMap = new Int32Array(previewWidth);
          yMap = new Int32Array(previewHeight);
          for (let x = 0; x < previewWidth; x++) {
            const srcX = Math.min(width - 1, Math.floor((x / previewWidth) * width));
            xMap[x] = srcX * 3;
          }
          for (let y = 0; y < previewHeight; y++) {
            const srcY = Math.min(height - 1, Math.floor((y / previewHeight) * height));
            yMap[y] = srcY * width * 3;
          }
          cachedSourceWidth = width;
          cachedSourceHeight = height;
        }

        const rgba = previewImageData.data;
        let out = 0;
        for (let y = 0; y < previewHeight; y++) {
          const rowBase = yMap[y];
          for (let x = 0; x < previewWidth; x++) {
            const src = rowBase + xMap[x];
            rgba[out++] = rgb[src];
            rgba[out++] = rgb[src + 1];
            rgba[out++] = rgb[src + 2];
            rgba[out++] = 255;
          }
        }

        if (ctx) {
          ctx.putImageData(previewImageData, 0, 0);
        }
        lastFrameTime = now;
      } catch (err) {
        try { console.error('❌ Error rendering frame to canvas:', err); } catch (_) {}
      }
    };
  }

  /**
   * Draws an initial connecting message to confirm canvas is active and sized.
   * Safe no-op if context is unavailable.
   */
  prepareCanvasConnectingMessage(
    canvas: HTMLCanvasElement,
    previewWidth: number,
    previewHeight: number,
    opts?: { message?: string; subMessage?: string }
  ): void {
    canvas.width = previewWidth;
    canvas.height = previewHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      const message = opts?.message ?? 'Connecting to camera...';
      const sub = opts?.subMessage ?? 'Please wait while frames are loaded';
      ctx.fillStyle = '#222';
      ctx.fillRect(0, 0, previewWidth, previewHeight);
      ctx.font = '24px Arial';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(message, previewWidth / 2, previewHeight / 2 - 50);
      ctx.font = '18px Arial';
      ctx.fillText(sub, previewWidth / 2, previewHeight / 2);
      ctx.fillText(new Date().toISOString(), previewWidth / 2, previewHeight / 2 + 50);
    } catch (_) {
      // ignore drawing errors
    }
  }
}

export const cameraStreamManager = new CameraStreamManager();

// Pure helper for unit testing and reuse: convert packed RGB24 to RGBA
export function rgb24ToRgba(rgb: Uint8Array, outRgba: Uint8ClampedArray): void {
  const pixels = Math.floor(rgb.length / 3);
  let j = 0;
  let k = 0;
  for (let i = 0; i < pixels; i++, j += 3, k += 4) {
    outRgba[k] = rgb[j];
    outRgba[k + 1] = rgb[j + 1];
    outRgba[k + 2] = rgb[j + 2];
    outRgba[k + 3] = 255;
  }
}
