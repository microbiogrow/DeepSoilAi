/**
 * uvc-camera-addon — JS wrapper for libuvc native addon.
 *
 * Provides a clean UvcCamera class with async-friendly API.
 * Gracefully degrades if the native addon fails to load (libuvc not installed).
 */

let addon: any = null;
let addonLoaded = false;

try {
    // Try loading the compiled native addon
    addon = require('bindings')('uvc_camera_addon');
    if (addon && addon.UvcCamera) {
        addonLoaded = true;
        console.log('✅ uvc-camera-addon: native module loaded successfully');
    }
} catch (e: any) {
    console.warn('⚠️ uvc-camera-addon: native module not available (libuvc may not be installed):', e.message);
    addon = { UvcCamera: null };
}

function ensureAddon() {
    if (!addonLoaded || !addon || !addon.UvcCamera) {
        throw new Error(
            'UVC camera native addon not available. ' +
            'Install libuvc on your system and rebuild: npm run rebuild-uvc'
        );
    }
    return addon.UvcCamera;
}

export interface UvcDeviceInfo {
    id: string;
    name: string;
    manufacturer: string;
    serialNumber?: string;
    vid: string;
    pid: string;
}

export interface UvcFrameData {
    data: Buffer;
    width: number;
    height: number;
    timestamp: number;
}

export interface UvcSupportedFormat {
    format: number;
    resolutions: Array<{ width: number; height: number; defaultFps: number }>;
}

/**
 * Check whether libuvc and the native addon are available.
 */
export function isUvcAvailable(): boolean {
    return addonLoaded;
}

/**
 * Enumerate connected UVC cameras.
 */
export async function detectUvcCameras(): Promise<UvcDeviceInfo[]> {
    const NativeCamera = ensureAddon();
    const devices = await NativeCamera.detect();
    return (devices || []).map((d: any) => ({
        id: d.id,
        name: d.name,
        manufacturer: d.manufacturer,
        serialNumber: d.serialNumber || undefined,
        vid: d.vid,
        pid: d.pid,
    }));
}

export class UvcCamera {
    private _native: any = null;

    constructor() {
        const NativeCamera = ensureAddon();
        this._native = new NativeCamera();
    }

    /**
     * Open a UVC camera by device ID (format: "vid:pid:serial").
     */
    async open(deviceId: string): Promise<{ success: boolean; deviceId: string }> {
        if (!deviceId) {
            throw new Error('deviceId is required');
        }
        return this._native.open(deviceId);
    }

    /**
     * Close the camera and release resources.
     */
    async close(): Promise<{ success: boolean }> {
        if (!this._native) {
            return { success: true };
        }
        return this._native.close();
    }

    /**
     * Start streaming frames. `callback` is called with each UvcFrameData.
     */
    async startStream(callback: (frame: UvcFrameData) => void): Promise<{ success: boolean }> {
        if (typeof callback !== 'function') {
            throw new Error('frameCallback must be a function');
        }

        // Wrap callback to normalize data format
        const safeCallback = (raw: any) => {
            try {
                if (!raw) return;
                const frame: UvcFrameData = {
                    data: Buffer.isBuffer(raw.data) ? raw.data : Buffer.from(raw.data || []),
                    width: raw.width || 0,
                    height: raw.height || 0,
                    timestamp: raw.timestamp || Date.now(),
                };
                callback(frame);
            } catch (err) {
                console.error('uvc-addon: frame callback error:', err);
            }
        };

        return this._native.startStream(safeCallback);
    }

    /**
     * Stop streaming.
     */
    async stopStream(): Promise<{ success: boolean }> {
        if (!this._native) return { success: true };
        return this._native.stopStream();
    }

    /**
     * Capture a single still frame.
     */
    async captureStill(): Promise<UvcFrameData> {
        if (!this._native) {
            throw new Error('Camera not initialized');
        }
        const raw = await this._native.captureStill();
        return {
            data: Buffer.isBuffer(raw.data) ? raw.data : Buffer.from(raw.data || []),
            width: raw.width || 0,
            height: raw.height || 0,
            timestamp: raw.timestamp || Date.now(),
        };
    }

    /**
     * Get current exposure value.
     */
    async getExposure(): Promise<number> {
        if (!this._native) return -1;
        return this._native.getExposure();
    }

    /**
     * Set exposure (absolute value).
     */
    async setExposure(value: number): Promise<{ success: boolean }> {
        return this._native.setExposure(value);
    }

    /**
     * Get current gain value.
     */
    async getGain(): Promise<number> {
        if (!this._native) return -1;
        return this._native.getGain();
    }

    /**
     * Set gain.
     */
    async setGain(value: number): Promise<{ success: boolean }> {
        return this._native.setGain(value);
    }

    /**
     * Get current white balance temperature.
     */
    async getWhiteBalance(): Promise<number> {
        if (!this._native) return -1;
        return this._native.getWhiteBalance();
    }

    /**
     * Set white balance temperature.
     */
    async setWhiteBalance(temperature: number): Promise<{ success: boolean }> {
        return this._native.setWhiteBalance(temperature);
    }

    /**
     * Get supported video formats and resolutions.
     */
    async getSupportedFormats(): Promise<UvcSupportedFormat[]> {
        if (!this._native) return [];
        return this._native.getSupportedFormats();
    }
}
