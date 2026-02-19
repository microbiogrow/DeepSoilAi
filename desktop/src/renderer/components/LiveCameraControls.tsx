/**
 * Live Camera Controls Component
 * Provides real-time camera adjustments while viewing the live feed
 * This is a streamlined version of CameraSettings optimized for live use
 */

import React, { useState, useEffect } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface CameraControlsProps {
  isConnected: boolean;
  isPreviewActive: boolean;
  enginePreference?: 'auto' | 'webapi' | 'native' | 'sdk';
  previewFps?: number;
  currentCameraId?: string;
  onEngineChange?: (val: 'auto' | 'webapi' | 'native' | 'sdk') => void;
  onFpsChange?: (fps: number) => void;
}

interface CameraSettings {
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  gamma: number;
  gain: number;
}

const LiveCameraControls: React.FC<CameraControlsProps> = ({ 
  isConnected, 
  isPreviewActive,
  enginePreference = 'auto',
  previewFps = 3,
  currentCameraId,
  onEngineChange,
  onFpsChange,
}) => {
  const { theme } = useTheme();

  // Inline SVG icons for a professional look
  const IconGear: React.FC<{ muted?: boolean }> = ({ muted }) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={muted ? theme.colors.text.secondary : theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a7.8 7.8 0 000-6l-2.1-.5a6.2 6.2 0 00-1.2-2l1-1.9a7.8 7.8 0 00-6 0l-1 1.9a6.2 6.2 0 00-2 1.2l-1.9-1a7.8 7.8 0 000 6l1.9 1a6.2 6.2 0 002 1.2l1 1.9a7.8 7.8 0 006 0l-1-1.9a6.2 6.2 0 001.2-2l2.1-.5z" />
    </svg>
  );
  const IconRefresh: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 10-2.6 6.4" />
      <path d="M21 12v6h-6" />
    </svg>
  );
  const IconChevron: React.FC<{ open?: boolean }> = ({ open }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
  const IconMoon: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 15.5A8.5 8.5 0 119 4a7 7 0 0011 11.5z" />
    </svg>
  );
  const IconSun: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12" />
    </svg>
  );
  const IconInfo: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={theme.colors.text.primary} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8h.01" />
      <path d="M10.5 12H12v6" />
    </svg>
  );
  
  // Camera settings state
  const [settings, setSettings] = useState<CameraSettings>({
    exposure: 50,
    brightness: 50,
    contrast: 50,
    saturation: 50,
    gamma: 50,
    gain: 50
  });
  
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showEngineFpsHelp, setShowEngineFpsHelp] = useState(false);

  // Load current camera settings when connected
  useEffect(() => {
    if (isConnected && isPreviewActive) {
      // Wait a bit for camera to be fully ready for control operations
      const timer = setTimeout(() => {
        loadCurrentSettings();
      }, 1000); // 1 second delay
      
      return () => clearTimeout(timer);
    }
  }, [isConnected, isPreviewActive]);

  const loadCurrentSettings = async () => {
    try {
      // Get current exposure setting from camera
      if (window.electronAPI.getExposure) {
        const exposure = await window.electronAPI.getExposure();
        if (exposure !== undefined) {
          setSettings(prev => ({ ...prev, exposure }));
          console.log('📸 Loaded current exposure:', exposure);
        }
      }
    } catch (error) {
      // Only warn if it's not the expected "Camera not opened" error during initialization
      if (error instanceof Error && !error.message.includes('Camera not opened')) {
        console.warn('Could not load current camera settings:', error);
      } else {
        console.log('📸 Camera not ready for control operations yet, will use defaults');
      }
    }
  };

  const updateSetting = async (key: keyof CameraSettings, value: number) => {
    if (!isConnected || !isPreviewActive) return;

    setIsLoading(true);
    
    try {
      // Update local state immediately for responsive UI
      setSettings(prev => ({ ...prev, [key]: value }));

      // Apply setting to camera based on the control type
      switch (key) {
        case 'exposure':
          if (window.electronAPI.setExposure) {
            await window.electronAPI.setExposure(value);
            console.log(`📸 Exposure updated to: ${value}`);
          }
          break;
        
        // For other settings, use the generic camera settings update if available
        default:
          if (window.electronAPI.updateSettings) {
            await window.electronAPI.updateSettings({ [key]: value });
            console.log(`📸 Camera ${key} updated to: ${value}`);
          }
          break;
      }

      console.log(`📸 Camera ${key} updated to: ${value}`);
      
    } catch (error) {
      console.error(`Failed to update camera ${key}:`, error);
      
      // Revert local state on error
      loadCurrentSettings();
      
    } finally {
      setIsLoading(false);
    }
  };

  const resetToDefaults = async () => {
    const defaults: CameraSettings = {
      exposure: 50,
      brightness: 50,
      contrast: 50,
      saturation: 50,
      gamma: 50,
      gain: 50
    };

    setIsLoading(true);
    
    try {
      for (const [key, value] of Object.entries(defaults)) {
        await updateSetting(key as keyof CameraSettings, value);
      }
      
      setSettings(defaults);
      console.log('📸 Camera settings reset to defaults');
      
    } catch (error) {
      console.error('Failed to reset camera settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Don't render if camera is not connected
  if (!isConnected) {
    return null;
  }

  return (
    <div 
      className="bg-white rounded-2xl shadow-sm border"
      style={{ 
        backgroundColor: theme.colors.surface.primary,
        borderColor: theme.colors.border.primary 
      }}
    >
      {/* Header with expand/collapse toggle */}
      <div 
        className="p-4 cursor-pointer flex items-center justify-between"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center space-x-2">
          <IconGear />
          <h3 
            className="font-semibold"
            style={{ color: theme.colors.text.primary }}
          >
            Live Camera Controls
          </h3>
          {!isPreviewActive && (
            <span 
              className="text-xs px-2 py-1 rounded-full bg-yellow-100 text-yellow-800"
            >
              Preview Required
            </span>
          )}
          {isExpanded && isConnected && isPreviewActive && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                loadCurrentSettings();
              }}
              className="ml-2 text-xs px-2 py-1 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
              disabled={isLoading}
            >
              <span className="inline-flex items-center gap-1"><IconRefresh /> Refresh Settings</span>
            </button>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
          {isLoading && (
            <span className="text-xs text-blue-600">Adjusting...</span>
          )}
          <IconChevron open={isExpanded} />
        </div>
      </div>

      {/* Expanded controls */}
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4">
          {/* Preview Engine & FPS */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs" style={{ color: theme.colors.text.secondary }}>Engine</label>
              <select
                className="text-xs border rounded px-2 py-1 transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                value={enginePreference}
                onChange={(e) => {
                  const val = e.target.value as 'auto' | 'webapi' | 'native' | 'sdk';
                  onEngineChange?.(val);
                  try {
                    window.localStorage.setItem('dsai.camera.enginePreference', val);
                    if (currentCameraId) window.localStorage.setItem(`dsai.camera.enginePreference.${currentCameraId}`, val);
                  } catch (_) {}
                }}
                style={{
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.primary,
                  color: theme.colors.text.primary
                }}
              >
                <option value="auto">Auto</option>
                <option value="webapi">WebAPI</option>
                <option value="native">Native</option>
                <option value="sdk">SDK</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs" style={{ color: theme.colors.text.secondary }}>FPS</label>
              <select
                className="text-xs border rounded px-2 py-1 transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                value={previewFps}
                onChange={(e) => {
                  const fps = Math.max(1, Math.min(30, parseInt(e.target.value || '3')));
                  onFpsChange?.(fps);
                  try { window.localStorage.setItem('dsai.camera.previewFPS', String(fps)); } catch (_) {}
                }}
                style={{
                  borderColor: theme.colors.border.primary,
                  backgroundColor: theme.colors.surface.primary,
                  color: theme.colors.text.primary
                }}
              >
                {[2,3,5,10,15,30].map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <button
              onClick={() => setShowEngineFpsHelp(v => !v)}
              className="ml-auto text-xs px-2 py-1 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
              aria-expanded={showEngineFpsHelp}
              aria-controls="engine-fps-help"
            >
              <span className="inline-flex items-center gap-1"><IconInfo /> Help</span>
            </button>
          </div>
          {showEngineFpsHelp && (
            <div id="engine-fps-help" className="mt-2 p-3 rounded-md border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}>
              <div className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>
                <div className="mb-1"><span className="font-medium" style={{ color: theme.colors.text.primary }}>Engine:</span> Choose the rendering backend. <span className="font-medium">Auto</span> lets DeepSoilAI pick the best option. <span className="font-medium">SDK</span> uses the camera vendor SDK (best hardware integration). <span className="font-medium">Native</span> uses the OS media pipeline (stable, fast). <span className="font-medium">WebAPI</span> prioritizes compatibility.</div>
                <div><span className="font-medium" style={{ color: theme.colors.text.primary }}>FPS:</span> Controls live preview smoothness. Higher (15–30) is smoother and best for focusing. Lower (2–5) reduces CPU/GPU load and is ideal for capture stability or low light.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="text-xs" style={{ color: theme.colors.text.secondary }}>Quick presets:</span>
                <button
                  onClick={() => { const fps = 25; onFpsChange?.(fps); try { window.localStorage.setItem('dsai.camera.previewFPS', String(fps)); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >Focus (25 FPS)</button>
                <button
                  onClick={() => { const fps = 10; onFpsChange?.(fps); try { window.localStorage.setItem('dsai.camera.previewFPS', String(fps)); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >Balanced (10 FPS)</button>
                <button
                  onClick={() => { const fps = 3; onFpsChange?.(fps); try { window.localStorage.setItem('dsai.camera.previewFPS', String(fps)); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >Capture (3 FPS)</button>
                <span className="text-xs ml-2" style={{ color: theme.colors.text.secondary }}>Engines:</span>
                <button
                  onClick={() => { const val: 'auto' = 'auto'; onEngineChange?.(val); try { window.localStorage.setItem('dsai.camera.enginePreference', val); if (currentCameraId) window.localStorage.setItem(`dsai.camera.enginePreference.${currentCameraId}`, val); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >Auto</button>
                <button
                  onClick={() => { const val: 'sdk' = 'sdk'; onEngineChange?.(val); try { window.localStorage.setItem('dsai.camera.enginePreference', val); if (currentCameraId) window.localStorage.setItem(`dsai.camera.enginePreference.${currentCameraId}`, val); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >SDK</button>
                <button
                  onClick={() => { const val: 'native' = 'native'; onEngineChange?.(val); try { window.localStorage.setItem('dsai.camera.enginePreference', val); if (currentCameraId) window.localStorage.setItem(`dsai.camera.enginePreference.${currentCameraId}`, val); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >Native</button>
                <button
                  onClick={() => { const val: 'webapi' = 'webapi'; onEngineChange?.(val); try { window.localStorage.setItem('dsai.camera.enginePreference', val); if (currentCameraId) window.localStorage.setItem(`dsai.camera.enginePreference.${currentCameraId}`, val); } catch (_) {} }}
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                >WebAPI</button>
              </div>
            </div>
          )}
          
          {/* Quick presets */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={resetToDefaults}
              disabled={isLoading || !isPreviewActive}
              className="px-3 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
            >
              <span className="inline-flex items-center gap-1"><IconRefresh /> Reset Defaults</span>
            </button>
            
            <button
              onClick={() => updateSetting('exposure', 30)}
              disabled={isLoading || !isPreviewActive}
              className="px-3 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
            >
              <span className="inline-flex items-center gap-1"><IconMoon /> Low Light</span>
            </button>
            
            <button
              onClick={() => updateSetting('exposure', 70)}
              disabled={isLoading || !isPreviewActive}
              className="px-3 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
            >
              <span className="inline-flex items-center gap-1"><IconSun /> Bright</span>
            </button>
          </div>

          {/* Main controls grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Primary controls (left column) */}
            <div className="space-y-3">
              <h4 
                className="font-medium text-sm"
                style={{ color: theme.colors.text.primary }}
              >
                Primary Controls
              </h4>
              
              {/* Exposure */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Exposure
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.exposure}%
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={settings.exposure}
                  onChange={(e) => updateSetting('exposure', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>

              {/* Brightness */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Brightness
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.brightness}
                  onChange={(e) => updateSetting('brightness', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>

              {/* Contrast */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Contrast
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.contrast}
                  onChange={(e) => updateSetting('contrast', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>
            </div>

            {/* Advanced controls (right column) */}
            <div className="space-y-3">
              <h4 
                className="font-medium text-sm"
                style={{ color: theme.colors.text.primary }}
              >
                Advanced Controls
              </h4>

              {/* Saturation */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Saturation
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.saturation}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.saturation}
                  onChange={(e) => updateSetting('saturation', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>

              {/* Gamma */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Gamma
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.gamma}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.gamma}
                  onChange={(e) => updateSetting('gamma', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>

              {/* Gain */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label 
                    className="text-sm font-medium"
                    style={{ color: theme.colors.text.primary }}
                  >
                    Gain
                  </label>
                  <span 
                    className="text-xs"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {settings.gain}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={settings.gain}
                  onChange={(e) => updateSetting('gain', parseInt(e.target.value))}
                  disabled={isLoading || !isPreviewActive}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>
            </div>
          </div>

          {/* Status info */}
          <div className="pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2" style={{ color: theme.colors.text.secondary }}>
                <span className={`w-2 h-2 rounded-full ${isPreviewActive ? 'bg-green-500' : 'bg-gray-500'}`} />
                {isPreviewActive ? 'Live adjustments active' : 'Start preview to adjust'}
              </span>
              <span style={{ color: theme.colors.text.secondary }}>
                Changes apply instantly
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveCameraControls;
