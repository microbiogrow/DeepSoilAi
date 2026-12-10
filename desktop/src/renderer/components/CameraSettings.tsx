import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface CameraDevice {
  id: string;
  name: string;
  type: 'microscope' | 'usb' | 'webcam';
  manufacturer?: string;
  resolution?: string;
  connected: boolean;
}

interface CameraSettings {
  exposure: number;
  gain: number;
  focus: number;
  whiteBalance: number;
  brightness: number;
  contrast: number;
  saturation: number;
  gamma: number;
  hFlip: boolean;
  vFlip: boolean;
  autoExposure: boolean;
}

interface CameraSettingsProps {
  onCameraChange?: (camera: CameraDevice | null) => void;
}

const CameraSettingsComponent: React.FC<CameraSettingsProps> = ({ onCameraChange }) => {
  const { theme } = useTheme();
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<CameraDevice | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  // USB device inventory — shows what's physically plugged in regardless of SDK support
  const [usbInventory, setUsbInventory] = useState<Array<{
    product: string; manufacturer: string; vid: string; pid: string;
    isUVCCompliant: boolean; likelyDriver?: string;
  }> | null>(null);
  const [showUSBDevices, setShowUSBDevices] = useState(false);
  const [settings, setSettings] = useState<CameraSettings>({
    exposure: 100,
    gain: 1.0,
    focus: 0.5,
    whiteBalance: 6500, // Default daylight temperature in Kelvin
    brightness: 0,
    contrast: 0,
    saturation: 0,
    gamma: 1.0,
    hFlip: false,
    vFlip: false,
    autoExposure: true,
  });

  // Load available cameras on component mount
  useEffect(() => {
    loadCameras();
  }, []);

  const loadCameras = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const availableCameras = await window.electronAPI.getAvailableCameras();
      setCameras(availableCameras);

      // Fetch diagnostics to help troubleshoot when no cameras found
      try {
        const diag = await window.electronAPI.getCameraDiagnostics();
        setDiagnostics(diag);
      } catch (_) {
        setDiagnostics(null);
      }

      // Fetch USB device inventory — shows what's physically plugged in
      try {
        const inv = await window.electronAPI.getUSBDeviceInventory();
        setUsbInventory(inv?.devices ?? null);
      } catch (_) {
        setUsbInventory(null);
      }
      
      console.log('Available cameras:', availableCameras);
    } catch (err) {
      setError('Failed to load cameras');
      console.error('Error loading cameras:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const connectCamera = async (cameraId: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Connect to the camera
      await window.electronAPI.connectCamera(cameraId);
      setIsConnected(true);
      
      const camera = cameras.find(c => c.id === cameraId);
      setSelectedCamera(camera || null);

      // Persist as default camera for future sessions
      try {
        window.localStorage.setItem('dsai.camera.defaultId', cameraId);
        if (camera?.name) window.localStorage.setItem('dsai.camera.defaultName', camera.name);
      } catch (persistErr) {
        console.warn('⚠️ Failed to persist default camera:', persistErr);
      }
      
      // Auto-start preview for better UX - users won't need to manually start preview in Camera page
      try {
        await window.electronAPI.startCameraPreview();
        console.log('✅ Camera preview auto-started after connection');
      } catch (previewErr) {
        console.warn('⚠️ Failed to auto-start preview, but camera connected:', previewErr);
        // Don't throw error here - camera connection was successful
      }
      
      if (onCameraChange) {
        onCameraChange(camera || null);
      }
      
      console.log('Camera connected successfully');
    } catch (err) {
      setError('Failed to connect to camera');
      console.error('Error connecting camera:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const disconnectCamera = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Stop preview first, then disconnect camera
      try {
        await window.electronAPI.stopCameraPreview();
        console.log('✅ Camera preview stopped before disconnection');
      } catch (previewErr) {
        console.warn('⚠️ Failed to stop preview, continuing with disconnect:', previewErr);
        // Continue with disconnect even if preview stop fails
      }
      
      await window.electronAPI.disconnectCamera();
      setIsConnected(false);
      setSelectedCamera(null);
      
      if (onCameraChange) {
        onCameraChange(null);
      }
      
      console.log('Camera disconnected');
    } catch (err) {
      setError('Failed to disconnect camera');
      console.error('Error disconnecting camera:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSettings = async (newSettings: Partial<CameraSettings>) => {
    try {
      const updatedSettings = { ...settings, ...newSettings };
      setSettings(updatedSettings);
      
      if (isConnected) {
        await window.electronAPI.updateSettings(updatedSettings);
        console.log('Camera settings updated:', updatedSettings);
      }
    } catch (err) {
      console.error('Error updating camera settings:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <span className="text-red-400">⚠️</span>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Camera Selection */}
      <div 
        className="p-6 rounded-lg shadow-sm border"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.primary
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold" style={{ color: theme.colors.text.primary }}>
            Camera Selection
          </h3>
          <button
            onClick={loadCameras}
            className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
            disabled={isLoading}
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        
        {isLoading ? (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-sm mt-2" style={{ color: theme.colors.text.secondary }}>Loading...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {cameras.length === 0 ? (
              <div className="text-center py-8" style={{ color: theme.colors.text.secondary }}>
                <span className="text-4xl mb-2 block">📷</span>
                <p className="font-medium">No cameras detected</p>
                <p className="text-xs mt-1 max-w-xs mx-auto">
                  Make sure your camera is connected and powered on, then click Refresh.
                </p>
                <button 
                  onClick={loadCameras}
                  className="mt-3 text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Refresh
                </button>
                {diagnostics && (Array.isArray(diagnostics) ? diagnostics.length : (diagnostics.drivers?.length || 0)) > 0 && (
                  <div className="mt-4">
                    <button
                      onClick={() => setShowDiagnostics(!showDiagnostics)}
                      className="text-xs text-gray-400 hover:text-gray-600 underline"
                    >
                      {showDiagnostics ? 'Hide' : 'Show'} driver diagnostics
                    </button>
                    {showDiagnostics && (
                      <div className="mt-2 text-left bg-gray-50 rounded border border-gray-200 p-3 text-xs font-mono space-y-1.5">
                        {(Array.isArray(diagnostics) ? diagnostics : diagnostics.drivers || []).map((d: any, i: number) => (
                          <div key={i} className="flex justify-between">
                            <span>{d.name}</span>
                            <span className={d.error ? 'text-amber-600' : 'text-green-600'}>
                              {d.error ? '⚠ Not loaded' : '✅ Loaded'}
                            </span>
                          </div>
                        ))}
                        {!Array.isArray(diagnostics) && diagnostics.encoder && (
                          <div className="flex justify-between pt-1 border-t border-gray-200">
                            <span>Preview encoder</span>
                            <span className={diagnostics.encoder.mode === 'sharp' ? 'text-green-600' : 'text-amber-600'}>
                              {diagnostics.encoder.mode === 'sharp'
                                ? 'sharp (JPEG)'
                                : `raw fallback ${diagnostics.encoder.fallbackMaxWidth}px @ ${diagnostics.encoder.fallbackMaxFps}fps`}
                            </span>
                          </div>
                        )}
                        {!Array.isArray(diagnostics) && diagnostics.preview && (
                          <div className="text-gray-500">
                            frames: {diagnostics.preview.framesEncoded} encoded / {diagnostics.preview.framesDropped} dropped
                          </div>
                        )}
                        <div className="pt-1 mt-1 border-t border-gray-200 text-gray-400">
                          Camera log: ~/Library/Application Support/deepsoilai-desktop/camera.log
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {/* USB Device Inventory — shows what's physically plugged in regardless of SDK */}
                {usbInventory && usbInventory.length > 0 && (
                  <div className="mt-4">
                    <button
                      onClick={() => setShowUSBDevices(!showUSBDevices)}
                      className="text-xs text-blue-500 hover:text-blue-700 underline"
                    >
                      {showUSBDevices ? 'Hide' : 'Show'} USB device inventory ({usbInventory.length} plugged in)
                    </button>
                    {showUSBDevices && (
                      <div className="mt-2 text-left bg-blue-50 rounded border border-blue-200 p-3 text-xs space-y-2">
                        {usbInventory.map((d, i) => {
                          const driverLabel = d.likelyDriver === 'ToupCamDriver'
                            ? 'ToupTek/OMAX'
                            : d.likelyDriver === 'GenericCameraDriver'
                              ? 'Generic Camera'
                              : d.isUVCCompliant
                                ? 'UVC-compatible'
                                : 'Unknown protocol';
                          return (
                            <div key={i} className="flex flex-col gap-0.5">
                              <div className="flex justify-between items-start">
                                <span className="font-medium text-gray-800">{d.product}</span>
                                <span className="text-gray-400">{driverLabel}</span>
                              </div>
                              <div className="text-gray-500">
                                {d.manufacturer !== 'Unknown' ? `${d.manufacturer} · ` : ''}
                                VID:{d.vid} PID:{d.pid}
                                {!d.isUVCCompliant && d.likelyDriver !== 'ToupCamDriver' && (
                                  <span className="text-amber-600 ml-1">— May require vendor SDK</span>
                                )}
                                {d.likelyDriver === 'ToupCamDriver' && (
                                  <span className="text-amber-600 ml-1">— Requires ToupCam SDK (check installation)</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              cameras.map((camera) => (
                <div 
                  key={camera.id}
                  className="p-4 rounded-lg border cursor-pointer transition-colors"
                  style={{
                    borderColor: selectedCamera?.id === camera.id 
                      ? '#3b82f6' 
                      : theme.colors.border.primary,
                    backgroundColor: selectedCamera?.id === camera.id
                      ? '#eff6ff'  // light blue background for selected
                      : theme.colors.surface.primary,
                    color: selectedCamera?.id === camera.id
                      ? '#1e40af'  // dark blue text for selected (readable on light blue background)
                      : theme.colors.text.primary
                  }}
                  onClick={() => setSelectedCamera(camera)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium" style={{ 
                        color: selectedCamera?.id === camera.id
                          ? '#1e40af'  // dark blue text for selected
                          : theme.colors.text.primary
                      }}>
                        {camera.name}
                      </h4>
                                            <p className="text-sm" style={{ 
                        color: selectedCamera?.id === camera.id
                          ? '#1e40af'  // dark blue text for selected
                          : theme.colors.text.secondary
                      }}>
                        {camera.manufacturer} • {camera.resolution}
                      </p>
                      <span 
                        className="inline-block px-2 py-1 text-xs rounded-full mt-1"
                        style={{
                          backgroundColor: selectedCamera?.id === camera.id
                            ? '#1e40af'  // dark blue background for selected
                            : camera.type === 'microscope'
                              ? '#f3e8ff'
                              : theme.colors.surface.secondary,
                          color: selectedCamera?.id === camera.id
                            ? '#ffffff'  // white text on dark blue background for selected
                            : camera.type === 'microscope'
                              ? '#7c3aed'
                              : theme.colors.text.primary
                        }}
                      >
                        {camera.type}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`w-2 h-2 rounded-full ${
                        camera.connected ? 'bg-green-500' : 'bg-gray-300'
                      }`}></span>
                      {camera.connected && (
                        <span className="text-xs text-green-600">Connected</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Connection Controls */}
        {selectedCamera && (
          <div className="mt-6 pt-6" style={{ borderTop: `1px solid ${theme.colors.border.primary}` }}>
            <h4 className="font-medium mb-3" style={{ color: theme.colors.text.primary }}>
              Connection
            </h4>
            <div className="flex space-x-3">
              {!isConnected ? (
                <button
                  onClick={() => connectCamera(selectedCamera.id)}
                  disabled={isLoading}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Connecting...' : 'Connect Camera'}
                </button>
              ) : (
                <button
                  onClick={disconnectCamera}
                  disabled={isLoading}
                  className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Disconnecting...' : 'Disconnect Camera'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Camera Settings */}
      {isConnected && selectedCamera && (
        <div 
          className="p-6 rounded-lg shadow-sm border"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <h3 className="text-lg font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
            Camera Settings
          </h3>
          
          <div className="space-y-6">
            {/* Auto Exposure Toggle */}
            <div>
              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={settings.autoExposure}
                  onChange={(e) => updateSettings({ autoExposure: e.target.checked })}
                  className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
                  Auto Exposure
                </span>
              </label>
            </div>

            {/* Exposure - only enabled when auto exposure is off */}
            <div className={settings.autoExposure ? 'opacity-50' : ''}>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Exposure {settings.autoExposure && '(Auto)'}
              </label>
              <input
                type="range"
                min="1"
                max="200"
                step="1"
                value={settings.exposure}
                onChange={(e) => updateSettings({ exposure: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                disabled={settings.autoExposure}
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>1ms</span>
                <span>{settings.exposure}ms</span>
                <span>200ms</span>
              </div>
            </div>

            {/* Gain */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Analog Gain
              </label>
              <input
                type="range"
                min="1"
                max="64"
                step="1"
                value={settings.gain}
                onChange={(e) => updateSettings({ gain: parseFloat(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>1x</span>
                <span>{settings.gain.toFixed(1)}x</span>
                <span>64x</span>
              </div>
            </div>

            {/* White Balance */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                White Balance (Color Temperature)
              </label>
              <input
                type="range"
                min="2500"
                max="10000"
                step="100"
                value={settings.whiteBalance}
                onChange={(e) => updateSettings({ whiteBalance: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>2500K</span>
                <span>{settings.whiteBalance}K</span>
                <span>10000K</span>
              </div>
            </div>

            {/* Brightness */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Brightness
              </label>
              <input
                type="range"
                min="-100"
                max="100"
                step="5"
                value={settings.brightness}
                onChange={(e) => updateSettings({ brightness: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>-100</span>
                <span>{settings.brightness}</span>
                <span>+100</span>
              </div>
            </div>

            {/* Contrast */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Contrast
              </label>
              <input
                type="range"
                min="-100"
                max="100"
                step="5"
                value={settings.contrast}
                onChange={(e) => updateSettings({ contrast: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>-100</span>
                <span>{settings.contrast}</span>
                <span>+100</span>
              </div>
            </div>

            {/* Saturation */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Saturation
              </label>
              <input
                type="range"
                min="-100"
                max="100"
                step="5"
                value={settings.saturation}
                onChange={(e) => updateSettings({ saturation: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>-100</span>
                <span>{settings.saturation}</span>
                <span>+100</span>
              </div>
            </div>

            {/* Gamma */}
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                Gamma Correction
              </label>
              <input
                type="range"
                min="0.1"
                max="3.0"
                step="0.1"
                value={settings.gamma}
                onChange={(e) => updateSettings({ gamma: parseFloat(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                <span>0.1</span>
                <span>{settings.gamma.toFixed(1)}</span>
                <span>3.0</span>
              </div>
            </div>

            {/* Image Orientation Controls */}
            <div>
              <label className="block text-sm font-medium mb-3" style={{ color: theme.colors.text.primary }}>
                Image Orientation
              </label>
              <div className="flex space-x-4">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settings.hFlip}
                    onChange={(e) => updateSettings({ hFlip: e.target.checked })}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-sm" style={{ color: theme.colors.text.primary }}>
                    Horizontal Flip
                  </span>
                </label>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={settings.vFlip}
                    onChange={(e) => updateSettings({ vFlip: e.target.checked })}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-sm" style={{ color: theme.colors.text.primary }}>
                    Vertical Flip
                  </span>
                </label>
              </div>
            </div>

            {/* Preset Controls */}
            <div>
              <label className="block text-sm font-medium mb-3" style={{ color: theme.colors.text.primary }}>
                Camera Presets
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => updateSettings({
                    exposure: 30,
                    gain: 2.0,
                    whiteBalance: 6500,
                    brightness: 0,
                    contrast: 10,
                    saturation: 0,
                    gamma: 1.0,
                    autoExposure: false
                  })}
                  className="px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                >
                  Bright Field
                </button>
                <button
                  onClick={() => updateSettings({
                    exposure: 100,
                    gain: 8.0,
                    whiteBalance: 6500,
                    brightness: 20,
                    contrast: 30,
                    saturation: -20,
                    gamma: 0.8,
                    autoExposure: false
                  })}
                  className="px-3 py-2 text-sm bg-purple-100 text-purple-700 rounded hover:bg-purple-200 transition-colors"
                >
                  Dark Field
                </button>
                <button
                  onClick={() => updateSettings({
                    exposure: 50,
                    gain: 4.0,
                    whiteBalance: 5500,
                    brightness: 0,
                    contrast: 0,
                    saturation: 10,
                    gamma: 1.2,
                    autoExposure: false
                  })}
                  className="px-3 py-2 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                >
                  Soil Analysis
                </button>
                <button
                  onClick={() => updateSettings({
                    exposure: 100,
                    gain: 1.0,
                    whiteBalance: 6500,
                    brightness: 0,
                    contrast: 0,
                    saturation: 0,
                    gamma: 1.0,
                    autoExposure: true,
                    hFlip: false,
                    vFlip: false
                  })}
                  className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors"
                >
                  Reset to Default
                </button>
              </div>
            </div>
          </div>

          {/* Connection Status */}
          <div className="mt-6 pt-6" style={{ borderTop: `1px solid ${theme.colors.border.primary}` }}>
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>
                Connected to {selectedCamera.name}
              </span>
            </div>
            <p className="text-sm mt-1" style={{ color: theme.colors.text.secondary }}>
              Camera is connected with live preview active
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraSettingsComponent;
