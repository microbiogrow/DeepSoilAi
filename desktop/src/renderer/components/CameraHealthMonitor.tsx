import React, { useState, useEffect, useRef } from 'react';

interface CameraHealthMonitorProps {
  isPreviewActive: boolean;
  isConnected: boolean;
  engine?: 'auto' | 'webapi' | 'native' | 'sdk';
  deviceLabel?: string;
  targetFps?: number;
  onReconnect?: () => void;
}

interface HealthStatus {
  lastFrameTime: number;
  frameCount: number;
  isReceivingFrames: boolean;
  connectionStable: boolean;
  fps: number;
  warningMessage?: string;
}

/**
 * Camera Health Monitor Component
 * 
 * Monitors camera feed health and provides early warning of connection issues.
 * This ensures the fundamental camera requirement remains stable.
 */
const CameraHealthMonitor: React.FC<CameraHealthMonitorProps> = ({ 
  isPreviewActive, 
  isConnected,
  engine,
  deviceLabel,
  targetFps,
  onReconnect
}) => {
  const [healthStatus, setHealthStatus] = useState<HealthStatus>({
    lastFrameTime: 0,
    frameCount: 0,
    isReceivingFrames: false,
    connectionStable: true,
    fps: 0
  });

  const lastFrameTimeRef = useRef<number>(0);
  const totalFrameCountRef = useRef<number>(0);
  const frameCountWindowRef = useRef<number>(0);

  useEffect(() => {
    if (!isPreviewActive || !isConnected) {
      setHealthStatus({
        lastFrameTime: 0,
        frameCount: 0,
        isReceivingFrames: false,
        connectionStable: true,
        fps: 0,
      });
      return;
    }

    let active = true;
    lastFrameTimeRef.current = Date.now();
    totalFrameCountRef.current = 0;
    frameCountWindowRef.current = 0;
    
    // Monitor frame reception
    const frameMonitor = (_event: any, _frameData: any) => {
      if (!active) return;
      totalFrameCountRef.current++;
      frameCountWindowRef.current++;
      lastFrameTimeRef.current = Date.now();
    };

    // Register frame monitoring
    if (window.electronAPI?.onCameraFrame) {
      window.electronAPI.onCameraFrame(frameMonitor);
    }

    // Health check interval
    const healthCheckInterval = setInterval(() => {
      if (!active) return;
      const now = Date.now();
      const lastFrameTime = lastFrameTimeRef.current;
      const frameCount = totalFrameCountRef.current;
      const timeSinceLastFrame = lastFrameTime ? now - lastFrameTime : 0;
      const isReceivingFrames = frameCount > 0 && timeSinceLastFrame <= 3000;

      setHealthStatus(prev => ({
        ...prev,
        lastFrameTime,
        frameCount,
        isReceivingFrames,
        connectionStable: isReceivingFrames || frameCount === 0,
        warningMessage:
          frameCount > 0 && timeSinceLastFrame > 3000
            ? `No frames received for ${Math.round(timeSinceLastFrame / 1000)}s`
            : undefined,
      }));

      // Log health status every 10 seconds
      if (frameCount > 0 && now % 10000 < 1000) {
        console.log(`🏥 Camera Health: ${frameCount} frames, last frame ${Math.round(timeSinceLastFrame / 1000)}s ago`);
      }
    }, 1000);

    // FPS compute window
    const fpsInterval = setInterval(() => {
      if (!active) return;
      const fps = frameCountWindowRef.current;
      frameCountWindowRef.current = 0;
      setHealthStatus(prev => ({ ...prev, fps }));
    }, 1000);

    return () => {
      active = false;
      clearInterval(healthCheckInterval);
      clearInterval(fpsInterval);
      // Intentionally do not remove global frame listeners to avoid disrupting other components
    };
  }, [isPreviewActive, isConnected]);

  // Don't render if camera is off
  if (!isPreviewActive || !isConnected) return null;

  return (
    <div className="absolute top-2 right-2 z-10">
      <div className={`px-2 py-1 rounded text-xs font-mono flex items-center gap-2 ${
        healthStatus.connectionStable 
          ? 'bg-green-100 text-green-800 border border-green-200' 
          : 'bg-red-100 text-red-800 border border-red-200'
      }`}>
        {healthStatus.connectionStable ? (
          <>
            <span>📹 Live</span>
            <span>| FPS: {healthStatus.fps}{typeof targetFps === 'number' ? `/${targetFps}` : ''}</span>
            {typeof targetFps === 'number' && (
              <span>
                | Smoothness: {Math.max(0, Math.min(100, Math.round((healthStatus.fps / Math.max(1, targetFps)) * 100)))}%
              </span>
            )}
            {typeof engine === 'string' && <span>| Engine: {engine}</span>}
            {deviceLabel && <span>| Device: {deviceLabel}</span>}
          </>
        ) : (
          <>
            <span>⚠️ {healthStatus.warningMessage}</span>
            {typeof onReconnect === 'function' && (
              <button
                onClick={onReconnect}
                className="px-2 py-0.5 rounded border text-xs"
              >Reconnect</button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CameraHealthMonitor;