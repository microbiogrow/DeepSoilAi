/**
 * ToupCam Native Addon JavaScript Interface
 * Provides a clean JavaScript API for the ToupCam SDK
 */

const toupcam = require('./build/Release/toupcam_addon');

class ToupCamCamera {
    constructor() {
        this.isOpen = false;
        this.isStreaming = false;
        this.cameraInfo = null;
    }

    /**
     * Enumerate connected ToupCam cameras without opening them.
     * @returns {Promise<Array<{id: string, displayname: string}>>}
     */
    async enumerate() {
        try {
            return toupcam.enumerate();
        } catch (error) {
            console.error('❌ Failed to enumerate ToupCam cameras:', error.message);
            return [];
        }
    }

    /**
     * Open the camera and get basic information
     * @param {string} [camId] Optional enumerated camera ID
     * @returns {Promise<Object>} Camera information (width, height, etc.)
     */
  async open(camId) {
        try {
            if (this.isOpen && this.cameraInfo) {
                return this.cameraInfo;
            }
            console.log('🔍 Opening ToupCam camera...');
            const openResult = toupcam.openCamera(camId);
            if (!openResult || openResult.success === false) {
                this.isOpen = false;
                this.cameraInfo = null;
                const errorMessage = openResult?.error || 'Failed to open camera';
                console.error('❌ Failed to open camera:', errorMessage);
                throw new Error(errorMessage);
            }

            this.cameraInfo = openResult;
            this.isOpen = true;
            console.log('✅ Camera opened:', this.cameraInfo);
            return this.cameraInfo;
        } catch (error) {
            this.isOpen = false;
            this.cameraInfo = null;
            console.error('❌ Failed to open camera:', error.message);
            throw error;
        }
    }

    /**
     * Start live video streaming
     * @param {Function} callback - Called with each frame: callback({data: Buffer, width: number, height: number, timestamp: number})
     * @returns {Promise<boolean>} Success status
     */
    async startStream(callback) {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }

        if (typeof callback !== 'function') {
            throw new Error('Callback function is required');
        }

        if (this.isStreaming) {
            return true;
        }

        try {
            console.log('📹 Starting live stream...');
            
            // Wrap the callback to handle errors gracefully
            const wrappedCallback = (frameData) => {
                try {
                    callback(frameData);
                } catch (error) {
                    console.error('❌ Error in stream callback:', error);
                }
            };

            const result = toupcam.startStream(wrappedCallback);
            this.isStreaming = true;
            console.log('✅ Live stream started');
            return result;
        } catch (error) {
            console.error('❌ Failed to start stream:', error.message);
            throw error;
        }
    }

    /**
     * Stop the video stream and close camera
     * @returns {Promise<boolean>} Success status
     */
    async stop() {
        try {
            console.log('🛑 Stopping camera...');
            if (!this.isOpen && !this.isStreaming) {
                return true;
            }
            const result = toupcam.stopStream();
            this.isOpen = false;
            this.isStreaming = false;
            this.cameraInfo = null;
            console.log('✅ Camera stopped');
            return result;
        } catch (error) {
            this.isOpen = false;
            this.isStreaming = false;
            this.cameraInfo = null;
            console.error('❌ Failed to stop camera:', error.message);
            throw error;
        }
    }

    /**
     * Get current exposure time in microseconds
     * @returns {Promise<number>} Exposure time
     */
    async getExposure() {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }
        return toupcam.getExposure();
    }

    /**
     * Set exposure time in microseconds
     * @param {number} exposureTime - Exposure time in microseconds
     * @returns {Promise<boolean>} Success status
     */
    async setExposure(exposureTime) {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }
        return toupcam.setExposure(exposureTime);
    }

    /**
     * Get camera information
     * @returns {Object|null} Camera info or null if not opened
     */
    getInfo() {
        return this.cameraInfo;
    }

    /**
     * Check if camera is currently open
     * @returns {boolean} Open status
     */
    isOpened() {
        return this.isOpen;
    }

    /**
     * Check if camera is currently streaming
     * @returns {boolean} Streaming status
     */
    isStreamingActive() {
        return this.isStreaming;
    }

    /**
     * Capture high-resolution still image using Toupcam_Snap
     * @returns {Promise<boolean>} Success status
     */
    async captureStillImage() {
        console.log('🔍 Debug - Camera state before capture:', {
            isOpen: this.isOpen,
            streamActive: this.streamActive || false
        });
        
        if (!this.isOpen) {
            console.error('❌ Camera connection lost - attempting to reconnect...');
            throw new Error('Camera must be opened first');
        }
        
        try {
            console.log('📸 ToupCam: Capturing high-resolution still image...');
            const result = toupcam.captureStillImage();
            console.log('✅ ToupCam: Still image capture initiated');
            return result;
        } catch (error) {
            console.error('❌ ToupCam: Failed to capture still image:', error.message);
            // If capture failed, the camera might have disconnected
            if (error.message.includes('Camera not opened')) {
                console.warn('🔄 Camera appears to have disconnected, marking as closed');
                this.isOpen = false;
            }
            throw error;
        }
    }

    /**
     * Get still resolution information
     * @returns {Promise<Object>} Resolution info {width, height}
     */
    async getStillResolution() {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }
        
        try {
            return toupcam.getStillResolution();
        } catch (error) {
            console.error('❌ ToupCam: Failed to get still resolution:', error.message);
            throw error;
        }
    }

    /**
     * Get number of available still resolutions
     * @returns {Promise<number>} Number of available resolutions
     */
    async getStillResolutionCount() {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }
        
        try {
            return toupcam.getStillResolutionCount();
        } catch (error) {
            console.error('❌ ToupCam: Failed to get still resolution count:', error.message);
            throw error;
        }
    }

    /**
     * Save current live frame to file
     * @param {string} filePath - Path to save the frame
     * @returns {Promise<boolean>} Success status
     */
    async saveCurrentFrame(filePath) {
        if (!this.isOpen) {
            throw new Error('Camera must be opened first');
        }
        
        try {
            console.log('💾 ToupCam: Saving current frame to:', filePath);
            const result = toupcam.saveCurrentFrame(filePath);
            console.log('✅ ToupCam: Frame saved successfully');
            return result;
        } catch (error) {
            console.error('❌ ToupCam: Failed to save current frame:', error.message);
            throw error;
        }
    }
}

// Export both the class and a convenience function
module.exports = {
    ToupCamCamera,
    createCamera: () => new ToupCamCamera(),
    
    // Direct access to native functions if needed
    native: toupcam
};

// For easier CommonJS usage
module.exports.Camera = ToupCamCamera;
