const bindings = require('bindings');

let addon;
try {
    addon = bindings('generic_camera_addon');
} catch (e) {
    console.error('Failed to load generic-camera-addon', e);
    addon = { AVFCamera: null };
}

const ensureAddon = () => {
    if (!addon || !addon.AVFCamera) {
        throw new Error('Generic camera native addon not loaded. Run npm run rebuild-generic.');
    }
    return addon.AVFCamera;
};

class GenericCamera {
    constructor() {
        const NativeCamera = ensureAddon();
        this._native = new NativeCamera();
    }

    static async detect() {
        const NativeCamera = ensureAddon();
        if (typeof NativeCamera.detect === 'function') {
            return NativeCamera.detect();
        }

        const tempInstance = new NativeCamera();
        if (typeof tempInstance.Detect === 'function') {
            return tempInstance.Detect();
        }
        if (typeof tempInstance.detect === 'function') {
            return tempInstance.detect();
        }

        console.warn('Generic camera detect API unavailable on native addon.');
        return [];
    }

    async open(deviceId) {
        if (!deviceId) {
            throw new Error('deviceId is required');
        }
        return this._native.open(deviceId);
    }

    async close() {
        if (!this._native) {
            return { success: true };
        }
        return this._native.close();
    }

    async startStream(frameCallback) {
        if (typeof frameCallback !== 'function') {
            throw new Error('frameCallback must be a function');
        }
        const safeCallback = (frame) => {
            try {
                frameCallback(frame);
            } catch (err) {
                console.error('Error in generic camera frame callback', err);
            }
        };
        return this._native.startStream(safeCallback);
    }

    async stopStream() {
        if (!this._native) {
            return true;
        }
        return this._native.stopStream();
    }

    async captureStillImage() {
        return this._native.captureStill();
    }

    async getExposure() {
        if (!this._native) return -1;
        return this._native.getExposure();
    }

    async setExposure(value) {
        return this._native.setExposure(value);
    }

    async getGain() {
        if (!this._native) return -1;
        return this._native.getGain();
    }

    async setGain(value) {
        return this._native.setGain(value);
    }

    async getWhiteBalance() {
        if (!this._native) return -1;
        return this._native.getWhiteBalance();
    }

    async setWhiteBalance(value) {
        return this._native.setWhiteBalance(value);
    }
}

module.exports = { GenericCamera };
