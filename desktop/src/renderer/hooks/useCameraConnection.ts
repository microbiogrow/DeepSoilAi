import { useState, useEffect, useCallback, useRef } from 'react';

interface CameraDevice {
  id: string;
  name: string;
  type: 'microscope' | 'usb' | 'webcam';
  manufacturer?: string;
  resolution?: string;
  connected: boolean;
}

interface SelectedCamera {
  id: string;
  name: string;
}

/**
 * Hook: useCameraConnection
 * Manages camera detection, device enumeration, and connection lifecycle.
 * Owns: showCameraSelector, availableCameras, selectedCamera, currentCamera,
 *        isConnected, error, openCameraSelector, connectSelectedCamera.
 * Delegates preview start to the caller via onConnected callback.
 */
export function useCameraConnection(onConnected?: () => Promise<void>) {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentCamera, setCurrentCamera] = useState<CameraDevice | null>(null);

  // Camera selection modal
  const [showCameraSelector, setShowCameraSelector] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<{ id: string; name: string }[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<SelectedCamera | null>(null);

  // Guard to prevent overlapping connections
  const connectingRef = useRef(false);

  const openCameraSelector = useCallback(async () => {
    try {
      setError(null);
      const cams = await window.electronAPI.getAvailableCameras();
      const items = (cams || []).map((c: any) => ({
        id: c.id ?? c.deviceId ?? String(c),
        name: c.name ?? c.label ?? 'Camera',
      }));
      setAvailableCameras(items);
      setShowCameraSelector(true);
    } catch (e) {
      console.error('Failed to enumerate cameras:', e);
      setError('Unable to list cameras. Please check connections.');
    }
  }, []);

  const connectSelectedCamera = useCallback(async (cameraId: string) => {
    if (connectingRef.current) return;
    connectingRef.current = true;
    try {
      setError(null);
      await window.electronAPI.connectCamera(cameraId);
      setIsConnected(true);
      setShowCameraSelector(false);
      // Persist as default camera for smoother future connections
      try {
        window.localStorage.setItem('dsai.camera.defaultId', cameraId);
      } catch (_) {}
      // Notify caller to start preview
      if (onConnected) {
        await onConnected();
      }
    } catch (e) {
      console.error('Failed to connect camera:', e);
      setError('Failed to connect camera. Try another device or check Settings.');
    } finally {
      connectingRef.current = false;
    }
  }, [onConnected]);

  const checkCameraStatus = useCallback(async () => {
    try {
      const status = await window.electronAPI.getCameraStatus();
      setIsConnected(status.isConnected);
      setCurrentCamera(status.currentCamera);
      if (status.isConnected) {
        setError(null);
      }
      return status;
    } catch (err) {
      console.error('Error checking camera status:', err);
      setError('Error communicating with camera service.');
      return null;
    }
  }, []);

  // Auto-connect to previously selected default camera
  useEffect(() => {
    const autoConnect = async () => {
      try {
        const defaultId = window.localStorage.getItem('dsai.camera.defaultId');
        if (!isConnected && defaultId) {
          await connectSelectedCamera(defaultId);
        }
      } catch (err) {
        console.warn('⚠️ Auto-connect to default camera failed:', err);
      }
    };
    autoConnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to backend camera status updates
  useEffect(() => {
    const handleCameraUpdate = (status: any) => {
      console.log('Camera status updated:', status);
      setIsConnected(status.isConnected);
      setCurrentCamera(status.currentCamera);
      if (status.isConnected) {
        setError(null);
      }
    };
    window.electronAPI.onCameraUpdate(handleCameraUpdate);
    return () => {
      window.electronAPI.removeAllListeners('camera:update');
    };
  }, []);

  return {
    isConnected,
    setIsConnected,
    error,
    setError,
    currentCamera,
    setCurrentCamera,
    showCameraSelector,
    setShowCameraSelector,
    availableCameras,
    selectedCamera,
    setSelectedCamera,
    openCameraSelector,
    connectSelectedCamera,
    checkCameraStatus,
  };
}
