import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';
import { isValidGridPosition, getAllGridPositions, navigateGridPosition } from '../utils/gridUtils';
import EnhancedGridModal from '../components/EnhancedGridModal';
import LiveCameraControls from '../components/LiveCameraControls';
import SelectionModal from '../components/SelectionModal';
import CreateSampleModal from '../components/CreateSampleModal';
import CameraHealthMonitor from '../components/CameraHealthMonitor';
import { useCameraHeartbeat } from '../hooks/useCameraHeartbeat';
import { cameraStreamManager } from '../services/cameraStreamManager';
import ErrorBoundary from '../components/ErrorBoundary';


/**
 * Camera Capture Page
 * 
 * WORKFLOW: Sample → Slides → Camera → Frame Capture
 * 
 * This page handles camera operations and media capture. It requires proper context:
 * - sampleId: The sample being analyzed
 * - slideId: The specific slide being examined
 * - frameX/frameY: The grid position for capture
 * 
 * Camera access is only available through the proper workflow to ensure
 * media is properly organized and associated with the correct sample/slide.
 */

interface CameraDevice {
  id: string;
  name: string;
  type: 'microscope' | 'usb' | 'webcam';
  manufacturer?: string;
  resolution?: string;
  connected: boolean;
}

// Accessibility: respect reduced motion preference
function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      // Safari support for addListener/removeListener
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyMq: any = mq as any;
      if (mq.addEventListener) mq.addEventListener('change', handler);
      else if (anyMq.addListener) anyMq.addListener(handler);
      return () => {
        if (mq.removeEventListener) mq.removeEventListener('change', handler);
        else if (anyMq.removeListener) anyMq.removeListener(handler);
      };
    } catch (_) {
      setPrefersReducedMotion(false);
    }
  }, []);
  return prefersReducedMotion;
}



interface CaptureSession {
  sampleId?: string;
  slideId?: string;
  currentGridPosition: string; // A1, B2, etc.
  currentDepth: number;
  capturedFrames: Set<string>; // "A1,1" format (gridPosition,depth)
  capturedPositions: Set<string>; // track positions with at least one capture
  isActive: boolean;
}

const Camera: React.FC = () => {
  const isSettingUp = React.useRef(false);
  const isStreamAlreadySetup = React.useRef(false);
  const nextAutoStartAllowedAt = React.useRef<number>(0);
  const cameraContainerRef = useRef<HTMLDivElement>(null);
  const videoElementRef = useRef<HTMLVideoElement>(null);
  const canvasElementRef = useRef<HTMLCanvasElement>(null);
  const toupCamFrameHandlerRef = useRef<((event: any, frameData: any) => void) | null>(null);
  
  const { theme } = useTheme();
  const navigate = useNavigate();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isConnected, setIsConnected] = useState(false);
  const [isPreviewActive, setIsPreviewActive] = useState(false);
  // Removed Pause toggle from UI; keep stream always live
  const [isPreviewPaused] = useState(false);
  const [frameSkipInterval, setFrameSkipInterval] = useState(10);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentCamera, setCurrentCamera] = useState<CameraDevice | null>(null);
  const [selectedOrganisms, setSelectedOrganisms] = useState<string[]>([]);
  const [organismDetails, setOrganismDetails] = useState<Record<string, any>>({});

  // Camera selection flow (connect from Camera page)
  const [showCameraSelector, setShowCameraSelector] = useState(false);
  const [availableCameras, setAvailableCameras] = useState<{ id: string; name: string }[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<{ id: string; name: string } | null>(null);

  // Authenticated user ID (resolved from auth, fallback to user-123)
  const [authUserId, setAuthUserId] = useState<string>('user-123');

  const openCameraSelector = async () => {
    try {
      setError(null);
      const cams = await window.electronAPI.getAvailableCameras();
      const items = (cams || []).map((c: any) => ({ id: c.id ?? c.deviceId ?? String(c), name: c.name ?? c.label ?? 'Camera' }));
      setAvailableCameras(items);
      setShowCameraSelector(true);
    } catch (e) {
      console.error('Failed to enumerate cameras:', e);
      setError('Unable to list cameras. Please check connections.');
    }
  };

  const connectSelectedCamera = async (cameraId: string) => {
    try {
      setError(null);
      await window.electronAPI.connectCamera(cameraId);
      setIsConnected(true);
      setShowCameraSelector(false);
      // Persist as default camera for smoother future connections
      try {
        window.localStorage.setItem('dsai.camera.defaultId', cameraId);
      } catch (_) {}
      // Start preview after successful connection
      await startPreview();
    } catch (e) {
      console.error('Failed to connect camera:', e);
      setError('Failed to connect camera. Try another device or check Settings.');
    }
  };

  // Camera rendering state - controls what React renders in the container
  const [cameraContentType, setCameraContentType] = useState<'video' | 'canvas' | 'placeholder'>('placeholder');
  const [canvasId, setCanvasId] = useState<string>('toupcam-canvas');
  const [debugStreamInfo, setDebugStreamInfo] = useState<any>(null);
  const [showDebugChip, setShowDebugChip] = useState<boolean>(() => {
    try {
      const mode = (import.meta as any)?.env?.MODE || 'production';
      if (mode !== 'production') {
        const flag = window.localStorage.getItem('dsai.debugCamera');
        return flag !== 'false';
      }
      return false;
    } catch {
      return false;
    }
  });

  // Engine preference and preview FPS
  const [enginePreference, setEnginePreference] = useState<'auto' | 'webapi' | 'native' | 'sdk'>(() => {
    try {
      const raw = window.localStorage.getItem('dsai.camera.enginePreference');
      if (raw === 'webapi' || raw === 'native' || raw === 'sdk' || raw === 'auto') return raw as any;
      return 'auto';
    } catch (_) { return 'auto'; }
  });
  const [previewFps, setPreviewFps] = useState<number>(() => {
    try { return Math.max(1, Math.min(30, parseInt(window.localStorage.getItem('dsai.camera.previewFPS') || '3'))); } catch (_) { return 3; }
  });

  // Sync engine preference per device when current camera changes
  useEffect(() => {
    try {
      const deviceId = currentCamera?.id;
      if (!deviceId) return;
      const perDevice = window.localStorage.getItem(`dsai.camera.enginePreference.${deviceId}`);
      const globalPref = window.localStorage.getItem('dsai.camera.enginePreference') || 'auto';
      const chosen = (perDevice === 'webapi' || perDevice === 'native' || perDevice === 'sdk' || perDevice === 'auto') ? perDevice as any : (globalPref as any);
      setEnginePreference(chosen);
    } catch (_) {}
  }, [currentCamera?.id]);

  // Resolve authenticated user ID
  useEffect(() => {
    (async () => {
      try {
        const result = await window.electronAPI.getAuthUserId();
        if (result?.userId) setAuthUserId(result.userId);
      } catch { /* fallback to user-123 */ }
    })();
  }, []);

  // Auto-connect to previously selected default camera for smoother flow
  React.useEffect(() => {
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

  const [isSampleModalOpen, setIsSampleModalOpen] = useState(false);
  const [isSlideModalOpen, setIsSlideModalOpen] = useState(false);
  const [allSamples, setAllSamples] = useState<{ id: string; name: string }[]>([]);
  const [isCreateSampleModalOpen, setIsCreateSampleModalOpen] = useState(false);
  // Unified context configuration modal
  const [isContextConfigOpen, setIsContextConfigOpen] = useState(false);
  const [contextSampleId, setContextSampleId] = useState<string | ''>('');
  const [contextSlideId, setContextSlideId] = useState<string | ''>('');
  const [contextSlides, setContextSlides] = useState<any[]>([]);

  // Enhanced workflow state
  const [captureSession, setCaptureSession] = useState<CaptureSession>({
    currentGridPosition: 'A1',
    currentDepth: 50,
    capturedFrames: new Set(),
    capturedPositions: new Set(),
    isActive: false,
  });
  const [showFrameGrid, setShowFrameGrid] = useState(false);
  const [gridModalMode, setGridModalMode] = useState<'navigation' | 'browse'>('navigation');
  const [showSlideSelector, setShowSlideSelector] = useState(false);
  const [availableSlides, setAvailableSlides] = useState<any[]>([]);
  const [selectedSlide, setSelectedSlide] = useState<any>(null);
  const [sampleInfo, setSampleInfo] = useState<any>(null);
  const [slideSettings, setSlideSettings] = useState<{ totalMagnification?: string; objective?: string; cameraResolution?: string; notes?: string } | null>(null);

  // New modern interface state
  const [showQuickControls, setShowQuickControls] = useState(false);
  const [showDepthInput, setShowDepthInput] = useState(false);
  const [tempDepth, setTempDepth] = useState(50);
  const [showPositionSelector, setShowPositionSelector] = useState(false);
  const [showShortcutHints, setShowShortcutHints] = useState(false);
  const [showCompleteSlideModal, setShowCompleteSlideModal] = useState(false);
  const [showMediaReview, setShowMediaReview] = useState(false);
  const [reviewMediaItems, setReviewMediaItems] = useState<any[]>([]);
  const [selectedReviewMedia, setSelectedReviewMedia] = useState<any | null>(null);
  const [reviewOrganismDetails, setReviewOrganismDetails] = useState<Record<string, any>>({});
  const [persistObjectiveUntilNextCapture, setPersistObjectiveUntilNextCapture] = useState(false);
  const [persistBacteriaAcrossFrames, setPersistBacteriaAcrossFrames] = useState(false);

  const parseTotalMagnitude = (value?: string): number | undefined => {
    if (!value) return undefined;
    const parsed = parseInt(String(value).replace(/[^0-9]/g, ''), 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  };

  const normalizeSlideSettings = (defaults: any): { totalMagnification?: string; objective?: string; cameraResolution?: string; notes?: string } | null => {
    if (!defaults) return null;
    return {
      totalMagnification: typeof defaults.total_mag === 'number' ? String(defaults.total_mag) : undefined,
      objective: defaults.objective ? String(defaults.objective).replace(/x/i, '×') : undefined,
      cameraResolution: defaults.camera_resolution ? String(defaults.camera_resolution) : undefined,
      notes: defaults.notes ? String(defaults.notes) : undefined,
    };
  };

  const loadSlideSettings = async (slideId?: string) => {
    if (!slideId) {
      setSlideSettings(null);
      return;
    }
    try {
      const defaults = await window.electronAPI.getSlideDefaults(slideId);
      setSlideSettings(normalizeSlideSettings(defaults));
    } catch (err) {
      console.warn('Failed to load slide defaults:', err);
      setSlideSettings(null);
    }
  };

  const saveSlideSettings = (next: any) => {
    setSlideSettings(next);
    if (!selectedSlide?.id) return;

    window.electronAPI.upsertSlideDefaults(selectedSlide.id, {
      objective: next?.objective,
      total_mag: parseTotalMagnitude(next?.totalMagnification),
      camera_resolution: next?.cameraResolution,
      notes: next?.notes,
    }).catch((err: unknown) => {
      console.warn('Failed to persist slide defaults:', err);
    });
  };

  const maybeRevertMagnificationAfterCapture = () => {
    try {
      if (!persistObjectiveUntilNextCapture) {
        const next = { ...(slideSettings || {}), totalMagnification: '400', objective: '40×' };
        saveSlideSettings(next);
      }
    } catch (_) {}
    setPersistObjectiveUntilNextCapture(false);
  };

  // Load slide-level microscope defaults from SQLite
  React.useEffect(() => {
    const applySlideDefaults = async () => {
      if (!selectedSlide?.id) return;
      await loadSlideSettings(selectedSlide.id);
    };
    applySlideDefaults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlide?.id]);
  // Sleek inline SVG icons for actions with hover glow
  const useActionGlowDefs = (c1: string, c2: string) => {
    const rawId = useId();
    const uid = useMemo(() => String(rawId).replace(/[:]/g, '-'), [rawId]);
    const gradId = `action-grad-${uid}`;
    const filterId = `action-glow-${uid}`;
    const Defs = (
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    );
    return { gradId, filterId, Defs };
  };

  const IconCapture: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
    const { gradId, filterId, Defs } = useActionGlowDefs('#5df2ff', '#a78bfa');
    const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
    const f = hover && !disabled ? `url(#${filterId})` : undefined;
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {hover && !disabled && Defs}
        <rect x="3" y="6" width="18" height="14" rx="3" />
        <path d="M8 6l2-2h4l2 2" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  };
  const IconVideo: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
    const { gradId, filterId, Defs } = useActionGlowDefs('#ff8ae2', '#ffd166');
    const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
    const f = hover && !disabled ? `url(#${filterId})` : undefined;
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {hover && !disabled && Defs}
        <rect x="3" y="5" width="14" height="14" rx="2" />
        <polygon points="17,9 22,12 17,15" />
      </svg>
    );
  };
  const IconNext: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
    const { gradId, filterId, Defs } = useActionGlowDefs('#7cff85', '#5df2ff');
    const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
    const f = hover && !disabled ? `url(#${filterId})` : undefined;
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {hover && !disabled && Defs}
        <path d="M5 12h12" />
        <path d="M13 6l6 6-6 6" />
      </svg>
    );
  };
  const IconPosition: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useActionGlowDefs('#ffd166', '#ff6bb5');
    const stroke = hover ? `url(#${gradId})` : theme.colors.text.primary;
    const f = hover ? `url(#${filterId})` : undefined;
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {hover && Defs}
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    );
  };
  const IconGear: React.FC<{ hover?: boolean }> = ({ hover }) => {
    const { gradId, filterId, Defs } = useActionGlowDefs('#a78bfa', '#5df2ff');
    const stroke = hover ? `url(#${gradId})` : theme.colors.text.primary;
    const f = hover ? `url(#${filterId})` : undefined;
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
        {hover && Defs}
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a7.8 7.8 0 000-6l-2.1-.5a6.2 6.2 0 00-1.2-2l1-1.9a7.8 7.8 0 00-6 0l-1 1.9a6.2 6.2 0 00-2 1.2l-1.9-1a7.8 7.8 0 000 6l1.9 1a6.2 6.2 0 002 1.2l1 1.9a7.8 7.8 0 006 0l-1-1.9a6.2 6.2 0 001.2-2l2.1-.5z" />
      </svg>
    );
  };

  // Enhanced error handling and validation
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [hoveredAction, setHoveredAction] = useState<null | 'capture' | 'video' | 'next' | 'position'>(null);
  const [isSystemReady, setIsSystemReady] = useState(false);

  // Validate system state before operations
  const validateSystemState = (): boolean => {
    const errors: string[] = [];
    
    if (!isConnected) {
      errors.push('Camera not connected');
    }
    
    // Enforce selection: users must choose sample and slide before capture
    if (!sampleInfo?.id) {
      errors.push('No sample selected');
    }
    if (!selectedSlide?.id) {
      errors.push('No slide selected');
    }
    
    if (!captureSession.currentGridPosition) {
      errors.push('No grid position selected');
    }
    
    if (captureSession.currentDepth < 50 || captureSession.currentDepth > 200) {
      errors.push('Invalid depth value');
    }
    
    setValidationErrors(errors);
    return errors.length === 0;
  };

  // Capture control state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isCaptureBusy, setIsCaptureBusy] = useState(false);
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [showCapturePulse, setShowCapturePulse] = useState(false);
  const [captureFormat, setCaptureFormat] = useState<'jpg' | 'png' | 'tiff'>('jpg');
  const capturePrereqsMet = Boolean(sampleInfo?.id && selectedSlide?.id);
  const [imageQuality, setImageQuality] = useState(95);

  // Heartbeat monitoring with guarded recovery and cooldown
  useCameraHeartbeat({
    isPreviewActive,
    stallThresholdMs: 5000,
    cooldownMs: 30000,
    onRecoveryStatus: (status) => setCaptureStatus(status),
  });

  // Drive a subtle capture pulse when status indicates success
  useEffect(() => {
    if (!captureStatus) return;
    const isSuccess = captureStatus.startsWith('✅') || captureStatus.startsWith('📸') || captureStatus.startsWith('🎬');
    if (isSuccess) {
      setShowCapturePulse(true);
      const t = setTimeout(() => setShowCapturePulse(false), 700);
      return () => clearTimeout(t);
    }
  }, [captureStatus]);

  // Check camera connection status on component mount and when page becomes visible
  useEffect(() => {
    cameraStreamManager.fullReset();

    const initCamera = async () => {
      try {
        // First clear any error messages that might be displayed
        setError(null);
        
        // Get the current camera status
        const status = await checkCameraStatus();
        console.log('📋 Camera init - status check:', status);
        
        // Always auto-start preview if camera is connected
        if (status?.isConnected) {
          console.log('📹 Camera connected, auto-starting preview...');
          
          // If preview is already active, just sync state instead of restarting
          if (status.isPreviewActive) {
            console.log('Preview already active, syncing frontend state...');
            setIsPreviewActive(true);
            setIsLoading(false);
            // Mark that stream is already setup to prevent redundant setup
            isStreamAlreadySetup.current = true;
            console.log('✅ Camera preview state synchronized');
          } else {
            // Only start preview if it's not already running
            try {
              const now = Date.now();
              if (now < nextAutoStartAllowedAt.current || isSettingUp.current) {
                return;
              }
              nextAutoStartAllowedAt.current = now + 1200;
              await startPreview();
              // Double check preview status after attempt
              const updatedStatus = await checkCameraStatus();
              console.log('Preview status after auto-start attempt:', updatedStatus?.isPreviewActive);
              
              if (!updatedStatus?.isPreviewActive) {
                console.log('⚠️ Preview still not active after start attempt, retrying...');
                // Allow a short moment for resources to settle, then try once more
                setTimeout(async () => {
                  try {
                    const retryNow = Date.now();
                    if (retryNow < nextAutoStartAllowedAt.current || isSettingUp.current) {
                      return;
                    }
                    nextAutoStartAllowedAt.current = retryNow + 1200;
                    await startPreview();
                  } catch (retryErr) {
                    console.error('Second preview start attempt failed:', retryErr);
                  }
                }, 500);
              }
            } catch (err) {
              console.error('Failed to auto-start preview:', err);
            }
          }
        } else {
          console.log('⚠️ No camera connected, cannot start preview');
          setError('No camera connected. Please connect camera in Settings tab.');
        }
      } catch (err) {
        console.error('Error during camera initialization:', err);
        setError('Error initializing camera. Please try refreshing the page.');
      }
    };
    
    initCamera();

    // Listen for device changes and attempt gentle reconnection
    const handleDeviceChange = async () => {
      try {
        const status = await checkCameraStatus();
        console.log('🔌 devicechange: status', status);
        // If a camera appears and preview is inactive, start it
        if (status?.isConnected && !status.isPreviewActive && !isSettingUp.current) {
          // small debounce to avoid thrashing
          const now = Date.now();
          if (now >= nextAutoStartAllowedAt.current) {
            nextAutoStartAllowedAt.current = now + 1200;
            setTimeout(() => { startPreview(); }, 300);
          }
        }
        // If camera disconnected, reflect state and show message
        if (!status?.isConnected) {
          setIsConnected(false);
          setIsPreviewActive(false);
          setError('Camera disconnected. Please reconnect or choose a device.');
        }
      } catch (e) {
        console.warn('devicechange handler failed:', e);
      }
    };
    try {
      if (navigator?.mediaDevices && 'ondevicechange' in navigator.mediaDevices) {
        navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      }
    } catch (_) {}

    const handleCameraUpdate = (status: any) => {
      console.log('Camera status updated:', status);
      
      // Update component state
      setIsConnected(status.isConnected);
      setCurrentCamera(status.currentCamera);
      setIsPreviewActive(status.isPreviewActive);
      
      // Handle automatic preview start when connected but not active
      if (status.isConnected && !status.isPreviewActive && !isStreamAlreadySetup.current) {
        console.log('📹 Camera connected but preview not active, auto-starting preview...');
        // Use timeout to avoid potential race conditions
        const now = Date.now();
        if (now >= nextAutoStartAllowedAt.current && !isSettingUp.current) {
          nextAutoStartAllowedAt.current = now + 1200;
          setTimeout(async () => {
            try {
              await startPreview();
            } catch (err) {
              console.error('Failed to auto-start preview during status update:', err);
            }
          }, 300);
        }
      }
      
      // Clear error if camera is connected
      if (status.isConnected) {
        setError(null);
      }
    };

    window.electronAPI.onCameraUpdate(handleCameraUpdate);
    
    // Refresh camera state when page becomes visible — lightweight sync only, no auto-start
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkCameraStatus().then((status) => {
          if (status) {
            setIsConnected(status.isConnected);
            setCurrentCamera(status.currentCamera);
            setIsPreviewActive(status.isPreviewActive);
            if (!status.isConnected) setError('Camera disconnected.');
            else setError(null);
          }
        }).catch(() => {});
      }
    };
    
    // Lightweight state sync on window focus — don't run full init (avoids races with heartbeat)
    const handleFocus = () => {
      checkCameraStatus().then((status) => {
        if (status) {
          setIsConnected(status.isConnected);
          setCurrentCamera(status.currentCamera);
          setIsPreviewActive(status.isPreviewActive);
          if (!status.isConnected) setError('Camera disconnected.');
          else setError(null);
        }
      }).catch(() => {});
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.electronAPI.removeAllListeners('camera:update');
      try {
        if (navigator?.mediaDevices && 'ondevicechange' in navigator.mediaDevices) {
          navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
        }
      } catch (_) {}
    };
  }, []);

  // Function to automatically move to the next frame position
  const moveToNextFrame = React.useCallback(() => {
    const gridPositions = [
      'A1', 'A2', 'A3', 'A4', 'A5',
      'B1', 'B2', 'B3', 'B4', 'B5', 
      'C1', 'C2', 'C3', 'C4', 'C5',
      'D1', 'D2', 'D3', 'D4', 'D5',
      'E1', 'E2', 'E3', 'E4', 'E5'
    ];
    
    const currentIndex = gridPositions.indexOf(captureSession.currentGridPosition);
    const nextIndex = (currentIndex + 1) % gridPositions.length;
    const nextPosition = gridPositions[nextIndex];
    
    console.log(`🔄 Moving from ${captureSession.currentGridPosition} to ${nextPosition}`);
    
    setCaptureSession(prev => ({
      ...prev,
      currentGridPosition: nextPosition,
      currentDepth: 50, // Reset to shallow depth for new position
    }));
    clearOrganismTags();
    
    // Show feedback to user
    setCaptureStatus(`➡️ Moved to ${nextPosition}`);
    setTimeout(() => setCaptureStatus(null), 2000);
  }, [captureSession.currentGridPosition]);

  // Load persisted Bacteria preference per slide and apply on slide change
  React.useEffect(() => {
    if (!selectedSlide?.id) return;
    try {
      const flag = window.localStorage.getItem(`dsai.slide.persist.bacteria.${selectedSlide.id}`) === '1';
      setPersistBacteriaAcrossFrames(flag);
      if (flag) {
        const raw = window.localStorage.getItem(`dsai.slide.bacteria.defaults.${selectedSlide.id}`);
        if (raw) {
          const defs = JSON.parse(raw);
          setSelectedOrganisms((prev) => (prev.includes('Bacteria') ? prev : ['Bacteria', ...prev]));
          setOrganismDetails((d) => ({ ...d, Bacteria: defs }));
        }
      }
    } catch (_) {}
  }, [selectedSlide?.id]);

  // Add keyboard shortcuts for quick frame navigation
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Prevent shortcuts when typing in input fields
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      // N key for Next Frame
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        if (isPreviewActive) {
          moveToNextFrame();
        }
      }

      // C key for Capture
      if (event.key === 'c' || event.key === 'C') {
        event.preventDefault();
        if (isPreviewActive) {
          captureCurrentFrame();
        }
      }

      // V key for quick 5s Video
      if (event.key === 'v' || event.key === 'V') {
        event.preventDefault();
        if (isPreviewActive) {
          captureVideo(5);
        }
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [isPreviewActive, moveToNextFrame]);

  // Show subtle shortcut hints when preview activates
  useEffect(() => {
    if (isPreviewActive) {
      setShowShortcutHints(true);
      const t = setTimeout(() => setShowShortcutHints(false), 6000);
      return () => clearTimeout(t);
    }
  }, [isPreviewActive]);

  useEffect(() => {
    if (!isPreviewActive) {
      isStreamAlreadySetup.current = false;
      return;
    }

    if (!isStreamAlreadySetup.current && !isSettingUp.current) {
      console.warn('Preview active but stream not marked as setup; waiting for startPreview orchestration');
    }
  }, [isPreviewActive]);

  useEffect(() => {
    return () => {
      cleanupVideoStream();
      cameraStreamManager.fullReset();
    };
  }, []);
  
      // Monitor connection state to auto-start preview when camera is connected
  // TEMPORARILY DISABLED - This was causing stop/restart cycles
  /*
  useEffect(() => {
    if (isConnected && !isPreviewActive) {
      console.log('📹 Connection state monitor: Camera connected but preview not active, starting preview...');
      // Small delay to avoid race conditions
      const timer = setTimeout(async () => {
        try {
          await startPreview();
        } catch (err) {
          console.error('Failed to auto-start preview from connection monitor:', err);
        }
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [isConnected, isPreviewActive]);
  */
  
  // TEMPORARILY DISABLED: Heartbeat recovery was causing restart cycles  
  // Add camera heartbeat check to detect if frames stop being received
  /*
  useEffect(() => {
    if (!isPreviewActive) return;
    
    let lastFrameTimestamp = Date.now();
    let frameCount = 0;
    let noFrameAlert = false;
    
    // Create a listener to track when frames are received
    const frameHeartbeatListener = (_event: any, _frameData: any) => {
      lastFrameTimestamp = Date.now();
      frameCount++;
      
      // Reset alert state if we're getting frames again
      if (noFrameAlert && frameCount % 10 === 0) {
        noFrameAlert = false;
        console.log(`✅ Camera frames resuming, received ${frameCount} frames`);
      }
    };
    
    // Register heartbeat listener
    window.electronAPI.onCameraFrame(frameHeartbeatListener);
    
    // Check every 5 seconds if frames have stopped
    const heartbeatInterval = setInterval(() => {
      const now = Date.now();
      // If no frames received for 5 seconds
      if (now - lastFrameTimestamp > 5000 && isPreviewActive) {
        if (!noFrameAlert) {
          console.warn(`❌ No camera frames received for 5+ seconds! Last frame: ${new Date(lastFrameTimestamp).toISOString()}`);
          
          // Try to diagnose the issue
          checkCameraStatus().then(status => {
            console.log('Camera heartbeat check - status:', status);
            
            // If camera is still connected, try to recover
            if (status?.isConnected && status?.isPreviewActive) {
              console.log('Camera still reports as connected and active, trying to revive frame stream...');
              
              // Force a camera status event to trigger reconnection
              // Attempt to restart the camera preview
              try {
                console.log('Trying to restart preview...');
                console.log('🔍 HEARTBEAT RECOVERY: Calling stopCameraPreview from heartbeat check');
                console.trace('Stack trace for heartbeat stop:');
                // First stop the current preview
                window.electronAPI.stopCameraPreview().then(() => {
                  // Wait a bit, then start it again
                  setTimeout(() => {
                    console.log('🔍 HEARTBEAT RECOVERY: Calling startCameraPreview after heartbeat stop');
                    window.electronAPI.startCameraPreview();
                  }, 1000);
                });
              } catch (err) {
                console.error('Error during camera recovery attempt:', err);
              }
            }
          });
          
          noFrameAlert = true;
        }
      }
    }, 5000);
    
    // Clean up when component unmounts
    return () => {
      clearInterval(heartbeatInterval);
      // Use removeAllListeners with the specific event name
      window.electronAPI.removeAllListeners('camera:frame-data');
    };
  }, [isPreviewActive]);
  */
  
  const setupVideoStream = async () => {
    try {
      console.log('🚀 Setting up video stream...');
      const videoElement = document.getElementById('camera-preview') as HTMLVideoElement | null;
      if (!videoElement) {
        console.error('Video element not found');
        setCaptureStatus('❌ Video element not found');
        return;
      }
      
      const streamInfo = await window.electronAPI.getCameraStreamInfo();
      setDebugStreamInfo(streamInfo);
      console.log('Got stream info from main process:', streamInfo);
      console.log('Video element found:', !!videoElement);
      
      if (streamInfo?.useWebAPI) {
        const stream = await window.electronAPI.getCameraStream();
        if (stream) {
          videoElement.srcObject = stream;
          videoElement.play();
          console.log('🎥 USB camera stream set up using Web API');
          // Ensure React renders the video element
          setCameraContentType('video');
        } else {
          throw new Error('Failed to get camera stream');
        }
      } else if (streamInfo?.type === 'native_capture' || streamInfo?.type === 'ffmpeg_capture' || streamInfo?.type === 'opencv_capture') {
        const stream = await window.electronAPI.getCameraStream();
        if (stream) {
          videoElement.srcObject = stream;
          videoElement.play();
          console.log(`🎥 Setting up ${streamInfo?.captureMethod || 'unknown'} stream for USB camera`);
          // Render the video element for native/alt capture too
          setCameraContentType('video');
        } else {
          throw new Error('Failed to get camera stream');
        }
      } else if (streamInfo?.type === 'toupcam_sdk') {
        console.log('🚀 Setting up ToupCam SDK live stream...');
        setupToupCamSDKStream(streamInfo);
      } else {
        console.log('Handling stream type:', streamInfo?.type);
        throw new Error('Unsupported stream type');
      }
    } catch (error) {
      console.error('❌ Failed to setup video stream:', error);
      setCaptureStatus(`❌ Failed to setup stream: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const cleanupVideoStream = () => {
    // Centralized DOM cleanup
    cameraStreamManager.cleanupAllPreviewElements();
    // Scoped handler cleanup
    try {
      if (toupCamFrameHandlerRef.current) {
        cameraStreamManager.unregisterFrameHandler(toupCamFrameHandlerRef.current);
        toupCamFrameHandlerRef.current = null;
      }
    } catch (_) {}
  };

  // Enhanced quick slide creation with validation
  const createQuickSlide = async () => {
    if (!sampleInfo) {
      setError('No sample selected. Please select a sample first.');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      // Validate sample exists and is accessible
      const sample = await window.electronAPI.getSample(sampleInfo.id);
      if (!sample) {
        throw new Error('Sample not found or inaccessible');
      }
      
      const newSlide = await window.electronAPI.createSlide({
        sample_id: sampleInfo.id,  // Use sample_id (underscore) not sampleId (camelCase)
        name: `Slide ${availableSlides.length + 1}`,  // Provide required name field
        slide_number: (availableSlides.length + 1),  // Use slide_number (underscore) not slideNumber (camelCase)
        description: `Auto-created slide ${availableSlides.length + 1}`
      });

      // Add to available slides and select it
      setAvailableSlides(prev => [...prev, newSlide]);
      setSelectedSlide(newSlide);
      setShowSlideSelector(false);
      
      // Update capture session
      setCaptureSession(prev => ({
        ...prev,
        isActive: true,
        slideId: newSlide.id,
        sampleId: sampleInfo.id
      }));
      
      console.log('✅ Quick slide created:', newSlide);
      setCaptureStatus(`✅ Created slide ${newSlide.slide_number}`);
    } catch (error) {
      console.error('❌ Failed to create quick slide:', error);
      setError(`Failed to create slide: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Quick position change function
  const changeGridPosition = (newPosition: string) => {
    setCaptureSession(prev => ({
      ...prev,
      currentGridPosition: newPosition,
              currentDepth: 50, // Reset depth for new position
    }));
    setShowPositionSelector(false);
  };

  // Quick depth change function
  const changeDepth = (newDepth: number) => {
    setCaptureSession(prev => ({
      ...prev,
      currentDepth: newDepth,
    }));
    setShowDepthInput(false);
  };

  // Enhanced capture current frame function with robust file naming
  const captureCurrentFrame = async (): Promise<boolean> => {
    // Validate system state before capture
    if (!validateSystemState()) {
      setError(`System validation failed: ${validationErrors.join(', ')}`);
      return false;
    }

    // Prevent multiple captures if already in progress
    if (isCaptureBusy) {
      console.log('⚠️ Frame capture already in progress, ignoring click');
      return false;
    }

    try {
      setIsCaptureBusy(true);
      setError(null);
      setCaptureStatus('🎯 Capturing frame...');

      const isUuid = (value?: string | null) =>
        Boolean(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value as string);
      
      // Require selected sample and slide before proceeding
      if (!sampleInfo?.id || !selectedSlide?.id || !isUuid(sampleInfo.id) || !isUuid(selectedSlide.id)) {
        const reason = !sampleInfo?.id || !selectedSlide?.id
          ? 'Please select a sample and a slide before capturing.'
          : 'Selected sample/slide is invalid for cloud sync. Please create/select a valid sample and slide.';
        setError(reason);
        setCaptureStatus(null);
        // Open selection modals to guide the user
        setContextSampleId(sampleInfo?.id || '');
        setContextSlides(availableSlides);
        setContextSlideId(selectedSlide?.id || '');
        setIsContextConfigOpen(true);
        return false;
      }
      const currentSample = sampleInfo;
      const currentSlide = selectedSlide;
      const selectedOrganismsSnapshot = [...selectedOrganisms];
      const organismDetailsSnapshot = { ...organismDetails };
      
      const gridPosition = captureSession.currentGridPosition;
      const depth = captureSession.currentDepth;
      const frameKey = `${gridPosition},${depth}`;
      
      console.log('🎯 [FRAME] Starting capture:', {
        sample: currentSample?.name,
        slide: currentSlide?.slide_number,
        position: gridPosition,
        depth: depth,
        timestamp: new Date().toISOString()
      });
      
      // Capture image with enhanced metadata for proper filename generation
      const capture = await window.electronAPI.captureImage({
        metadata: {
          sampleId: currentSample.id,
          sampleName: currentSample?.name || currentSample.id, // Add sample name for user-friendly filenames
          slideId: currentSlide.id,
          slideNumber: currentSlide?.slide_number || 1, // Pass slide number for directory naming
          slideDescription: currentSlide?.description || 'unknown', // Add slide description for user-friendly directory names
          gridPosition: gridPosition,
          depthLevel: depth,
          mediaNumber: await getNextMediaNumber(currentSample.id, currentSlide.id, gridPosition, depth),
          userId: authUserId, // Resolved from auth system
          organisms: selectedOrganisms,
          organismDetails: Object.fromEntries(
            selectedOrganisms.map((org) => [org, organismDetails[org] || getDefaultOrganismDetails(org)])
          ),
        }
      });
      
      // The camera service now handles everything:
      // 1. Enhanced filename generation (DSAI_timestamp_sampleId_slideId_gridPosition_depth.ext)
      // 2. File saving with proper naming
      // 3. Database record creation for grid position population
      
      // Extract filename from filePath for UI display
      const capturedFilename = capture.filePath ? capture.filePath.split('/').pop() || 'unknown' : 'unknown';
      
      // Mark as captured and update session
      setCaptureSession(prev => ({
        ...prev,
        capturedFrames: new Set([...prev.capturedFrames, frameKey]),
        capturedPositions: new Set([...prev.capturedPositions, gridPosition]),
      }));
      // Check completion status after updating captured positions
      try {
        const allPositions = getAllGridPositions();
        const captured = new Set<string>([...captureSession.capturedPositions, gridPosition]);
        const allCovered = allPositions.every(pos => captured.has(pos));
        if (allCovered) {
          try {
            if (selectedSlide?.id) {
              window.localStorage.setItem(`dsai.slide.status.${selectedSlide.id}`, 'completed');
              setCaptureStatus('✅ Slide analysis completed via grid coverage');
              setTimeout(() => setCaptureStatus(null), 3000);
            }
          } catch (_) {}
        } else {
          if (selectedSlide?.id) {
            try { window.localStorage.setItem(`dsai.slide.status.${selectedSlide.id}`, 'in_progress'); } catch (_) {}
          }
        }
      } catch (e) {
        console.warn('Grid completion check failed:', e);
      }
      
      console.log('✅ Frame captured successfully:', { 
        gridPosition, 
        depth, 
        filePath: capture.filePath,
        filename: capturedFilename,
        fileSize: capture.fileSize || 'unknown'
      });
      
      setCaptureStatus(`✅ Captured ${gridPosition} at depth ${depth}μm - ${capturedFilename}`);
      
      // Clear any previous errors
      setError(null);

      // Reset organism selections and details immediately so UI is ready for the next frame
      setSelectedOrganisms([]);
      setOrganismDetails({});

      // Persist metadata asynchronously (do not block Next Frame responsiveness)
      void persistPostCaptureMetadata(capture.filePath, 'Auto-upserted from capture flow', {
        sampleId: currentSample?.id,
        slideId: currentSlide?.id,
        gridPosition,
        selectedOrganisms: selectedOrganismsSnapshot,
        organismDetails: organismDetailsSnapshot,
      });

      return true;
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      console.error('❌ Frame capture failed:', err);
      setError(`Capture failed: ${errorMessage}`);
      setCaptureStatus('❌ Capture failed');
      return false;
    } finally {
      setIsCaptureBusy(false);
    }
  };

  // Helper function to get next media number for a position/depth
  const getNextMediaNumber = async (sampleId: string, slideId: string, gridPosition: string, depth: number): Promise<number> => {
    try {
      // Get existing media for this position/depth
      const existingMedia = await window.electronAPI.getMediaForGridPosition(sampleId, slideId, gridPosition);
      
      // Filter by depth and count
      const depthMedia = existingMedia.filter(media => media.depthLevel === depth);
      
      // Return next number (1-based)
      return depthMedia.length + 1;
    } catch (error) {
      console.warn('Could not determine media number, using 1:', error);
      return 1;
    }
  };

  // Helper: persist organism annotations and microscope settings after any capture
  const persistPostCaptureMetadata = async (
    filePath: string,
    note: string,
    overrides?: {
      sampleId?: string;
      slideId?: string;
      gridPosition?: string;
      selectedOrganisms?: string[];
      organismDetails?: Record<string, any>;
    }
  ) => {
    try {
      const sampleId = overrides?.sampleId || sampleInfo?.id || 'unknown';
      const slideId = overrides?.slideId || selectedSlide?.id || 'unknown';
      const gridPosition = overrides?.gridPosition || captureSession.currentGridPosition || 'unknown';
      const localSelectedOrganisms = overrides?.selectedOrganisms || selectedOrganisms;
      const localOrganismDetails = overrides?.organismDetails || organismDetails;
      const mediaRows = await window.electronAPI.getMediaForGridPosition(sampleId, slideId, gridPosition);
      const matchedMedia = (mediaRows || []).find((m: any) => m.filePath === filePath) || mediaRows[mediaRows.length - 1];
      if (matchedMedia?.id) {
        for (const orgName of localSelectedOrganisms) {
          const details = localOrganismDetails[orgName];
          try {
            if (orgName === 'Fungi' && details?.instances?.length) {
              for (const inst of details.instances) {
                await window.electronAPI.createOrganismAnnotation({
                  media_id: matchedMedia.id,
                  taxon_id: orgName,
                  name: orgName,
                  confidence: 0.5,
                  tags: [
                    'user-selected',
                    ...(inst.diameterUm ? [`fungi:diameter=${inst.diameterUm}um`] : []),
                    ...(inst.lengthUm ? [`fungi:length=${inst.lengthUm}um`] : []),
                    ...(inst.colorless ? ['fungi:colorless'] : inst.color ? [`fungi:color=${String(inst.color).toLowerCase()}`] : []),
                    ...(inst.septate ? ['fungi:septate'] : [])
                  ]
                });
              }
              await window.electronAPI.createOrganismAnnotation({
                media_id: matchedMedia.id,
                taxon_id: orgName,
                name: orgName,
                confidence: 0.5,
                tags: generateOrganismTags(orgName, details)
              });
            } else if (orgName === 'Amoebae' && details?.instances?.length) {
              for (const inst of details.instances) {
                await window.electronAPI.createOrganismAnnotation({
                  media_id: matchedMedia.id,
                  taxon_id: orgName,
                  name: orgName,
                  confidence: 0.5,
                  tags: ['user-selected', ...(inst.type ? [`amoebae:${String(inst.type).toLowerCase()}`] : [])]
                });
              }
              await window.electronAPI.createOrganismAnnotation({
                media_id: matchedMedia.id,
                taxon_id: orgName,
                name: orgName,
                confidence: 0.5,
                tags: generateOrganismTags(orgName, details)
              });
            } else {
              await window.electronAPI.createOrganismAnnotation({
                media_id: matchedMedia.id,
                taxon_id: orgName,
                name: orgName,
                confidence: 0.5,
                tags: generateOrganismTags(orgName, details)
              });
            }
          } catch (orgErr) {
            console.warn('⚠️ Failed to create organism annotation (post-capture):', orgErr);
          }
        }
        try {
          await window.electronAPI.upsertMicroscopeSettings({
            media_id: matchedMedia.id,
            notes: note,
            total_mag: parseTotalMagnitude(slideSettings?.totalMagnification),
            objective: slideSettings?.objective,
            camera_model: slideSettings?.cameraResolution,
          });
        } catch (micErr) {
          console.warn('⚠️ Failed to upsert microscope settings (post-capture):', micErr);
        }
      } else {
        console.warn('⚠️ Could not resolve media ID for metadata persistence (post-capture)');
      }
    } catch (metaErr) {
      console.warn('⚠️ Post-capture metadata persistence failed:', metaErr);
    }
  };

  const captureAndMoveToNextFrame = async () => {
    const captureSucceeded = await captureCurrentFrame();
    if (captureSucceeded) {
      moveToNextFrame();
    }
  };

  // Duplicate changeDepth function removed - using the one above

  // Duplicate captureCurrentFrame function removed - using the enhanced version above

  const setupToupCamSDKStream = async (streamInfo: any) => {
    const startTime = Date.now();
    
    try {
      console.log('🚀 Setting up ToupCam SDK live stream...');
      
      // Switch to canvas mode - React will render the canvas element
      setCameraContentType('canvas');
      
      // Wait for React to render the canvas element
      await new Promise<void>((resolve) => {
        const checkCanvas = () => {
          if (canvasElementRef.current) {
            resolve();
          } else {
            setTimeout(checkCanvas, 10);
          }
        };
        checkCanvas();
      });

      const canvas = canvasElementRef.current;
      if (!canvas) {
        console.log('🔍 DEBUG_EXP_FRONTEND: FAILURE - Canvas element not available after React render');
        throw new Error('Canvas element not available after React render');
      }

      console.log('[DEBUG] Canvas element available from React ref');

      const getDynamicPreviewSize = () => {
        const container = cameraContainerRef.current;
        const containerWidth = container?.clientWidth || 800;
        const containerHeight = container?.clientHeight || 600;

        // Maintain 4:3 while fitting container bounds
        let width = Math.max(480, Math.floor(containerWidth));
        let height = Math.floor((width * 3) / 4);
        if (height > containerHeight && containerHeight > 0) {
          height = Math.max(360, Math.floor(containerHeight));
          width = Math.floor((height * 4) / 3);
        }

        return { width, height };
      };
      
      // Preview resolution: initialize from current container bounds
      const { width: previewWidth, height: previewHeight } = getDynamicPreviewSize();
      cameraStreamManager.prepareCanvasConnectingMessage(canvas, previewWidth, previewHeight);
      console.log('Initial waiting message drawn on canvas');
      console.log('📋 Canvas prepared successfully');

      // Centralized canvas frame handler from stream manager
      const frameHandler = cameraStreamManager.createCanvasFrameHandler(canvas, {
        previewWidth,
        previewHeight,
        getPreviewSize: getDynamicPreviewSize,
        getMinIntervalMs: () => {
          const fps = Math.max(10, Math.min(30, Number(previewFps) || 12));
          return Math.floor(1000 / fps);
        },
        logIntervalMs: 2000,
        getPaused: () => isPreviewPaused,
      });

      try {
        console.log('Setting up frame callback...');
        const cameraStatus = await window.electronAPI.getCameraStatus();
        if (!cameraStatus?.isConnected) {
          throw new Error('Camera disconnected before callback registration');
        }
        await cameraStreamManager.ensureFrameCallback('camera-preview');
        await cameraStreamManager.ensureFrameListener();
        cameraStreamManager.registerFrameHandler(frameHandler);
        toupCamFrameHandlerRef.current = frameHandler;
        console.log('🎯 CAMERA SETUP SUCCESS: Frame callback and handler registered at', new Date().toISOString());

        // Liveness probe: if no frames arrive shortly, rebind callback/listener once
        let probeCount = 0;
        const probeHandler = (_event: any, _frameData: any) => { probeCount++; };
        cameraStreamManager.registerFrameHandler(probeHandler);
        setTimeout(async () => {
          try {
            cameraStreamManager.unregisterFrameHandler(probeHandler);
          } catch (_) {}
          if (probeCount === 0) {
            console.warn('⚠️ No frames observed after setup; rebinding callback/listener');
            try {
              await cameraStreamManager.ensureFrameCallback('camera-preview');
              await cameraStreamManager.ensureFrameListener();
              console.log('✅ Rebinding completed');
            } catch (rebindErr) {
              console.warn('⚠️ Rebinding failed:', rebindErr);
            }
          }
        }, 2000);
      } catch (callbackErr) {
        console.error('Error setting up frame callback:', callbackErr);
      }

      console.log('📹 Camera preview started');
    } catch (error) {
      console.error('❌ Error setting up ToupCam SDK stream:', error);
      
      // Set error state - React will handle the UI display
      setError(`Camera setup failed: ${(error as Error).message || 'Unknown error occurred'}`);
      
      throw error;
    }
  };

  const checkCameraStatus = async () => {
    try {
      const status = await window.electronAPI.getCameraStatus();
      
      // Update local state to match camera service state
      setIsConnected(status.isConnected);
      setCurrentCamera(status.currentCamera);
      setIsPreviewActive(status.isPreviewActive);
      
      // Clear error message if camera is connected
      if (status.isConnected) {
        setError(null);
      }
      
      console.log('Camera status:', status);
      
      // If we're in a disconnected state with previous camera info,
      // show proper error message
      if (!status.isConnected && currentCamera) {
        setError('Camera disconnected. Please reconnect in Settings tab.');
      }
      
      return status;
    } catch (err) {
      console.error('Error checking camera status:', err);
      setError('Error communicating with camera service.');
      return null;
    }
  };

  

  // Check if we have a sample context from navigation
  useEffect(() => {
    const location = window.location;
    const urlParams = new URLSearchParams(location.search);
    const sampleId = urlParams.get('sampleId');
    const slideId = urlParams.get('slideId');
    const gridPosition = urlParams.get('gridPosition');
    
    if (sampleId) {
      console.log('Camera opened with sample context:', sampleId);
      loadSampleContext(sampleId, slideId, gridPosition);
      // Persist last camera context for smooth return after Settings
      try {
        window.localStorage.setItem('dsai.camera.lastContext', JSON.stringify({ sampleId, slideId, gridPosition }));
      } catch (_) {}
    } else {
      // Fallback: attempt to restore last camera context
      try {
        const raw = window.localStorage.getItem('dsai.camera.lastContext');
        if (raw) {
          const ctx = JSON.parse(raw);
          if (ctx?.sampleId) {
            loadSampleContext(ctx.sampleId, ctx.slideId || null, ctx.gridPosition || null);
            console.log('🔁 Restored last camera context');
          }
        }
      } catch (restoreErr) {
        console.warn('⚠️ Failed to restore last camera context:', restoreErr);
      }
    }

    const loadAllSamples = async () => {
      const samples = await window.electronAPI.getSamples(authUserId);
      setAllSamples(samples.map(s => ({ id: s.id, name: s.name })));
    };
    loadAllSamples();
  }, []);

  const loadSampleContext = async (sampleId: string | undefined, slideId: string | null, gridPosition: string | null) => {
    if (!sampleId) return;

    try {
      // Load sample info
      const sample = await window.electronAPI.getSample(sampleId);
      setSampleInfo(sample);
      
      // Load available slides
      const slides = await window.electronAPI.getSlides(sampleId);
      setAvailableSlides(slides);
      
      // Set up capture session
      setCaptureSession(prev => ({
        ...prev,
        sampleId,
        slideId: slideId || (slides.length > 0 ? slides[0].id : undefined),
        currentGridPosition: gridPosition || 'A1',
        isActive: true,
      }));

      // Persist last camera context whenever we set/refresh it
      try {
        window.localStorage.setItem('dsai.camera.lastContext', JSON.stringify({ sampleId, slideId: slideId || (slides[0]?.id || null), gridPosition: gridPosition || 'A1' }));
      } catch (_) {}
      
      // Select the specified slide or first available
      if (slideId) {
        const slide = slides.find(s => s.id === slideId);
        setSelectedSlide(slide);
        await loadSlideSettings(slideId);
      } else if (slides.length > 0) {
        setSelectedSlide(slides[0]);
        await loadSlideSettings(slides[0].id);
      }
      
      console.log('Sample context loaded:', { sample, slides });
    } catch (err) {
      console.error('Error loading sample context:', err);
    }
  };

  const startPreview = async () => {
    // CRITICAL: Prevent multiple simultaneous preview setups
    if (isSettingUp.current) {
      console.log('Preview setup already in progress, skipping duplicate call');
      return;
    }
    
    // Also check if preview is already active
    if (isPreviewActive) {
      console.log('Preview already active, skipping duplicate call');
      return;
    }
    
    isSettingUp.current = true;
    
    try {
      console.log('Starting preview - current connection state:', isConnected);
      
      // First make sure any existing video/canvas elements are cleaned up
      cleanupVideoStream();
    
      // Re-check camera status to ensure we have the latest connection state
      const status = await checkCameraStatus();
      console.log('Confirmed camera status before starting preview:', status);
      
      // Update our state based on the latest status
      if (status) {
        setIsConnected(status.isConnected);
        setCurrentCamera(status.currentCamera);
      }
      
      // If camera is not connected, show error and return
      if (!status?.isConnected) {
        console.log('Cannot start preview - confirmed no camera connected');
        setError('No camera connected. Please configure camera in Settings.');
        return;
      }

      const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));
      const maxRetries = 4;
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
          setIsLoading(true);
          setError(null);
          
          await cameraStreamManager.startPreview();
          
          console.log('Preview started in main process, now setting up video stream... (attempt', attempt, ')');
        
        // Use the existing React-rendered video element
        try {
          // Get stream info first
          const streamInfo = await window.electronAPI.getCameraStreamInfo();
          setDebugStreamInfo(streamInfo);
          console.log('Got stream info from main process:', streamInfo);
          
          // Find the React-managed video element
          const videoElement = document.getElementById('camera-preview') as HTMLVideoElement | null;
          
          console.log('Video element available for streaming:', !!videoElement);
          
          // If the React video element is missing, bail out gracefully
          if (!videoElement && streamInfo?.type !== 'toupcam_sdk' && streamInfo?.type !== 'ToupCamDriver' && streamInfo?.captureMethod !== 'native_sdk') {
            throw new Error('Video element not available');
          }
          
          // Now proceed with the video element we have, honoring engine preference with graceful fallback
          const tryWebApi = async () => {
            if (!videoElement) throw new Error('Video element not available for WebAPI');
            // The main process native driver may already hold the camera.
            // Stop the main-process preview so WebAPI can claim the device.
            await window.electronAPI.stopCameraPreview();
            await new Promise(r => setTimeout(r, 300)); // let driver release
            console.log('Attempting to get real camera stream via Web API...');
            try {
              await setupRealCameraStream(videoElement!, streamInfo);
            } catch (webApiErr) {
              // If WebAPI fails, restart the main-process preview for retry by other engines
              try { await window.electronAPI.startCameraPreview(); } catch {}
              throw webApiErr;
            }
          };
          const tryNative = async () => {
            if (!videoElement) throw new Error('Video element not available for Native');
            console.log(`🎥 Setting up ${streamInfo.captureMethod} stream for USB camera`);
            await setupNativeCaptureStream(videoElement!, streamInfo);
          };
          const trySdk = async () => {
            console.log('🚀 Setting up ToupCam SDK live stream...');
            await setupToupCamSDKStream(streamInfo);
          };

          const engines: Array<'sdk'|'native'|'webapi'> = (() => {
            if (enginePreference === 'sdk') return ['sdk','native','webapi'];
            if (enginePreference === 'native') return ['native','sdk','webapi'];
            if (enginePreference === 'webapi') return ['webapi','native','sdk'];
            // auto: prioritize based on reported stream type
            const base: Array<'sdk'|'native'|'webapi'> = [];
            if (streamInfo?.type === 'toupcam_sdk' || streamInfo?.type === 'ToupCamDriver') base.push('sdk');
            if (streamInfo?.type === 'native_capture' || streamInfo?.type === 'ffmpeg_capture' || streamInfo?.type === 'opencv_capture') base.push('native');
            if (streamInfo?.useWebAPI) base.push('webapi');
            // If SDK type, don't fall back to getUserMedia — ToupCam is not a UVC device
            if (streamInfo?.type === 'toupcam_sdk' || streamInfo?.type === 'ToupCamDriver') {
              return base.length ? base : ['sdk'];
            }
            return base.length ? base : ['sdk','native','webapi'];
          })();

          let setupDone = false;
          for (const eng of engines) {
            try {
              if (eng === 'webapi') await tryWebApi();
              else if (eng === 'native') await tryNative();
              else await trySdk();
              setupDone = true;
              break;
            } catch (e) {
              console.warn(`Engine ${eng} failed:`, e);
              continue;
            }
          }

          if (!setupDone) {
            // Fallbacks
            if (videoElement) {
              console.log('Fallback to mock stream');
              createMockStream(videoElement);
            } else {
              console.error('Cannot create mock stream - no video element available');
            }
          }
          setIsPreviewActive(true);
          isStreamAlreadySetup.current = true;
          // If we got here, setup succeeded
          break;
        } catch (streamError) {
          console.error('Camera stream setup attempt failed:', streamError);
          if (attempt < maxRetries) {
            const base = 400; // base delay
            const delay = base * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 200);
            console.log(`Retrying preview setup in ${delay}ms (attempt ${attempt + 1}/${maxRetries})`);
            await sleep(delay);
            continue;
          }
          // Last-ditch attempt to create mock stream
          try {
            const videoElement = document.getElementById('camera-preview') as HTMLVideoElement;
            if (videoElement) {
              console.log('Trying mock stream after final setup error');
              createMockStream(videoElement);
            }
          } catch (mockError) {
            console.error('Mock stream creation also failed:', mockError);
          }
        }
      }
      console.log('Camera preview started');

      // Ensure frame callback + listener are registered for SDK canvas
      try {
        await cameraStreamManager.ensureFrameCallback('camera-preview');
        await cameraStreamManager.ensureFrameListener();
        console.log('✅ Verified frame callback + listener registered');
      } catch (cbErr) {
        console.warn('⚠️ Frame callback verification failed:', cbErr);
      }
    } catch (err) {
      console.error('Error starting preview:', err);
      setError('Failed to start camera preview');
      setIsPreviewActive(false);
      isStreamAlreadySetup.current = false; // Reset stream setup flag
    } finally {
      setIsLoading(false);
      isSettingUp.current = false; // Always reset the setup flag
    }
  };

  const stopPreview = async () => {
    console.log('[DEBUG] stopPreview called');
    try {
      setIsLoading(true);
      setError(null);
      
      // Stop native capture interval if running
      if (nativeCaptureInterval) {
        clearInterval(nativeCaptureInterval);
        setNativeCaptureInterval(null);
        console.log('🛑 Stopped native capture polling');
      }
      
      // Stop the video stream first
      const videoElement = document.getElementById('camera-preview') as HTMLVideoElement;
      const imgElement = document.getElementById('camera-preview-img') as HTMLImageElement;
      
      if (videoElement && videoElement.srcObject) {
        const stream = videoElement.srcObject as MediaStream;
        // Stop all tracks to properly release the camera
        stream.getTracks().forEach(track => {
          track.stop();
          console.log('🛑 Stopped camera track:', track.label);
        });
        videoElement.srcObject = null;
      }
      
      if (imgElement) {
        imgElement.src = '';
        console.log('🛑 Cleared native capture image');
      }
      
      // Clean up ToupCam SDK canvas and listeners
      try {
        if (toupCamFrameHandlerRef.current) {
          cameraStreamManager.unregisterFrameHandler(toupCamFrameHandlerRef.current);
          toupCamFrameHandlerRef.current = null;
        }
      } catch (e) {
        // ignore
      }
      const canvas = document.getElementById('toupcam-canvas') as HTMLCanvasElement | null;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Do not remove the canvas DOM element; let React handle unmount
        console.log('🧹 Cleared ToupCam SDK canvas');
      }
      // Ensure React switches away from canvas
      setCameraContentType('placeholder');
      cameraStreamManager.detachAggregator();
      
      console.log('🔍 STOP PREVIEW: Calling stopCameraPreview from stopPreview function');
      console.trace('Stack trace for manual stop:');
      await cameraStreamManager.stopPreview();
      setIsPreviewActive(false);
      isStreamAlreadySetup.current = false; // Reset stream setup flag
      
      console.log('Camera preview stopped');
    } catch (err) {
      setError('Failed to stop camera preview');
      console.error('Error stopping preview:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const setupRealCameraStream = async (videoElement: HTMLVideoElement, streamInfo: any) => {
    try {
      console.log('🎥 Setting up real camera stream for:', streamInfo.cameraName);
      
      // First, try to get all available video input devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter(device => device.kind === 'videoinput');
      
      console.log('📹 Available video input devices:', videoInputs.map(d => ({ 
        deviceId: d.deviceId, 
        label: d.label || 'Unknown Camera',
        groupId: d.groupId
      })));
      
      // Try to find a camera that matches our expected camera
      let targetDevice: MediaDeviceInfo | null = null;

      // 1) Prefer the persisted preferred deviceId if available
      let preferredId: string | null = null;
      let preferredLabel: string | null = null;
      try {
        preferredId = window.localStorage.getItem('dsai.camera.preferredDeviceId');
        preferredLabel = window.localStorage.getItem('dsai.camera.preferredLabel');
      } catch (_) {}
      if (preferredId) {
        targetDevice = videoInputs.find(d => d.deviceId === preferredId) || null;
        if (targetDevice) {
          console.log('🎯 Using preferred deviceId from storage:', preferredId);
        }
      }
      
      // 2) If not found, try label matching (including persisted preferredLabel)
      if (!targetDevice) {
        const labelMatcher = (lbl: string) => (
          lbl.toLowerCase().includes('omax') ||
          lbl.toLowerCase().includes('microscope') ||
          lbl.toLowerCase().includes('nikon') ||
          (streamInfo.cameraName && lbl.toLowerCase().includes(streamInfo.cameraName.toLowerCase())) ||
          (preferredLabel ? lbl.toLowerCase() === preferredLabel.toLowerCase() : false)
        );
        targetDevice = videoInputs.find(device => device.label && labelMatcher(device.label)) || null;
      }
      
      // If no specific camera found, try the first external camera (not built-in)
      if (!targetDevice) {
        targetDevice = videoInputs.find(device => 
          device.label && !device.label.toLowerCase().includes('facetime') && 
          !device.label.toLowerCase().includes('built-in')
        ) || null;
      }
      
      // If still no camera, use the first available camera
      if (!targetDevice && videoInputs.length > 0) {
        targetDevice = videoInputs[0];
      }
      
      if (!targetDevice) {
        throw new Error('No video input devices found');
      }
      
      console.log('🎯 Selected camera device:', {
        deviceId: targetDevice.deviceId,
        label: targetDevice.label || 'Unknown Camera'
      });

      // Persist preferred device for future exact matching
      try {
        window.localStorage.setItem('dsai.camera.preferredDeviceId', targetDevice.deviceId);
        if (targetDevice.label) window.localStorage.setItem('dsai.camera.preferredLabel', targetDevice.label);
      } catch (_) {}
      
      // Configure video constraints for high quality microscope capture
      const constraints = {
        video: {
          deviceId: targetDevice.deviceId ? { exact: targetDevice.deviceId } : undefined,
          width: { ideal: 1920, min: 640 },
          height: { ideal: 1080, min: 480 },
          frameRate: { ideal: 30, min: 15 },
          facingMode: undefined // Don't specify facing mode for external cameras
        },
        audio: false // We don't need audio for microscope cameras
      };
      
      console.log('📋 Requesting camera stream with constraints:', constraints);
      
      // Request the camera stream
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      console.log('✅ Successfully obtained camera stream:', {
        id: stream.id,
        active: stream.active,
        tracks: stream.getVideoTracks().map(track => ({
          id: track.id,
          label: track.label,
          kind: track.kind,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
          settings: track.getSettings ? track.getSettings() : 'N/A'
        }))
      });
      
      // Set the stream to the video element
      videoElement.srcObject = stream;

      // Persist final track label if available
      try {
        const track = stream.getVideoTracks()[0];
        const label = track?.label;
        if (label) window.localStorage.setItem('dsai.camera.preferredLabel', label);
      } catch (_) {}
      
      // Wait for the video to load and start playing
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Video failed to load within 10 seconds'));
        }, 10000);
        
        videoElement.onloadedmetadata = () => {
          clearTimeout(timeout);
          videoElement.play()
            .then(resolve)
            .catch(reject);
        };
        
        videoElement.onerror = (error) => {
          clearTimeout(timeout);
          reject(new Error(`Video error: ${error}`));
        };
      });
      
      console.log('🎬 Real camera stream is now playing!');
      // Ensure React renders the video element
      setCameraContentType('video');
      
    } catch (error) {
      console.error('❌ Failed to setup real camera stream:', error);
      
      // Provide helpful error messages
      const err = error as { name?: string };
      if (err.name === 'NotFoundError') {
        console.error('No camera devices found. Please ensure your microscope camera is connected.');
      } else if (err.name === 'NotAllowedError') {
        console.error('Camera access denied. Please grant camera permissions in macOS System Preferences.');
      } else if (err.name === 'OverconstrainedError') {
        console.error('Camera constraints could not be satisfied. Falling back to default settings.');
        // Try again with less strict constraints
        try {
          const fallbackConstraints = { video: true, audio: false };
          const stream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
          videoElement.srcObject = stream;
          await videoElement.play();
          console.log('✅ Fallback camera stream is now playing!');
          return;
        } catch (fallbackError) {
          console.error('❌ Fallback camera stream also failed:', fallbackError);
        }
      }
      
      // Fall back to mock stream if real camera fails
      console.log('🔄 Falling back to mock stream...');
      createMockStream(videoElement);
    }
  };

  // State for native capture stream
  const [nativeCaptureInterval, setNativeCaptureInterval] = useState<NodeJS.Timeout | null>(null);

  const setupNativeCaptureStream = async (videoElement: HTMLVideoElement, streamInfo: any) => {
    try {
      console.log(`🖼️ Setting up ${streamInfo.captureMethod} stream for USB camera...`);
      
      // Replace video element with an img element for displaying captured images
      const imgElement = document.createElement('img');
      imgElement.id = 'camera-preview-img';
      imgElement.style.width = '100%';
      imgElement.style.height = '100%';
      imgElement.style.objectFit = 'contain';
      imgElement.style.backgroundColor = '#000';
      
      // Replace video element with image element safely
      if (videoElement.parentNode && videoElement.parentNode.contains(videoElement)) {
        videoElement.parentNode.replaceChild(imgElement, videoElement);
      } else {
        // If video element isn't properly attached, find the container and append img
        const container = document.querySelector('#camera-preview-container') || videoElement.parentNode;
        if (container) {
          container.appendChild(imgElement);
        }
      }
      
      // Start polling for new captured images
      const pollImages = async () => {
        try {
          const latestImageData = await window.electronAPI.getLatestCapturedImage();
          if (latestImageData && latestImageData !== imgElement.getAttribute('data-current-image')) {
            // Set the base64 data URL directly
            imgElement.src = latestImageData;
            imgElement.setAttribute('data-current-image', latestImageData);
            console.log('📸 Updated preview with new captured image');
          }
        } catch (error) {
          console.error('❌ Error polling for captured images:', error);
        }
      };
      
      // Start polling every 250ms (4 FPS display rate)
      const interval = setInterval(pollImages, 250);
      setNativeCaptureInterval(interval);
      
      // Initial image load
      await pollImages();
      
      console.log('✅ Native capture stream setup complete');
    } catch (error) {
      console.error('❌ Failed to setup native capture stream:', error);
      throw error;
    }
  };



  const createMockStream = (videoElement: HTMLVideoElement) => {
    try {
      console.log('Creating mock stream as a fallback visualization');

      // Ensure the video element is in the DOM
      const isInDom = document.body.contains(videoElement);
      console.log('Mock stream: video element is in DOM:', isInDom);
      if (!isInDom) {
        // Create a simple fallback canvas with a message
        try {
          const fallbackCanvas = document.createElement('canvas');
          fallbackCanvas.id = 'emergency-fallback-canvas';
          fallbackCanvas.width = 640;
          fallbackCanvas.height = 480;
          fallbackCanvas.style.position = 'fixed';
          fallbackCanvas.style.top = '50%';
          fallbackCanvas.style.left = '50%';
          fallbackCanvas.style.transform = 'translate(-50%, -50%)';
          fallbackCanvas.style.border = '2px solid red';
          document.body.appendChild(fallbackCanvas);

          const ctx = fallbackCanvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = 'black';
            ctx.fillRect(0, 0, fallbackCanvas.width, fallbackCanvas.height);
            ctx.fillStyle = 'white';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('Camera Preview Unavailable', fallbackCanvas.width / 2, fallbackCanvas.height / 2 - 40);
            ctx.fillText('Please check camera connection', fallbackCanvas.width / 2, fallbackCanvas.height / 2);
            ctx.fillText('or restart application', fallbackCanvas.width / 2, fallbackCanvas.height / 2 + 30);
          }
        } catch (fallbackErr) {
          console.error('Complete failure - could not create emergency fallback:', fallbackErr);
        }
        return;
      }

      // Create a canvas element to generate a test pattern
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      canvas.id = 'mock-stream-canvas';
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        console.error('Failed to get canvas context for mock stream');
        return;
      }

      // Store animation frame ID for cleanup
      let animationFrameId: number;

      const animate = () => {
        try {
          const time = Date.now() / 1000;

          const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
          gradient.addColorStop(0, '#1a1a1a');
          gradient.addColorStop(1, '#4a4a4a');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          for (let i = 0; i < 5; i++) {
            const x = Math.sin(time + i) * 100 + canvas.width / 2;
            const y = Math.cos(time + i) * 100 + canvas.height / 2;
            const radius = 20 + Math.sin(time * 2 + i) * 10;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, 2 * Math.PI);
            ctx.fillStyle = `hsl(${120 + i * 60}, 70%, 60%)`;
            ctx.fill();
          }

          ctx.fillStyle = '#ffffff';
          ctx.font = '24px Arial';
          ctx.textAlign = 'center';
          ctx.fillText('Camera Preview Unavailable', canvas.width / 2, canvas.height / 2 - 30);
          ctx.fillText('Test Pattern', canvas.width / 2, canvas.height / 2);
          ctx.font = '16px Arial';
          ctx.fillText('Please check camera connection in Settings', canvas.width / 2, canvas.height / 2 + 40);
          ctx.fillText(new Date().toLocaleTimeString(), canvas.width / 2, canvas.height / 2 + 70);

          animationFrameId = requestAnimationFrame(animate);
        } catch (frameErr) {
          console.error('Error in mock stream animation frame:', frameErr);
        }
      };

      try {
        // Start animation and attempt to stream from canvas
        animate();
        const stream = canvas.captureStream(15);
        videoElement.srcObject = stream;
        videoElement.muted = true;
        videoElement.play().catch((playErr: unknown) => {
          console.error('Error playing mock stream:', playErr);
        });
        console.log('Mock camera stream created via canvas.captureStream()');
      } catch (streamErr) {
        console.error('Canvas stream creation failed, falling back to container replacement:', streamErr);
        const container = videoElement.parentElement;
        if (container) {
          try {
            container.innerHTML = '';
            container.appendChild(canvas);
            animate();
            console.log('Mock stream fallback: replaced video with direct canvas');
          } catch (fallbackErr) {
            console.error('Complete mock stream failure:', fallbackErr);
          }
        }
      }

      return () => {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
      };
    } catch (error) {
      console.error('Failed to create mock stream:', error);
    }
  };





  const captureImage = async () => {
    // Prevent multiple captures if already in progress
    if (isLoading) {
      console.log('⚠️ Basic image capture already in progress, ignoring click');
      return;
    }
    // Require selected sample and slide before proceeding
    if (!sampleInfo?.id || !selectedSlide?.id) {
      setError('Please select a sample and a slide before capturing.');
      if (!sampleInfo?.id || !selectedSlide?.id) {
        setContextSampleId(sampleInfo?.id || '');
        setContextSlides(availableSlides);
        setContextSlideId(selectedSlide?.id || '');
        setIsContextConfigOpen(true);
      }
      return;
    }
    
    try {
      setIsLoading(true);
      setError(null);
      console.log('🎯 [BASIC] Starting basic image capture...', new Date().toISOString());
      
      const capture = await window.electronAPI.captureImage();
      
      console.log('Image captured:', capture);
      // Persist minimal metadata if filepath available
      try {
        const fp = (capture as any)?.filePath || (capture as any)?.filepath;
        if (fp) {
          await persistPostCaptureMetadata(fp, 'Auto-upserted from basic capture flow');
        }
      } catch (metaErr) {
        console.warn('⚠️ Basic capture metadata persistence failed:', metaErr);
      }
      // Show success message
      setError(null);
      // TODO: Update UI with captured image info
    } catch (err) {
      setError('Failed to capture image');
      console.error('Error capturing image:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const captureVideo = async (duration: number = 5): Promise<any | null> => {
    // Require selected sample and slide before proceeding
    if (!sampleInfo?.id || !selectedSlide?.id) {
      setError('Please select a sample and a slide before recording.');
      if (!sampleInfo?.id || !selectedSlide?.id) {
        setContextSampleId(sampleInfo?.id || '');
        setContextSlides(availableSlides);
        setContextSlideId(selectedSlide?.id || '');
        setIsContextConfigOpen(true);
      }
      return null;
    }
    try {
      setIsLoading(true);
      setError(null);

      const sampleId = sampleInfo?.id || 'unknown';
      const slideId = selectedSlide?.id || 'unknown';
      const gridPosition = captureSession.currentGridPosition || 'unknown';
      const depthLevel = captureSession.currentDepth || 1;
      const mediaNumber = await getNextMediaNumber(sampleId, slideId, gridPosition, depthLevel);
      
      const capture = await window.electronAPI.captureVideo(duration, {
        metadata: {
          sampleId,
          sampleName: sampleInfo?.name || 'unknown',
          slideId,
          slideNumber: selectedSlide?.slide_number,
          slideDescription: selectedSlide?.description || 'unknown',
          gridPosition,
          depthLevel,
          mediaNumber,
          userId: authUserId,
          organisms: selectedOrganisms,
          organismDetails: Object.fromEntries(
            selectedOrganisms.map((org) => [org, organismDetails[org] || getDefaultOrganismDetails(org)])
          ),
        }
      });
      
      console.log('Video captured:', capture);
      // Persist minimal metadata if filepath available
      try {
        const fp = (capture as any)?.filePath || (capture as any)?.filepath;
        if (fp) {
          await persistPostCaptureMetadata(fp, 'Auto-upserted from video capture flow');
        }
      } catch (metaErr) {
        console.warn('⚠️ Video capture metadata persistence failed:', metaErr);
      }
      // Show success message
      setError(null);
      // Reset organism selections and details after video capture
      setSelectedOrganisms([]);
      setOrganismDetails({});
      return capture;
    } catch (err) {
      setError((err as Error)?.message || 'Failed to capture video');
      console.error('Error capturing video:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  };



  // Frame navigation functions
  const navigateFrame = (direction: 'up' | 'down' | 'left' | 'right') => {
    setCaptureSession(prev => {
      const newGridPosition = navigateGridPosition(direction, prev.currentGridPosition);
      
      return {
        ...prev,
        currentGridPosition: newGridPosition,
        currentDepth: 50, // Reset depth when changing frames
      };
    });
  };

  const isFrameCaptured = (gridPosition: string, depth: number) => {
    return captureSession.capturedFrames.has(`${gridPosition},${depth}`);
  };

  // Clear organism tags when moving to next frame
  const clearOrganismTags = () => {
    const bacteriaDetails = organismDetails['Bacteria'];
    const keepBacteria = persistBacteriaAcrossFrames && bacteriaDetails;
    if (keepBacteria && selectedSlide?.id) {
      try {
        window.localStorage.setItem(`dsai.slide.bacteria.defaults.${selectedSlide.id}`, JSON.stringify(bacteriaDetails));
      } catch (_) {}
    }
    setSelectedOrganisms(keepBacteria ? ['Bacteria'] : []);
    setOrganismDetails(keepBacteria ? { Bacteria: bacteriaDetails } : {});
  };

  const getDefaultOrganismDetails = (org: string) => {
    switch (org) {
      case 'Bacteria':
        return { types: [] as string[], count: 0 };
      case 'Fungi':
        return { instances: [] as Array<{ diameterUm?: string; lengthUm?: string; color?: string; colorless?: boolean; septate?: boolean }> };
      case 'Amoebae':
        return { instances: [] as Array<{ type: 'Testate' | 'Naked' | ''; count?: number }> };
      case 'Nematodes':
        return { feedingType: '', count: 0, objective: '', reviewMag: '', eyepieceFactor: '10', cameraModel: '', microscopeModel: '' };
      case 'Flagellates':
        return { count: 0 };
      case 'Ciliates':
        return { count: 0 };
      case 'Actinobacteria':
        return { lengthUm: '', diameterUm: '1', count: 0 };
      default:
        return {};
    }
  };

  const renderOrganismDetailsFields = (org: string) => {
    const details = organismDetails[org] || getDefaultOrganismDetails(org);
    const update = (patch: any) => setOrganismDetails((d) => ({ ...d, [org]: { ...details, ...patch } }));
    if (org === 'Bacteria') {
      const options = ['Bacillus', 'Cocci', 'Spirilla', 'Vibrio'];
      return (
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const checked = (details.types || []).includes(opt);
            return (
              <label key={opt} className="text-xs flex items-center gap-2 cursor-pointer group">
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = new Set<string>(details.types || []);
                      if (e.target.checked) next.add(opt); else next.delete(opt);
                      update({ types: Array.from(next) });
                      if (persistBacteriaAcrossFrames && selectedSlide?.id) {
                        try { window.localStorage.setItem(`dsai.slide.bacteria.defaults.${selectedSlide.id}`, JSON.stringify({ ...(details || {}), types: Array.from(next) })); } catch (_) {}
                      }
                    }}
                    className="w-4 h-4 rounded border-2 appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    style={{
                      borderColor: checked ? '#7aa2ff' : theme.colors.border.primary,
                      backgroundColor: checked ? '#7aa2ff' : theme.colors.surface.primary,
                      boxShadow: checked ? '0 0 10px rgba(122, 162, 255, 0.3)' : 'none'
                    }}
                  />
                  {checked && (
                    <svg className="absolute inset-0 w-4 h-4 pointer-events-none" viewBox="0 0 16 16" fill="none">
                      <path d="M4 8l2 2 5-5" stroke="#0a0e14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className="group-hover:opacity-80 transition-opacity" style={{ color: theme.colors.text.primary }}>{opt}</span>
              </label>
            );
          })}
          <div className="w-full flex items-center gap-2 mt-1">
            <label className="text-xs flex items-center gap-2 cursor-pointer group">
              <div className="relative flex items-center">
                <input
                  type="checkbox"
                  checked={persistBacteriaAcrossFrames}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setPersistBacteriaAcrossFrames(checked);
                    if (selectedSlide?.id) {
                      try { window.localStorage.setItem(`dsai.slide.persist.bacteria.${selectedSlide.id}`, checked ? '1' : '0'); } catch (_) {}
                      // Save current details as defaults when enabling
                      if (checked) {
                        try { window.localStorage.setItem(`dsai.slide.bacteria.defaults.${selectedSlide.id}`, JSON.stringify(details)); } catch (_) {}
                      }
                    }
                  }}
                  className="w-4 h-4 rounded border-2 appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  style={{
                    borderColor: persistBacteriaAcrossFrames ? '#5df2ff' : theme.colors.border.primary,
                    backgroundColor: persistBacteriaAcrossFrames ? '#5df2ff' : theme.colors.surface.primary,
                    boxShadow: persistBacteriaAcrossFrames ? '0 0 10px rgba(93, 242, 255, 0.3)' : 'none'
                  }}
                />
                {persistBacteriaAcrossFrames && (
                  <svg className="absolute inset-0 w-4 h-4 pointer-events-none" viewBox="0 0 16 16" fill="none">
                    <path d="M4 8l2 2 5-5" stroke="#0a0e14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <span className="group-hover:opacity-80 transition-opacity" style={{ color: theme.colors.text.primary }}>Persist</span>
            </label>
          </div>
          <div className="w-full mt-2 text-xs" style={{ color: theme.colors.text.secondary }}>
            Tip: at 400× total magnification, a single cocci bacterium ≈ 1 μm. Use this as a visual scale. Smooth, round features suggest bacteria; sharp-edged points are likely clay colloids.
          </div>
        </div>
      );
    }
    if (org === 'Fungi') {
      const instances = details.instances || [];
      const setInstance = (idx: number, patch: any) => {
        const next = instances.slice();
        next[idx] = { ...(next[idx] || {}), ...patch };
        update({ instances: next });
      };
      const addInstance = () => update({ instances: [...instances, {}] });
      const removeInstance = (idx: number) => {
        const next = instances.slice();
        next.splice(idx, 1);
        update({ instances: next });
      };
      const knownColors = ['Colorless','Hyaline','Pale Yellow','Yellow','Orange','Brown','Dark Brown','Black'];
      return (
        <div className="space-y-2 text-xs">
          {instances.map((inst: any, idx: number) => (
            <div
              key={idx}
              className="p-3 rounded-xl border shadow-sm"
              style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="font-semibold" style={{ color: theme.colors.text.primary }}>Fungi #{idx + 1}</div>
                <button
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-red-500/40"
                  style={{ borderColor: theme.colors.border.primary, color: '#ff6b6b' }}
                  onClick={() => removeInstance(idx)}
                >Remove</button>
              </div>
              <div className="space-y-3">
                {/* Diameter and Length in a cleaner layout */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1.5 font-medium" style={{ color: theme.colors.text.secondary }}>Diameter (μm)</label>
                    <input
                      type="number"
                      className="w-full px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                      style={{ 
                        backgroundColor: theme.colors.surface.secondary, 
                        color: theme.colors.text.primary, 
                        borderColor: theme.colors.border.primary
                      }}
                      value={inst.diameterUm || ''}
                      onChange={(e) => setInstance(idx, { diameterUm: e.target.value })}
                      placeholder="0.0"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 font-medium" style={{ color: theme.colors.text.secondary }}>Length (μm)</label>
                    <input
                      type="number"
                      className="w-full px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                      style={{ 
                        backgroundColor: theme.colors.surface.secondary, 
                        color: theme.colors.text.primary, 
                        borderColor: theme.colors.border.primary
                      }}
                      value={inst.lengthUm || ''}
                      onChange={(e) => setInstance(idx, { lengthUm: e.target.value })}
                      placeholder="0.0"
                    />
                  </div>
                </div>
                {/* Color selection */}
                <div>
                  <label className="block mb-1.5 font-medium" style={{ color: theme.colors.text.secondary }}>Color</label>
                  {(() => {
                    const currentValue = inst.colorless
                      ? 'Colorless'
                      : (inst.color && knownColors.includes(inst.color) ? inst.color : (inst.color ? 'Other' : ''));
                    const showCustom = !inst.colorless && (currentValue === 'Other');
                    return (
                      <div className="flex items-center gap-2">
                        <select
                          className="flex-1 px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                          style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                          value={currentValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'Colorless') {
                              setInstance(idx, { colorless: true, color: '' });
                            } else if (val === 'Other') {
                              setInstance(idx, { colorless: false, color: '' });
                            } else {
                              setInstance(idx, { colorless: false, color: val });
                            }
                          }}
                        >
                          <option value="">Select...</option>
                          {knownColors.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="Other">Other</option>
                        </select>
                        {showCustom && (
                          <input
                            className="flex-1 px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                            style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                            placeholder="Custom color"
                            value={inst.color || ''}
                            onChange={(e) => setInstance(idx, { color: e.target.value })}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
                {/* Septate checkbox with bioluminescent styling */}
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className="relative flex items-center">
                    <input 
                      type="checkbox" 
                      checked={!!inst.septate} 
                      onChange={(e) => setInstance(idx, { septate: e.target.checked })}
                      className="w-4 h-4 rounded border-2 appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                      style={{
                        borderColor: inst.septate ? '#a78bfa' : theme.colors.border.primary,
                        backgroundColor: inst.septate ? '#a78bfa' : theme.colors.surface.primary,
                        boxShadow: inst.septate ? '0 0 10px rgba(167, 139, 250, 0.3)' : 'none'
                      }}
                    />
                    {inst.septate && (
                      <svg className="absolute inset-0 w-4 h-4 pointer-events-none" viewBox="0 0 16 16" fill="none">
                        <path d="M4 8l2 2 5-5" stroke="#0a0e14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  <span className="group-hover:opacity-80 transition-opacity" style={{ color: theme.colors.text.primary }}>Septate / Hyphae present</span>
                </label>
              </div>
            </div>
          ))}
          <button
            className="px-3 py-2 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            style={{ 
              borderColor: theme.colors.border.primary, 
              backgroundColor: theme.colors.surface.primary, 
              color: theme.colors.text.primary,
              boxShadow: '0 0 0 rgba(167, 139, 250, 0)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 0 15px rgba(167, 139, 250, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 0 0 rgba(167, 139, 250, 0)';
            }}
            onClick={addInstance}
          >+ Add Fungi</button>
          {instances.length > 0 && <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Total fungi: {instances.length}</div>}
        </div>
      );
    }
    if (org === 'Amoebae') {
      const instances = details.instances || [];
      const setInstance = (idx: number, patch: any) => {
        const next = instances.slice();
        next[idx] = { ...(next[idx] || {}), ...patch };
        update({ instances: next });
      };
      const addInstance = () => update({ instances: [...instances, { type: '', count: 1 }] });
      const removeInstance = (idx: number) => {
        const next = instances.slice();
        next.splice(idx, 1);
        update({ instances: next });
      };
      return (
        <div className="space-y-2 text-xs">
          {instances.map((inst: any, idx: number) => (
            <div key={idx} className="flex flex-wrap items-center gap-2 p-2 rounded-lg" style={{ backgroundColor: theme.colors.surface.secondary }}>
              <div className="flex items-center gap-3 shrink-0">
                {['Testate', 'Naked'].map((t) => (
                  <label key={t} className="flex items-center gap-2 cursor-pointer group">
                    <div className="relative flex items-center">
                      <input 
                        type="radio" 
                        name={`amoebae-type-${idx}`} 
                        checked={inst.type === t} 
                        onChange={() => setInstance(idx, { type: t })}
                        className="w-4 h-4 rounded-full border-2 appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-green-500/40"
                        style={{
                          borderColor: inst.type === t ? '#7cff85' : theme.colors.border.primary,
                          backgroundColor: inst.type === t ? '#7cff85' : theme.colors.surface.primary,
                          boxShadow: inst.type === t ? '0 0 10px rgba(124, 255, 133, 0.3)' : 'none'
                        }}
                      />
                      {inst.type === t && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#0a0e14' }} />
                        </div>
                      )}
                    </div>
                    <span className="group-hover:opacity-80 transition-opacity" style={{ color: theme.colors.text.primary }}>{t}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label style={{ color: theme.colors.text.secondary }}>Qty</label>
                <input
                  type="number"
                  min={0}
                  className="w-20 px-2 py-1 border rounded transition-all focus:outline-none focus:ring-2 focus:ring-green-500/40"
                  value={typeof inst.count === 'number' ? inst.count : 1}
                  onChange={(e) => setInstance(idx, { count: parseInt(e.target.value || '0') })}
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                />
              </div>
              <button
                className="px-2 py-1 border rounded transition-all hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-red-500/40 shrink-0"
                onClick={() => removeInstance(idx)}
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: '#ff6b6b' }}
              >Remove</button>
            </div>
          ))}
          <button
            className="px-3 py-2 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-green-500/40"
            onClick={addInstance}
            style={{ 
              borderColor: theme.colors.border.primary, 
              backgroundColor: theme.colors.surface.primary, 
              color: theme.colors.text.primary,
              boxShadow: '0 0 0 rgba(124, 255, 133, 0)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 0 15px rgba(124, 255, 133, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 0 0 rgba(124, 255, 133, 0)';
            }}
          >+ Add Amoeba</button>
          {instances.length > 0 && (
            <div className="text-xs" style={{ color: theme.colors.text.secondary }}>
              Total amoebae: {instances.length}
            </div>
          )}
        </div>
      );
    }
    if (org === 'Nematodes') {
      const options = ['Bacterial feeder', 'Predatory omnivore', 'Fungal feeder', 'Root feeder'];
      const objectives = ['4×','10×','20×','40×'];
      const eyepiece = (() => {
        const v = parseInt(String(details.eyepieceFactor || '10').replace(/[^0-9]/g, ''));
        return !isNaN(v) && v > 0 ? v : 10;
      })();
      // Helper to compute total magnification from objective (assumes 10× eyepiece)
      const computeTotalMag = (objectiveStr: string) => {
        const n = parseInt(objectiveStr.replace(/[^0-9]/g, ''));
        if (!isNaN(n) && n > 0) return String(n * eyepiece);
        return '';
      };
      // Helper to infer objective from total magnification (nearest match among known objectives)
      const inferObjective = (totalStr: string) => {
        const num = parseInt(totalStr.replace(/[^0-9]/g, ''));
        if (isNaN(num) || num <= 0) return details.objective || '';
        const candidates = [4, 10, 20, 40];
        const approx = Math.round(num / eyepiece);
        const nearest = candidates.reduce((prev, curr) => (Math.abs(curr - approx) < Math.abs(prev - approx) ? curr : prev), candidates[0]);
        return `${nearest}×`;
      };
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-lg border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}>
            <div className="mb-2 text-xs" style={{ color: theme.colors.text.secondary }}>
              Quick objective switch for nematode capture. Defaults revert to 400× after capture unless you choose to persist until next capture.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1.5 font-medium" style={{ color: theme.colors.text.secondary }}>Objective</label>
                <select
                  className="w-full px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-yellow-500/40"
                  value={details.objective || ''}
                  onChange={(e) => {
                    const obj = e.target.value;
                    const total = computeTotalMag(obj);
                    update({ objective: obj, reviewMag: total });
                    const nextSlide = { ...(slideSettings || {}), objective: obj, totalMagnification: total };
                    saveSlideSettings(nextSlide);
                  }}
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                >
                  <option value="">Select...</option>
                  {objectives.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block mb-1.5 font-medium" style={{ color: theme.colors.text.secondary }}>Total Mag</label>
                <input
                  className="w-full px-3 py-1.5 border rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-yellow-500/40"
                  placeholder={String(slideSettings?.totalMagnification || '')}
                  value={details.reviewMag || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const obj = inferObjective(val);
                    update({ reviewMag: val, objective: obj });
                    const nextSlide = { ...(slideSettings || {}), objective: obj, totalMagnification: val };
                    saveSlideSettings(nextSlide);
                  }}
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                />
              </div>
            </div>
            <div className="mt-3">
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="relative flex items-center">
                  <input 
                    type="checkbox" 
                    checked={persistObjectiveUntilNextCapture} 
                    onChange={(e) => setPersistObjectiveUntilNextCapture(e.target.checked)}
                    className="w-4 h-4 rounded border-2 appearance-none cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-yellow-500/40"
                    style={{
                      borderColor: persistObjectiveUntilNextCapture ? '#ffd166' : theme.colors.border.primary,
                      backgroundColor: persistObjectiveUntilNextCapture ? '#ffd166' : theme.colors.surface.primary,
                      boxShadow: persistObjectiveUntilNextCapture ? '0 0 10px rgba(255, 209, 102, 0.3)' : 'none'
                    }}
                  />
                  {persistObjectiveUntilNextCapture && (
                    <svg className="absolute inset-0 w-4 h-4 pointer-events-none" viewBox="0 0 16 16" fill="none">
                      <path d="M4 8l2 2 5-5" stroke="#0a0e14" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className="group-hover:opacity-80 transition-opacity" style={{ color: theme.colors.text.primary }}>Keep until next capture</span>
              </label>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Feeding Type</label>
              <select
                className="w-full max-w-[200px] px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                value={details.feedingType || ''}
                onChange={(e) => update({ feedingType: e.target.value })}
                style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              >
                <option value="">Select...</option>
                {options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Count</label>
              <input
                type="number"
                min={0}
                className="w-24 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                value={details.count ?? 0}
                onChange={(e) => update({ count: parseInt(e.target.value || '0') })}
                style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
            </div>
          </div>
        </div>
      );
    }
    if (org === 'Flagellates' || org === 'Ciliates') {
      return (
        <div className="text-xs">
          <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Count</label>
          <input
            type="number"
            min={0}
            className="w-24 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
            value={details.count ?? 0}
            onChange={(e) => update({ count: parseInt(e.target.value || '0') })}
            style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
          />
        </div>
      );
    }
    if (org === 'Actinobacteria') {
      return (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Length (μm)</label>
            <input className="w-24 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.lengthUm || ''} onChange={(e) => update({ lengthUm: e.target.value })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
          </div>
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Diameter (μm)</label>
            <input className="w-24 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.diameterUm || '1'} onChange={(e) => update({ diameterUm: e.target.value })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
            <div className="mt-1 text-[11px]" style={{ color: theme.colors.text.secondary }}>Tip: at 400× total magnification, Actinobacteria diameter is typically ≈ 1 μm. Adjust if your scale differs.</div>
          </div>
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Count</label>
            <input type="number" min={0} className="w-24 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.count ?? 0} onChange={(e) => update({ count: parseInt(e.target.value || '0') })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
          </div>
        </div>
      );
    }
    return null;
  };

  // Tiny sparkline component for inline metrics
  const SparklineMini: React.FC<{ values: number[]; width?: number; height?: number; color?: string }> = ({ values, width = 60, height = 16, color = 'var(--color-primary)' }) => {
    if (!values || values.length < 2) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const step = width / (values.length - 1);
    const points = values.map((v, i) => {
      const x = Math.round(i * step);
      const y = Math.round(height - ((v - min) / range) * height);
      return `${x},${y}`;
    }).join(' ');
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
        <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  };

  const IconTrendUp: React.FC<{ up?: boolean; down?: boolean }> = ({ up, down }) => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      {up && <path d="M3 17l6-6 4 4 8-8" />} 
      {down && <path d="M3 7l6 6 4-4 8 8" />}
    </svg>
  );

  // Render fields for review panel using same structures, but bound to reviewOrganismDetails
  const renderReviewDetailsFields = (org: string) => {
    const details = reviewOrganismDetails[org] || getDefaultOrganismDetails(org);
    const update = (patch: any) => setReviewOrganismDetails((d) => ({ ...d, [org]: { ...details, ...patch } }));
    if (org === 'Bacteria') {
      const options = ['Bacillus', 'Cocci', 'Spirilla', 'Vibrio'];
      const counts = details.counts || {};
      return (
        <div className="grid grid-cols-2 gap-2 text-xs">
          {options.map((opt) => (
            <div key={opt}>
              <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>{opt} count</label>
              <input type="number" min={0} className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={counts[opt] ?? 0} onChange={(e) => update({ counts: { ...counts, [opt]: parseInt(e.target.value || '0') } })}
                style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
            </div>
          ))}
        </div>
      );
    }
    if (org === 'Fungi') {
      const instances = details.instances || [];
      const setInstance = (idx: number, patch: any) => {
        const next = instances.slice();
        next[idx] = { ...(next[idx] || {}), ...patch };
        update({ instances: next });
      };
      const addInstance = () => update({ instances: [...instances, {}] });
      const removeInstance = (idx: number) => {
        const next = instances.slice();
        next.splice(idx, 1);
        update({ instances: next });
      };
      const knownColors = ['Colorless','Hyaline','Pale Yellow','Yellow','Orange','Brown','Dark Brown','Black'];
      return (
        <div className="space-y-2 text-xs">
          {instances.map((inst: any, idx: number) => (
            <div
              key={idx}
              className="p-2 rounded-2xl border shadow-sm"
              style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="font-semibold" style={{ color: theme.colors.text.primary }}>Fungi #{idx + 1}</div>
                <button
                  className="px-2 py-1 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                  style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.secondary }}
                  onClick={() => removeInstance(idx)}
                >Remove</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Diameter (μm)</label>
                  <input
                    className="px-2 py-1 border rounded w-20 transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                    value={inst.diameterUm || ''}
                    onChange={(e) => setInstance(idx, { diameterUm: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Length (μm)</label>
                  <input
                    className="px-2 py-1 border rounded w-20 transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                    style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                    value={inst.lengthUm || ''}
                    onChange={(e) => setInstance(idx, { lengthUm: e.target.value })}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Color</label>
                  {(() => {
                    const currentValue = inst.colorless
                      ? 'Colorless'
                      : (inst.color && knownColors.includes(inst.color) ? inst.color : (inst.color ? 'Other' : ''));
                    const showCustom = !inst.colorless && (currentValue === 'Other');
                    return (
                      <div className="flex items-center gap-2">
                        <select
                          className="px-2 py-1 border rounded w-40 transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                          style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                          value={currentValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'Colorless') {
                              setInstance(idx, { colorless: true, color: '' });
                            } else if (val === 'Other') {
                              setInstance(idx, { colorless: false, color: '' });
                            } else {
                              setInstance(idx, { colorless: false, color: val });
                            }
                          }}
                        >
                          <option value="">Select...</option>
                          {knownColors.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                          <option value="Other">Other</option>
                        </select>
                        {showCustom && (
                          <input
                            className="px-2 py-1 border rounded w-40 transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                            style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                            placeholder="Custom color"
                            value={inst.color || ''}
                            onChange={(e) => setInstance(idx, { color: e.target.value })}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className="col-span-2">
                  <label className="text-xs flex items-center gap-2" style={{ color: theme.colors.text.secondary }}>
                    <input type="checkbox" checked={!!inst.septate} onChange={(e) => setInstance(idx, { septate: e.target.checked })} />
                    <span>Septate / Hyphae present</span>
                  </label>
                </div>
              </div>
            </div>
          ))}
          <button
            className="px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
            onClick={addInstance}
          >Add Fungi</button>
          {instances.length > 0 && <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Total fungi: {instances.length}</div>}
        </div>
      );
    }
    if (org === 'Amoebae') {
      const instances = details.instances || [];
      const setInstance = (idx: number, patch: any) => {
        const next = instances.slice();
        next[idx] = { ...(next[idx] || {}), ...patch };
        update({ instances: next });
      };
      const addInstance = () => update({ instances: [...instances, { type: '', count: 1 }] });
      const removeInstance = (idx: number) => {
        const next = instances.slice();
        next.splice(idx, 1);
        update({ instances: next });
      };
      return (
        <div className="space-y-2 text-xs">
          {instances.map((inst: any, idx: number) => (
            <div key={idx} className="flex items-center gap-3">
              {['Testate', 'Naked'].map((t) => (
                <label key={t} className="flex items-center gap-1">
                  <input type="radio" name={`amoebae-type-review-${idx}`} checked={inst.type === t} onChange={() => setInstance(idx, { type: t })} />
                  <span>{t}</span>
                </label>
              ))}
              <div className="flex items-center gap-2">
                <label style={{ color: theme.colors.text.secondary }}>Qty</label>
                <input
                  type="number"
                  min={0}
                  className="w-20 px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none"
                  value={typeof inst.count === 'number' ? inst.count : 1}
                  onChange={(e) => setInstance(idx, { count: parseInt(e.target.value || '0') })}
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                />
              </div>
              <button className="ml-auto px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" onClick={() => removeInstance(idx)}
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >Remove</button>
            </div>
          ))}
          <button className="px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" onClick={addInstance}
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
          >Add Amoeba</button>
          {instances.length > 0 && <div className="text-xs text-gray-600">Total amoebae: {instances.length}</div>}
        </div>
      );
    }
    if (org === 'Nematodes') {
      const options = ['Bacterial feeder', 'Predatory omnivore', 'Fungal feeder', 'Root feeder'];
      const counts = details.counts || {};
      return (
        <div className="grid grid-cols-2 gap-2 text-xs">
          {options.map((o) => (
            <div key={o}>
              <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>{o}</label>
              <input type="number" min={0} className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={counts[o] ?? 0} onChange={(e) => update({ counts: { ...counts, [o]: parseInt(e.target.value || '0') } })}
                style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
            </div>
          ))}
        </div>
      );
    }
    if (org === 'Flagellates' || org === 'Ciliates') {
      return (
        <div className="text-xs">
          <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Count</label>
          <input type="number" min={0} className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.count ?? 0} onChange={(e) => update({ count: parseInt(e.target.value || '0') })}
            style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
          />
        </div>
      );
    }
    if (org === 'Actinobacteria') {
      return (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Length (μm)</label>
            <input className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.lengthUm || ''} onChange={(e) => update({ lengthUm: e.target.value })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
          </div>
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Diameter (μm)</label>
            <input className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.diameterUm || '1'} onChange={(e) => update({ diameterUm: e.target.value })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
            <div className="mt-1 text-[11px]" style={{ color: theme.colors.text.secondary }}>Tip: at 400× total magnification, Actinobacteria diameter is typically ≈ 1 μm. Adjust if your scale differs.</div>
          </div>
          <div>
            <label className="block mb-1" style={{ color: theme.colors.text.secondary }}>Count</label>
            <input type="number" min={0} className="w-full px-2 py-1 border rounded transition-all hover:ring-1 hover:ring-[var(--color-primary)] focus-visible:ring-2 focus-visible:outline-none" value={details.count ?? 0} onChange={(e) => update({ count: parseInt(e.target.value || '0') })}
              style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            />
          </div>
        </div>
      );
    }
    return null;
  };

  const generateOrganismTags = (org: string, details: any): string[] => {
    const tags: string[] = ['user-selected'];
    if (!details) return tags;
    if (org === 'Bacteria') {
      for (const t of details.types || []) tags.push(`bacteria:${t.toLowerCase()}`);
      if (typeof details.count === 'number' && details.count > 0) tags.push(`bacteria:count=${details.count}`);
    } else if (org === 'Fungi') {
      const count = (details.instances || []).length;
      if (count > 0) tags.push(`fungi:count=${count}`);
      const septateCount = (details.instances || []).filter((i: any) => !!i.septate).length;
      if (count > 0 && septateCount >= 0) tags.push(`fungi:septate_ratio=${Math.round((septateCount / count) * 100)}%`);
    } else if (org === 'Amoebae') {
      const count = (details.instances || []).length;
      if (count > 0) tags.push(`amoebae:count=${count}`);
      const testate = (details.instances || []).filter((i: any) => i.type === 'Testate').length;
      const naked = (details.instances || []).filter((i: any) => i.type === 'Naked').length;
      if (testate + naked > 0) tags.push(`amoebae:ratio=${testate}:${naked}`);
    } else if (org === 'Nematodes') {
      if (details.feedingType) tags.push(`nematode:${String(details.feedingType).toLowerCase().replace(/\s+/g,'-')}`);
      if (typeof details.count === 'number' && details.count > 0) tags.push(`nematode:count=${details.count}`);
      if (details.objective) tags.push(`nematode:objective=${String(details.objective).toLowerCase()}`);
      if (details.reviewMag) tags.push(`nematode:mag=${details.reviewMag}`);
      if (details.eyepieceFactor) tags.push(`meta:eyepiece=${String(details.eyepieceFactor).replace(/[^0-9]/g,'')}x`);
      if (details.cameraModel) tags.push(`meta:camera=${String(details.cameraModel).trim().toLowerCase().replace(/\s+/g,'-')}`);
      if (details.microscopeModel) tags.push(`meta:microscope=${String(details.microscopeModel).trim().toLowerCase().replace(/\s+/g,'-')}`);
    } else if (org === 'Flagellates') {
      if (typeof details.count === 'number' && details.count > 0) tags.push(`flagellates:count=${details.count}`);
    } else if (org === 'Ciliates') {
      if (typeof details.count === 'number' && details.count > 0) tags.push(`ciliates:count=${details.count}`);
    } else if (org === 'Actinobacteria') {
      if (details.lengthUm) tags.push(`actino:length=${details.lengthUm}um`);
      tags.push(`actino:diameter=${details.diameterUm || '1'}um`);
      if (typeof details.count === 'number' && details.count > 0) tags.push(`actino:count=${details.count}`);
    }
    return tags;
  };

  // TEST: MP4 video recording function
  const testMP4Recording = async () => {
    if (isLoading) {
      console.log('⚠️ MP4 test already in progress, ignoring click');
      return;
    }

    try {
      setIsLoading(true);
      setCaptureStatus('🎬 Testing MP4 video recording (10 seconds)...');
      console.log('🎬 [MP4-TEST] Starting 10-second MP4 recording test...');

      const result = await window.electronAPI.captureVideoMP4(10, {
        quality: 'medium',
        crf: 23,
        outputFormat: 'mp4'
      });

      if (result.success) {
        setCaptureStatus(`✅ MP4 test completed! File: ${result.filename}`);
        console.log('✅ [MP4-TEST] Recording successful:', result);
        maybeRevertMagnificationAfterCapture();
      } else {
        setCaptureStatus(`❌ MP4 test failed: ${result.error}`);
        console.error('❌ [MP4-TEST] Recording failed:', result.error);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setCaptureStatus(`❌ MP4 test error: ${errorMessage}`);
      console.error('❌ [MP4-TEST] Test error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Professional capture functions
  const captureHighResImage = async () => {
    // Prevent multiple captures if already in progress
    if (isLoading) {
      console.log('⚠️ High-res capture already in progress, ignoring click');
      return;
    }
    // Require selected sample and slide before proceeding
    if (!sampleInfo?.id || !selectedSlide?.id) {
      setError('Please select a sample and a slide before capturing.');
      if (!sampleInfo?.id || !selectedSlide?.id) {
        setContextSampleId(sampleInfo?.id || '');
        setContextSlides(availableSlides);
        setContextSlideId(selectedSlide?.id || '');
        setIsContextConfigOpen(true);
      }
      return;
    }
    
    try {
      setIsLoading(true);
      setCaptureStatus('📸 Taking high-resolution image...');
      console.log('🎯 [HIGH-RES] Starting high-res capture...', new Date().toISOString());
      
      const result = await window.electronAPI.captureStillImage({
        resolution: 'maximum',
        format: captureFormat,
        quality: imageQuality,
        metadata: {
          // Use new metadata format for consistent file naming
          sampleId: sampleInfo?.id || 'unknown',
          sampleName: sampleInfo?.name || 'unknown', // Add sample name for user-friendly filenames
          slideId: selectedSlide?.id || 'unknown',
          slideNumber: selectedSlide?.slide_number, // Pass slide number for directory naming
          slideDescription: selectedSlide?.description || 'unknown', // Add slide description for user-friendly directory names
          gridPosition: captureSession.currentGridPosition || 'unknown',
          depthLevel: captureSession.currentDepth || 1,
          mediaNumber: await getNextMediaNumber(sampleInfo?.id || 'unknown', selectedSlide?.id || 'unknown', captureSession.currentGridPosition || 'unknown', captureSession.currentDepth || 1),
          userId: authUserId,
          organisms: selectedOrganisms,
          organismDetails: Object.fromEntries(
            selectedOrganisms.map((org) => [org, organismDetails[org] || getDefaultOrganismDetails(org)])
          ),
        }
      });
      
      if (result.success) {
        setCaptureStatus(`✅ Image saved: ${result.filename}`);
        console.log('✅ High-res image captured and saved:', result.filepath);
        maybeRevertMagnificationAfterCapture();

        // Persist organism annotations and microscope settings using new APIs
        try {
          const sampleId = sampleInfo?.id || 'unknown';
          const slideId = selectedSlide?.id || 'unknown';
          const gridPosition = captureSession.currentGridPosition || 'unknown';
          const mediaRows = await window.electronAPI.getMediaForGridPosition(sampleId, slideId, gridPosition);
          const matchedMedia = (mediaRows || []).find((m: any) => m.filePath === result.filepath) || mediaRows[mediaRows.length - 1];
          if (matchedMedia?.id) {
            // Create organism annotations for selected organisms
            for (const orgName of selectedOrganisms) {
              try {
                await window.electronAPI.createOrganismAnnotation({
                  media_id: matchedMedia.id,
                  taxon_id: orgName,
                  name: orgName,
                  confidence: 0.5,
                  tags: ['user-selected']
                });
              } catch (orgErr) {
                console.warn('⚠️ Failed to create organism annotation (high-res):', orgErr);
              }
            }

            // Upsert minimal microscope settings (placeholder; to be wired to settings panel)
            try {
              await window.electronAPI.upsertMicroscopeSettings({
                media_id: matchedMedia.id,
                notes: slideSettings?.notes || 'Auto-upserted from high-res capture flow',
                total_mag: parseTotalMagnitude(slideSettings?.totalMagnification),
                objective: slideSettings?.objective,
                camera_model: slideSettings?.cameraResolution,
              });
            } catch (micErr) {
              console.warn('⚠️ Failed to upsert microscope settings (high-res):', micErr);
            }
          } else {
            console.warn('⚠️ Could not resolve media ID for high-res metadata persistence');
          }
        } catch (metaErr) {
          console.warn('⚠️ High-res metadata persistence failed:', metaErr);
        }
      } else {
        setCaptureStatus(`❌ Failed: ${result.error}`);
        console.error('❌ Capture failed:', result.error);
      }
      
      // Clear status after 5 seconds to show the filename
      setTimeout(() => setCaptureStatus(null), 5000);
      
    } catch (error) {
      console.error('❌ Failed to capture high-res image:', error);
      setCaptureStatus('❌ Failed to capture image');
      setTimeout(() => setCaptureStatus(null), 3000);
    } finally {
      setIsLoading(false);
    }
  };

  const captureQuickSnap = async () => {
    // Prevent multiple captures if already in progress
    if (isLoading) {
      console.log('⚠️ Quick snap already in progress, ignoring click');
      return;
    }
    // Require selected sample and slide before proceeding
    if (!sampleInfo?.id || !selectedSlide?.id) {
      setError('Please select a sample and a slide before capturing.');
      if (!sampleInfo?.id || !selectedSlide?.id) {
        setContextSampleId(sampleInfo?.id || '');
        setContextSlides(availableSlides);
        setContextSlideId(selectedSlide?.id || '');
        setIsContextConfigOpen(true);
      }
      return;
    }
    
    try {
      setIsLoading(true);
      setCaptureStatus('📸 Taking quick snapshot...');
      console.log('🎯 [QUICK-SNAP] Starting quick snap capture...', new Date().toISOString());
      
      const result = await window.electronAPI.captureStillImage({
        resolution: 'live',
        format: captureFormat,
        quality: imageQuality,
        metadata: {
          // Use new metadata format for consistent file naming
          sampleId: sampleInfo?.id || 'unknown',
          sampleName: sampleInfo?.name || 'unknown', // Add sample name for user-friendly filenames
          slideId: selectedSlide?.id || 'unknown',
          slideNumber: selectedSlide?.slide_number, // Pass slide number for directory naming
          slideDescription: selectedSlide?.description || 'unknown', // Add slide description for user-friendly directory names
          gridPosition: captureSession.currentGridPosition || 'unknown',
          depthLevel: captureSession.currentDepth || 1,
          mediaNumber: await getNextMediaNumber(sampleInfo?.id || 'unknown', selectedSlide?.id || 'unknown', captureSession.currentGridPosition || 'unknown', captureSession.currentDepth || 1),
          userId: authUserId,
          organisms: selectedOrganisms,
          organismDetails: Object.fromEntries(
            selectedOrganisms.map((org) => [org, organismDetails[org] || getDefaultOrganismDetails(org)])
          ),
        }
      });
      
      if (result.success) {
        setCaptureStatus(`✅ Snapshot saved: ${result.filename}`);
        console.log('✅ Quick snap captured and saved:', result.filepath);
        maybeRevertMagnificationAfterCapture();
        try {
          if (result.filepath) {
            await persistPostCaptureMetadata(result.filepath, 'Auto-upserted from quick snap capture flow');
          }
        } catch (metaErr) {
          console.warn('⚠️ Quick snap metadata persistence failed:', metaErr);
        }
      } else {
        setCaptureStatus(`❌ Failed: ${result.error}`);
        console.error('❌ Capture failed:', result.error);
      }
      
      // Clear status after 4 seconds to show the filename
      setTimeout(() => setCaptureStatus(null), 4000);
      
    } catch (error) {
      console.error('❌ Failed to capture quick snap:', error);
      setCaptureStatus('❌ Failed to capture snapshot');
      setTimeout(() => setCaptureStatus(null), 3000);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVideoRecording = async () => {
    try {
      if (!isRecording) {
        // Start recording
        setIsRecording(true);
        setRecordingDuration(0);
        setCaptureStatus('🎥 Starting video recording...');
        
        // Start duration counter
        const startTime = Date.now();
        const durationInterval = setInterval(() => {
          const elapsed = Math.floor((Date.now() - startTime) / 1000);
          setRecordingDuration(elapsed);
        }, 1000);
        
        // Store interval ID for cleanup
        (window as any).__recordingInterval = durationInterval;
        
        // Start 10-second video recording
        const result = await captureVideo(10);
        if (!result) {
          setCaptureStatus('⚠️ Video recording did not start. Check sample/slide context.');
          setIsRecording(false);
          if ((window as any).__recordingInterval) {
            clearInterval((window as any).__recordingInterval);
            delete (window as any).__recordingInterval;
          }
          setTimeout(() => setCaptureStatus(null), 3000);
          return;
        }
        
        setCaptureStatus('✅ Video recording completed!');
        maybeRevertMagnificationAfterCapture();
        console.log('Video recorded:', result);
        
        // Clear status after 3 seconds
        setTimeout(() => setCaptureStatus(null), 3000);
        
      } else {
        // Stop recording
        setCaptureStatus('⏹️ Stopping video recording...');
        setIsRecording(false);
        
        // Clear duration counter
        if ((window as any).__recordingInterval) {
          clearInterval((window as any).__recordingInterval);
          delete (window as any).__recordingInterval;
        }
        
        setCaptureStatus('✅ Video recording stopped');
        setTimeout(() => setCaptureStatus(null), 2000);
      }
      
    } catch (error) {
      console.error('❌ Failed to handle video recording:', error);
      setCaptureStatus('❌ Failed to record video');
      setIsRecording(false);
      
      // Cleanup on error
      if ((window as any).__recordingInterval) {
        clearInterval((window as any).__recordingInterval);
        delete (window as any).__recordingInterval;
      }
      
      setTimeout(() => setCaptureStatus(null), 3000);
    }
  };

  return (
    <div className="camera-page flex flex-col h-full overflow-auto" style={{ maxHeight: '100vh' }}>
      {/* Page Header - Compact */}
      <div className="mb-4">
        <h1 
          className="text-2xl font-bold"
          style={{ color: theme.colors.text.primary }}
        >
          Sample Capture
        </h1>
        <p 
          className="mt-1 text-sm"
          style={{ color: theme.colors.text.secondary }}
        >
          Capture high-quality images and videos of your soil samples. Configure camera settings in Settings.
        </p>
      </div>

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

      {/* Context Guard Banner: require Sample + Slide before capture */}
      {!capturePrereqsMet && (
        <div 
          className="p-4 rounded-lg border"
          style={{ backgroundColor: theme.colors.surface.primary, borderColor: theme.colors.border.primary }}
        >
          <div className="flex items-center justify-between">
            <div className="text-sm" style={{ color: theme.colors.text.secondary }}>
              Camera requires slide context. Select a Sample and Slide to continue.
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setContextSampleId(sampleInfo?.id || '');
                  setContextSlides(availableSlides);
                  setContextSlideId(selectedSlide?.id || '');
                  setIsContextConfigOpen(true);
                }}
                className="px-3 py-1.5 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] text-sm"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                Open Config
              </button>
              <button
                onClick={() => navigate('/samples')}
                className="px-3 py-1.5 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] text-sm"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                Go to Slides
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera Status Banner */}
      {!isConnected && (
        <div 
          className="p-4 rounded-lg border border-yellow-200"
          style={{ backgroundColor: '#fef3c7' }}
        >
          <div className="flex items-center space-x-3">
            <span className="text-2xl">⚠️</span>
            <div className="flex-1">
              <h3 className="font-medium text-yellow-800">No Camera Connected</h3>
              <p className="text-sm text-yellow-700">
                Connect a camera to begin capturing. You can connect directly here or manage devices in Settings.
              </p>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={openCameraSelector}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
                title="Connect a camera now"
              >
                Connect Camera
              </button>
              <button
                onClick={() => navigate('/settings')}
                className="px-4 py-2 bg-yellow-100 text-yellow-800 rounded-lg hover:bg-yellow-200"
                title="Open Settings to manage devices"
              >
                Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Camera Status Bar */}
      {isConnected && currentCamera && (
        <div 
          className="p-3 rounded border mb-3"
          style={{ 
            backgroundColor: theme.colors.surface.primary,
            borderColor: theme.colors.border.primary
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                <span className="text-sm font-medium text-green-600">Connected</span>
              </div>
              <div className="text-sm" style={{ color: theme.colors.text.secondary }}>
                {currentCamera.name} • {currentCamera.resolution}
              </div>
            </div>
            
            {/* Start Preview button removed - preview starts automatically */}
            {!isPreviewActive && isLoading && (
              <div className="text-blue-600 text-sm" aria-live="polite">
                <span className={prefersReducedMotion ? '' : 'animate-pulse'}>Starting camera preview...</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Live Preview - Maximum Size */}
      <div 
        className="p-4 rounded-2xl border"
        style={{ 
          backgroundColor: theme.colors.surface.primary,
          borderColor: theme.colors.border.primary
        }}
      >
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-semibold" style={{ color: theme.colors.text.primary }}>
              Live Preview
            </h3>
            <div className="flex items-center space-x-2">
              {showDebugChip && (
                <span className="text-[10px] px-2 py-1 rounded-full border" style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }} title="Camera debug">
                  {`type:${debugStreamInfo?.type || (debugStreamInfo?.useWebAPI ? 'web' : 'n/a')} · view:${cameraContentType}`}
                </span>
              )}
              {/* Pause/Resume control removed for streamlined UX */}
              {isPreviewActive && (
                <div className="flex items-center space-x-2 text-xs">
                  <span style={{ color: theme.colors.text.secondary }}>Frame Skip:</span>
                  <select
                    value={frameSkipInterval}
                    onChange={(e) => {
                      const interval = parseInt(e.target.value);
                      setFrameSkipInterval(interval);
                      window.electronAPI.setFrameSkip(interval);
                    }}
                    className="px-2 py-1 border rounded text-xs"
                    style={{ 
                      borderColor: theme.colors.border.primary,
                      backgroundColor: theme.colors.surface.primary,
                      color: theme.colors.text.primary
                    }}
                  >
                    <option value="1">Every frame</option>
                    <option value="5">Every 5th</option>
                    <option value="10">Every 10th</option>
                    <option value="20">Every 20th</option>
                    <option value="50">Every 50th</option>
                  </select>
                </div>
              )}
            </div>
          </div>
          
          {/* Framed Live Feed with Controls */}
          <div 
            className="border rounded-2xl p-4 shadow-sm relative"
            style={{
              backgroundColor: theme.colors.surface.secondary,
              borderColor: theme.colors.border.primary
            }}
          >
            {/* Top Control Bar */}
            {isPreviewActive && (
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-200">
                <div className="flex items-center space-x-4">
                  <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Position:</span>
                  <span className="px-3 py-1 rounded-full border text-xs font-semibold"
                        style={{
                          borderColor: 'var(--color-primary)',
                          color: 'var(--color-primary)',
                          backgroundColor: 'color-mix(in oklab, var(--color-primary) 12%, transparent)'
                        }}
                  >
                    {captureSession.currentGridPosition}
                  </span>
                  <span className="text-sm font-medium" style={{ color: theme.colors.text.primary }}>Depth:</span>
                  <span className="px-3 py-1 rounded-full border text-xs font-semibold"
                        style={{
                          borderColor: 'var(--color-primary)',
                          color: 'var(--color-primary)',
                          backgroundColor: 'color-mix(in oklab, var(--color-primary) 12%, transparent)'
                        }}
                  >
                    {captureSession.currentDepth}μm
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      setContextSampleId(sampleInfo?.id || '');
                      setContextSlides(availableSlides);
                      setContextSlideId(selectedSlide?.id || '');
                      setIsContextConfigOpen(true);
                    }}
                    className="px-3 py-2 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] text-sm"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                    title="Configure Sample & Slide"
                  >
                    Config
                  </button>
                  <button
                    onClick={() => setShowCompleteSlideModal(true)}
                    className="px-3 py-2 rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] text-sm"
                    style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                    title="Manually mark slide as complete"
                  >
                    Complete Slide
                  </button>
                </div>
              </div>
            )}

            {/* Large Video Container - Optimized for maximum viewing */}
            <div className="camera-preview-wrapper relative w-full max-w-6xl mx-auto" style={{ aspectRatio: '4 / 3', minHeight: '420px', maxHeight: '72vh' }}>
                <ErrorBoundary
                  resetKey={`${isConnected}-${isPreviewActive}-${cameraContentType}-${canvasId}`}
                  fallback={
                  <div className="p-4 rounded-lg border bg-red-50 border-red-200">
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-red-700">Preview failed to render. Try reconnecting.</div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => startPreview()}
                          className="px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                        >Retry Preview</button>
                        <button
                          onClick={openCameraSelector}
                          className="px-3 py-1.5 border rounded text-sm"
                          style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
                        >Connect Camera</button>
                      </div>
                    </div>
                  </div>
                }
                >
                  <div 
                    ref={cameraContainerRef}
                    id="camera-preview-container" 
                    className="w-full h-full bg-black rounded-2xl border flex items-center justify-center mb-3 overflow-hidden" 
                    style={{ position: 'relative', borderColor: theme.colors.border.primary }}
                  >
                {/* Camera Health Monitor - Overlays status indicator */}
                <CameraHealthMonitor 
                  isPreviewActive={isPreviewActive} 
                  isConnected={isConnected} 
                  engine={enginePreference}
                  deviceLabel={currentCamera?.name}
                  targetFps={previewFps}
                  onReconnect={() => startPreview()} 
                />
                {/* Capture success pulse overlay */}
                {isPreviewActive && showCapturePulse && !prefersReducedMotion && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    aria-hidden="true"
                    style={{
                      background:
                        'radial-gradient(120px 120px at 20px 20px, color-mix(in oklab, var(--color-primary) 35%, transparent) 0%, transparent 70%)',
                      animation: 'dsai-pulse 700ms ease-out'
                    }}
                  />
                )}
                {/* Subtle accent bar on the left edge */}
                {isPreviewActive && (
                  <div
                    className={`${prefersReducedMotion ? '' : 'nav-accent'} absolute left-0 top-0 bottom-0 w-1 rounded-l-xl pointer-events-none`}
                    aria-hidden="true"
                  />
                )}
                {/* Current device + quick switch */}
                {isConnected && (
                  <div className="absolute top-2 left-2 z-10 px-2 py-1 rounded text-xs bg-gray-900/70 text-white flex items-center gap-2">
                    <span>{currentCamera?.name || 'Camera'}</span>
                    <button className="px-2 py-0.5 rounded border border-gray-700" onClick={openCameraSelector}>Switch</button>
                  </div>
                )}
                {cameraContentType === 'video' && isPreviewActive ? (
                  <video
                    ref={videoElementRef}
                    id="camera-preview"
                    autoPlay
                    muted
                    playsInline
                    className="max-w-full max-h-full object-contain rounded"
                    style={{ 
                      backgroundColor: 'var(--color-surface-secondary)',
                      width: 'auto',
                      height: 'auto'
                    }}
                  >
                    Your browser does not support video playback.
                  </video>
                ) : cameraContentType === 'canvas' && isPreviewActive ? (
                  <canvas
                    ref={canvasElementRef}
                    id={canvasId}
                    className="max-w-full max-h-full object-contain rounded"
                    style={{
                      backgroundColor: '#000',
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain'
                    }}
                  />
                ) : (
                  <div className="text-center text-gray-500">
                    <span className="text-4xl mb-2 block">📷</span>
                    <p>Camera not connected</p>
                    <div className="mt-3 flex items-center justify-center space-x-2">
                      <button
                        onClick={openCameraSelector}
                        className="px-3 py-1 text-sm rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      >
                        Connect Camera
                      </button>
                      <button
                        onClick={() => navigate('/settings?tab=camera')}
                        className="px-3 py-1 text-sm rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary, backgroundColor: theme.colors.surface.primary }}
                      >
                        Open Settings
                      </button>
                    </div>
                  </div>
                )}
                {/* Shortcut hints overlay */}
                {showShortcutHints && (
                  <div
                    className={`absolute bottom-2 right-2 text-xs bg-white/85 backdrop-blur-sm border rounded-md px-2 py-1 shadow-sm ${prefersReducedMotion ? '' : 'transition-opacity duration-500'} ${showShortcutHints ? 'opacity-100' : 'opacity-0'}`}
                    style={{ borderColor: theme.colors.border.primary }}
                  >
                    <span className="mr-2">Shortcuts:</span>
                    <span className="mr-1"><kbd className="px-1 py-0.5 bg-gray-200 rounded">C</kbd> Capture</span>
                    <span className="mr-1"><kbd className="px-1 py-0.5 bg-gray-200 rounded">V</kbd> 5s Video</span>
                    <span><kbd className="px-1 py-0.5 bg-gray-200 rounded">N</kbd> Next</span>
                  </div>
                )}
                </div>
              </ErrorBoundary>
            </div>

            {/* Quick Actions - moved above Organism Selector */}
            {isPreviewActive && (
              <div className="pt-2 border-t border-gray-200 mb-3">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm" style={{ color: theme.colors.text.primary }}>Quick Actions:</span>
                    <div className="hidden md:flex items-center gap-3 text-xs text-gray-500">
                      <span>Press <kbd className="px-1 py-0.5 bg-gray-200 rounded">N</kbd> for Next Frame</span>
                    </div>
                  </div>
                  {/* Tip: encourage tagging before capture/video */}
                  <div className="text-xs mt-1" style={{ color: theme.colors.text.secondary }}>
                    Tip: Tag organisms first, then capture or record video for best results.
                  </div>
                  {/* Evenly sized action buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-2">
                    <button
                      onClick={captureCurrentFrame}
                      onMouseEnter={() => setHoveredAction('capture')}
                      onMouseLeave={() => setHoveredAction(null)}
                      disabled={!isPreviewActive || isCaptureBusy || !capturePrereqsMet}
                      className="h-10 min-w-[120px] px-3 rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center justify-center gap-2"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      title={!capturePrereqsMet ? 'Select a Sample and Slide to enable Capture' : 'Capture Frame (C)'}
                    >
                      <IconCapture disabled={!isPreviewActive || isCaptureBusy || !capturePrereqsMet} hover={hoveredAction === 'capture'} />
                      <span>Capture</span>
                    </button>
                    <button
                      onClick={() => captureVideo(5)}
                      onMouseEnter={() => setHoveredAction('video')}
                      onMouseLeave={() => setHoveredAction(null)}
                      disabled={!isPreviewActive || isLoading || !capturePrereqsMet}
                      className="h-10 min-w-[120px] px-3 rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center justify-center gap-2"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      title={!capturePrereqsMet ? 'Select a Sample and Slide to enable Video Recording' : 'Record Video 5s (V)'}
                    >
                      <IconVideo disabled={!isPreviewActive || isLoading || !capturePrereqsMet} hover={hoveredAction === 'video'} />
                      <span>Video (5s)</span>
                    </button>
                    <button
                      onClick={captureAndMoveToNextFrame}
                      onMouseEnter={() => setHoveredAction('next')}
                      onMouseLeave={() => setHoveredAction(null)}
                      disabled={!isPreviewActive || isCaptureBusy || !capturePrereqsMet}
                      className="h-10 min-w-[120px] px-3 rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center justify-center gap-2"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      title={!capturePrereqsMet ? 'Select a Sample and Slide to enable Capture' : 'Capture and move to next frame'}
                    >
                      <IconNext disabled={!isPreviewActive || isCaptureBusy || !capturePrereqsMet} hover={hoveredAction === 'next'} />
                      <span>Next Frame</span>
                    </button>
                    <button
                      onClick={() => setShowPositionSelector(!showPositionSelector)}
                      onMouseEnter={() => setHoveredAction('position')}
                      onMouseLeave={() => setHoveredAction(null)}
                      className="h-10 min-w-[120px] px-3 rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)] text-sm flex items-center justify-center gap-2"
                      style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary, backgroundColor: theme.colors.surface.primary }}
                      title="Open Grid Map"
                    >
                      <IconPosition hover={hoveredAction === 'position'} />
                      <span>Grid Map</span>
                    </button>
                  </div>
                  {/* Engine & FPS moved to Live Camera Controls */}
                </div>
              </div>
            )}

            {/* Organism Selector */}
            {isPreviewActive && (
              <div className="mt-3">
                <div className="px-3 py-2 rounded-xl border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}>
                  <div className="flex items-center justify-between">
                    {/* Label + chips inline with wrap */}
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-sm" style={{ color: theme.colors.text.primary }}>Tag Organisms:</span>
                      {[
                        { name: 'Bacteria' },
                        { name: 'Fungi' },
                        { name: 'Amoebae' },
                        { name: 'Flagellates' },
                        { name: 'Nematodes' },
                        { name: 'Actinobacteria' },
                        { name: 'Ciliates' },
                      ].map((org) => {
                        const isSelected = selectedOrganisms.includes(org.name);
                        return (
                          <button
                            key={org.name}
                            onClick={() => {
                              setSelectedOrganisms((prev) => {
                                const next = prev.includes(org.name)
                                  ? prev.filter((o) => o !== org.name)
                                  : [...prev, org.name];
                                if (!prev.includes(org.name)) {
                                  setOrganismDetails((d) => {
                                    const base = getDefaultOrganismDetails(org.name);
                                    // Auto-create first instance for smoother UX
                                    if (org.name === 'Fungi') {
                                      return { ...d, [org.name]: { ...(base || {}), instances: [{}] } };
                                    }
                                    if (org.name === 'Amoebae') {
                                      return { ...d, [org.name]: { ...(base || {}), instances: [{ type: '', count: 1 }] } };
                                    }
                                    return { ...d, [org.name]: base };
                                  });
                                } else {
                                  setOrganismDetails((d) => {
                                    const copy = { ...d };
                                    delete copy[org.name];
                                    return copy;
                                  });
                                }
                                return next;
                              });
                            }}
                            className={`px-2.5 py-1.5 text-xs rounded-full border transition-all focus-visible:ring-2 focus-visible:outline-none ${isSelected ? 'chip-selected' : ''}`}
                            style={{
                              borderColor: isSelected ? '#c77dff' : theme.colors.border.primary,
                              color: isSelected ? '#c77dff' : theme.colors.text.secondary,
                              backgroundColor: isSelected ? 'rgba(199, 125, 255, 0.1)' : theme.colors.surface.primary,
                              boxShadow: isSelected ? '0 0 15px rgba(199, 125, 255, 0.2)' : 'none'
                            }}
                            aria-pressed={isSelected}
                            title={org.name}
                          >
                            {org.name}
                          </button>
                        );
                      })}
                    </div>
                    {/* Clear button aligned to the right */}
                    <div className="flex items-center gap-2 text-xs" style={{ color: theme.colors.text.secondary }}>
                      <button
                        onClick={() => setSelectedOrganisms([])}
                        className="px-2 py-1 rounded-md border transition-colors hover:ring-1 hover:ring-[var(--color-primary)]"
                        style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.secondary }}
                        title="Clear tags"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  {/* Organism Details Form */}
                  {selectedOrganisms.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                      {selectedOrganisms.map((org) => {
                        const details = organismDetails[org] || getDefaultOrganismDetails(org);
                        const metrics: string[] = (() => {
                          if (org === 'Fungi') {
                            const inst = (details.instances || []) as any[];
                            const dVals = inst.map(i => parseFloat(i.diameterUm)).filter(v => !isNaN(v));
                            const lVals = inst.map(i => parseFloat(i.lengthUm)).filter(v => !isNaN(v));
                            const avg = (arr: number[]) => arr.length ? Math.round((arr.reduce((a,b)=>a+b,0)/arr.length)*10)/10 : undefined;
                            const parts = [`Instances: ${inst.length}`];
                            const ad = avg(dVals); const al = avg(lVals);
                            if (ad !== undefined) parts.push(`ØD: ${ad}μm`);
                            if (al !== undefined) parts.push(`ØL: ${al}μm`);
                            const septateCount = inst.filter(i => !!i.septate).length;
                            if (inst.length > 0) parts.push(`Septate: ${Math.round((septateCount/inst.length)*100)}%`);
                            return parts;
                          }
                          if (org === 'Bacteria') {
                            const types = details.types || [];
                            return [`Types: ${types.length}/4`];
                          }
                          if (org === 'Amoebae') {
                            const inst = (details.instances || []) as any[];
                            const testate = inst.filter(i => i.type === 'Testate').length;
                            const naked = inst.filter(i => i.type === 'Naked').length;
                            const parts = [`Instances: ${inst.length}`];
                            if (testate + naked > 0) parts.push(`T:N ${testate}:${naked}`);
                            return parts;
                          }
                          if (org === 'Nematodes') {
                            const parts = [] as string[];
                            if (details.feedingType) parts.push(String(details.feedingType));
                            if (typeof details.count === 'number') parts.push(`Count: ${details.count}`);
                            if (details.objective) parts.push(`Obj: ${details.objective}`);
                            if (details.reviewMag) parts.push(`Mag: ${details.reviewMag}`);
                            return parts;
                          }
                          if (org === 'Flagellates' || org === 'Ciliates') {
                            return [typeof details.count === 'number' ? `Count: ${details.count}` : 'Count: 0'];
                          }
                          if (org === 'Actinobacteria') {
                            const parts = [] as string[];
                            if (details.lengthUm) parts.push(`L: ${details.lengthUm}μm`);
                            if (details.diameterUm) parts.push(`D: ${details.diameterUm}μm`);
                            if (typeof details.count === 'number') parts.push(`Count: ${details.count}`);
                            return parts;
                          }
                          return [];
                        })();
                        const spark: { values: number[]; type: 'diameter' | 'length' | 'count' | null; trendUp?: boolean; trendDown?: boolean } = (() => {
                          if (org === 'Fungi') {
                            const inst = (details.instances || []) as any[];
                            const dVals = inst.map(i => parseFloat(i.diameterUm)).filter(v => !isNaN(v));
                            const lVals = inst.map(i => parseFloat(i.lengthUm)).filter(v => !isNaN(v));
                            const vals = dVals.length >= 2 ? dVals : (lVals.length >= 2 ? lVals : []);
                            const trendUp = vals.length >= 2 ? vals[vals.length - 1] > vals[0] : false;
                            const trendDown = vals.length >= 2 ? vals[vals.length - 1] < vals[0] : false;
                            return { values: vals, type: dVals.length >= 2 ? 'diameter' : (lVals.length >= 2 ? 'length' : null), trendUp, trendDown };
                          }
                          if (org === 'Actinobacteria') {
                            const vals: number[] = [];
                            if (details.lengthUm) {
                              const v = parseFloat(details.lengthUm);
                              if (!isNaN(v)) vals.push(v);
                            }
                            // Single value does not produce sparkline
                            return { values: [], type: null };
                          }
                          return { values: [], type: null };
                        })();
                        return (
                          <div 
                            key={org} 
                            className="p-3 rounded-lg border transition-all" 
                            style={{ 
                              borderColor: theme.colors.border.primary, 
                              backgroundColor: theme.colors.surface.primary,
                              boxShadow: '0 0 0 rgba(199, 125, 255, 0)'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = '#c77dff';
                              e.currentTarget.style.boxShadow = '0 0 15px rgba(199, 125, 255, 0.15)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = theme.colors.border.primary;
                              e.currentTarget.style.boxShadow = '0 0 0 rgba(199, 125, 255, 0)';
                            }}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="text-xs font-semibold" style={{ color: theme.colors.text.primary }}>{org} Details</div>
                              {metrics.length > 0 && (
                                <div className="flex items-center flex-wrap gap-1">
                                  {metrics.map((m, i) => (
                                    <span key={i} className="px-2 py-0.5 text-[10px] rounded-full border" style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}>
                                      {m}
                                    </span>
                                  ))}
                                  {spark.values.length >= 2 && (
                                    <span className="inline-flex items-center gap-1 ml-1">
                                      <SparklineMini values={spark.values} />
                                      <IconTrendUp up={spark.trendUp} down={spark.trendDown} />
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            {renderOrganismDetailsFields(org)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

                {/* Camera Selection Modal */}
                <SelectionModal
                  isOpen={showCameraSelector}
                  onClose={() => setShowCameraSelector(false)}
                  title="Select Camera"
                  items={availableCameras}
                  onSelect={(item) => {
                    setSelectedCamera(item);
                    connectSelectedCamera(item.id);
                  }}
                  isLoading={false}
                  selectedItem={selectedCamera ?? undefined}
                />

            {/* Bottom Control Bar removed (moved above) */}

            {/* Context Bar */}
            <div className="mt-3">
              <div className="bg-gray-800 text-white px-3 py-2 rounded-lg">
                <div className="flex flex-nowrap items-center gap-4 text-[11px] leading-normal overflow-x-auto">
                  <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
                    <span className="text-gray-300">Live:</span>
                    <span className="font-medium">800×600</span>
                    <span className="text-gray-400">·</span>
                    <span className="font-medium">~3 FPS</span>
                  </div>
                  <div className="flex items-center gap-1 whitespace-nowrap shrink-0 min-w-0">
                    <span className="text-gray-300">Sample:</span>
                    <span className="font-medium truncate max-w-[120px] sm:max-w-[160px]">{sampleInfo?.name || 'None'}</span>
                  </div>
                  <div className="flex items-center gap-1 whitespace-nowrap shrink-0 min-w-0">
                    <span className="text-gray-300">Slide:</span>
                    <span className="font-medium truncate max-w-[120px] sm:max-w-[160px]">{selectedSlide?.name || selectedSlide?.slide_number || 'None'}</span>
                  </div>
                  <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
                    <span className="text-gray-300">Position:</span>
                    <span className="font-medium">{captureSession.currentGridPosition}</span>
                  </div>
                  <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
                    <span className="text-gray-300">Depth:</span>
                    <span className="font-medium">{captureSession.currentDepth}μm</span>
                  </div>
                  {slideSettings?.totalMagnification && (
                    <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
                      <span className="text-gray-300">Mag:</span>
                      <span className="font-medium">{slideSettings.totalMagnification}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Grid Map Dropdown */}
            {showPositionSelector && (
              <div className="absolute bottom-20 right-4 z-50">
                <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3">
                  <div className="mb-2 text-[11px] max-w-[280px]" style={{ color: theme.colors.text.secondary }}>
                    Tip: Use <span className="font-medium">Next Frame</span> to follow the grid automatically. Open Grid Map to jump back or correct alignment. Move the physical slide in the same grid order (A1→A2→…→A5, then B1→…) to stay aligned with the system.
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {['A1', 'A2', 'A3', 'A4', 'A5',
                      'B1', 'B2', 'B3', 'B4', 'B5',
                      'C1', 'C2', 'C3', 'C4', 'C5',
                      'D1', 'D2', 'D3', 'D4', 'D5',
                      'E1', 'E2', 'E3', 'E4', 'E5'].map((pos) => (
                      <button
                        key={pos}
                        onClick={() => changeGridPosition(pos)}
                        className={`w-8 h-8 text-xs rounded-md border transition-all hover:ring-1 hover:ring-[var(--color-primary)] ${
                          pos === captureSession.currentGridPosition
                            ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)] border-[var(--color-primary)]'
                            : 'bg-transparent text-gray-700 border-gray-300'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>



          {/* Live Camera Controls - Real-time adjustments while viewing feed */}
          <div className="mt-3">
            <LiveCameraControls 
              isConnected={isConnected}
              isPreviewActive={isPreviewActive}
              enginePreference={enginePreference}
              previewFps={previewFps}
              currentCameraId={currentCamera?.id}
              onEngineChange={(val) => setEnginePreference(val)}
              onFpsChange={(fps) => setPreviewFps(fps)}
            />
          </div>

          {/* Media Review Panel */}
          {isPreviewActive && (
            <div className="mt-4">
              <div className="px-3 py-2 rounded-2xl border" style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm" style={{ color: theme.colors.text.primary }}>Media Review</span>
                    <button
                      onClick={async () => {
                        try {
                          if (!sampleInfo?.id || !selectedSlide?.id) return;
                          const media = await window.electronAPI.getMediaForSlide(sampleInfo.id, selectedSlide.id);
                          setReviewMediaItems(media || []);
                          setShowMediaReview(true);
                        } catch (e) {
                          console.warn('Failed to load media for review:', e);
                        }
                      }}
                      className="px-2 py-1 text-xs rounded-md border"
                      style={{ borderColor: theme.colors.border.primary }}
                    >
                      Load
                    </button>
                  </div>
                  <button
                    onClick={() => setShowMediaReview(!showMediaReview)}
                    className="px-2 py-1 text-xs rounded-md border"
                    style={{ borderColor: theme.colors.border.primary }}
                  >
                    {showMediaReview ? 'Hide' : 'Show'}
                  </button>
                </div>
                {showMediaReview && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>Recent Media</div>
                      <div className="max-h-48 overflow-auto border rounded p-2" style={{ borderColor: theme.colors.border.primary }}>
                        {reviewMediaItems.length === 0 ? (
                          <div className="text-xs" style={{ color: theme.colors.text.secondary }}>No media loaded</div>
                        ) : reviewMediaItems.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => { setSelectedReviewMedia(m); setReviewOrganismDetails({}); }}
                            className={`w-full text-left text-xs px-2 py-1 rounded ${selectedReviewMedia?.id === m.id ? 'bg-[var(--color-primary)]/10' : ''}`}
                          >
                            {m.filePath?.split('/').pop() || m.filename || m.id}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs mb-2" style={{ color: theme.colors.text.secondary }}>Edit Organisms</div>
                      {selectedReviewMedia ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {['Bacteria','Fungi','Amoebae','Flagellates','Nematodes','Actinobacteria','Ciliates'].map((org) => {
                              const isSelected = !!reviewOrganismDetails[org];
                              return (
                                <button
                                  key={org}
                                  onClick={() => {
                                    setReviewOrganismDetails((d) => ({ ...d, [org]: d[org] ?? getDefaultOrganismDetails(org) }));
                                  }}
                                  className={`px-2.5 py-1.5 text-xs rounded-full border ${isSelected ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)] border-[var(--color-primary)]' : ''}`}
                                  style={{ borderColor: theme.colors.border.primary }}
                                >
                                  {org}
                                </button>
                              );
                            })}
                          </div>
                          <div className="space-y-2">
                            {Object.keys(reviewOrganismDetails).map((org) => (
                              <div key={org} className="p-2 rounded border" style={{ borderColor: theme.colors.border.primary }}>
                                <div className="text-xs font-semibold mb-2" style={{ color: theme.colors.text.primary }}>{org} Details</div>
                                {renderReviewDetailsFields(org)}
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-end">
                            <button
                              onClick={async () => {
                                try {
                                  const mediaId = selectedReviewMedia.id;
                                  for (const orgName of Object.keys(reviewOrganismDetails)) {
                                    const details = reviewOrganismDetails[orgName];
                                    if (orgName === 'Fungi' && details?.instances?.length) {
                                      for (const inst of details.instances) {
                                        await window.electronAPI.createOrganismAnnotation({
                                          media_id: mediaId,
                                          taxon_id: orgName,
                                          name: orgName,
                                          confidence: 0.5,
                                          tags: [
                                            'user-selected',
                                            ...(inst.diameterUm ? [`fungi:diameter=${inst.diameterUm}um`] : []),
                                            ...(inst.lengthUm ? [`fungi:length=${inst.lengthUm}um`] : []),
                                            ...(inst.colorless ? ['fungi:colorless'] : inst.color ? [`fungi:color=${String(inst.color).toLowerCase()}`] : []),
                                            ...(inst.septate ? ['fungi:septate'] : [])
                                          ]
                                        });
                                      }
                                      await window.electronAPI.createOrganismAnnotation({ media_id: mediaId, taxon_id: orgName, name: orgName, confidence: 0.5, tags: generateOrganismTags(orgName, details) });
                                    } else if (orgName === 'Amoebae' && details?.instances?.length) {
                                      for (const inst of details.instances) {
                                        await window.electronAPI.createOrganismAnnotation({ media_id: mediaId, taxon_id: orgName, name: orgName, confidence: 0.5, tags: ['user-selected', ...(inst.type ? [`amoebae:${String(inst.type).toLowerCase()}`] : [])] });
                                      }
                                      await window.electronAPI.createOrganismAnnotation({ media_id: mediaId, taxon_id: orgName, name: orgName, confidence: 0.5, tags: generateOrganismTags(orgName, details) });
                                    } else {
                                      await window.electronAPI.createOrganismAnnotation({ media_id: mediaId, taxon_id: orgName, name: orgName, confidence: 0.5, tags: generateOrganismTags(orgName, details) });
                                    }
                                  }
                                  // Clear review state after save
                                  setReviewOrganismDetails({});
                                } catch (e) {
                                  console.warn('Failed to save review annotations:', e);
                                }
                              }}
                              className="px-3 py-1.5 text-xs rounded-md border"
                              style={{ borderColor: theme.colors.border.primary }}
                            >
                              Save Annotations
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs" style={{ color: theme.colors.text.secondary }}>Select a media item to edit</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
      </div>







      {/* Enhanced Grid Modal */}
      <EnhancedGridModal
        isOpen={showFrameGrid}
        onClose={() => setShowFrameGrid(false)}
        slideId={selectedSlide?.id || ''}
        sampleId={sampleInfo?.id || ''}
        currentGridPosition={captureSession.currentGridPosition}
        onGridPositionSelect={(gridPosition) => {
          setCaptureSession(prev => ({
            ...prev,
            currentGridPosition: gridPosition,
            currentDepth: 50,
          }));
        }}
        media={[]} // Add empty media array to satisfy the type requirement
        mode={gridModalMode}
        onAddExtraFrame={(gridPosition) => {
          setCaptureSession(prev => ({
            ...prev,
            currentGridPosition: gridPosition,
          }));
          captureCurrentFrame();
        }}
      />

      {/* Deprecated standalone sample selector retained for deep links, but hidden behind Config */}
      <SelectionModal
        isOpen={isSampleModalOpen}
        onClose={() => setIsSampleModalOpen(false)}
        title="Select Sample"
        items={allSamples}
        onSelect={(sample) => {
          loadSampleContext(sample.id, null, null);
          setIsSampleModalOpen(false);
        }}
        onCreateNew={() => {
          setIsSampleModalOpen(false);
          setIsCreateSampleModalOpen(true);
        }}
      />

      <CreateSampleModal
        isOpen={isCreateSampleModalOpen}
        onClose={() => setIsCreateSampleModalOpen(false)}
        onSampleCreated={(newSample) => {
          setAllSamples(prev => [newSample, ...prev]);
          loadSampleContext(newSample.id, null, null);
          setIsCreateSampleModalOpen(false);
        }}
      />

      {/* Deprecated standalone slide selector retained for deep links, but hidden behind Config */}
      <SelectionModal
        isOpen={isSlideModalOpen}
        onClose={() => setIsSlideModalOpen(false)}
        title="Select Slide"
        items={availableSlides.map(s => ({ id: s.id, name: s.name || `Slide ${s.slide_number}` }))}
        onSelect={(slide) => {
          const selected = availableSlides.find(s => s.id === slide.id);
          setSelectedSlide(selected);
          setCaptureSession(prev => ({ ...prev, slideId: slide.id }));
          setIsSlideModalOpen(false);
        }}
        onCreateNew={() => {
          // TODO: Implement slide creation
          console.log('Create new slide');
        }}
      />

      {/* Unified Context Config Modal */}
      {isContextConfigOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4" style={{ backgroundColor: theme.colors.surface.primary }}>
            <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
              Configure Sample & Slide
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Sample</label>
                <select
                  value={contextSampleId}
                  onChange={async (e) => {
                    const sid = e.target.value;
                    setContextSampleId(sid);
                    if (sid) {
                      try {
                        const slides = await window.electronAPI.getSlides(sid);
                        setContextSlides(slides);
                        setContextSlideId(slides[0]?.id || '');
                      } catch (_) {
                        setContextSlides([]);
                        setContextSlideId('');
                      }
                    } else {
                      setContextSlides([]);
                      setContextSlideId('');
                    }
                  }}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                >
                  <option value="">Select a sample...</option>
                  {allSamples.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>Slide</label>
                <select
                  value={contextSlideId}
                  onChange={(e) => setContextSlideId(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  disabled={!contextSampleId}
                >
                  <option value="">{contextSampleId ? 'Select a slide...' : 'Select a sample first'}</option>
                  {contextSlides.map(s => (
                    <option key={s.id} value={s.id}>{s.name || `Slide ${s.slide_number}`}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <button onClick={() => setIsContextConfigOpen(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800">Cancel</button>
              <button
                onClick={async () => {
                  try {
                    if (!contextSampleId || !contextSlideId) return;
                    await loadSampleContext(contextSampleId, contextSlideId, captureSession.currentGridPosition);
                    setIsContextConfigOpen(false);
                  } catch (err) {
                    console.error('Failed to apply context:', err);
                  }
                }}
                className="px-4 py-2 rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] transition-all"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modern Floating Control Panel */}
      {showQuickControls && (
        <div className="fixed top-4 right-4 z-50">
          <div className="bg-white/90 backdrop-blur-sm rounded-lg shadow-lg border border-gray-200 p-4 min-w-[280px]">
            {/* Header with toggle */}
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Quick Controls</h3>
              <button
                onClick={() => setShowQuickControls(false)}
                className="text-gray-400 hover:text-gray-600 text-lg"
              >
                ×
              </button>
            </div>

            {/* Sample & Slide Info */}
            <div className="space-y-2 mb-4">
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-500">Sample:</span>
                <span className="text-sm font-medium text-gray-700">
                  {sampleInfo?.name || 'None Selected'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-500">Slide:</span>
                <span className="text-sm font-medium text-gray-700">
                  {selectedSlide?.name || selectedSlide?.slide_number || 'None Selected'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-500">Position:</span>
                <span className="text-sm font-medium text-gray-700">
                  {captureSession.currentGridPosition}
                </span>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                onClick={createQuickSlide}
                disabled={!sampleInfo || isLoading}
                className="flex items-center justify-center space-x-1 px-3 py-2 bg-blue-500 text-white text-xs rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>➕</span>
                <span>New Slide</span>
              </button>
              
              <button
                onClick={() => setShowPositionSelector(!showPositionSelector)}
                className="flex items-center justify-center space-x-1 px-3 py-2 bg-green-500 text-white text-xs rounded-md hover:bg-green-600"
              >
                <span>📍</span>
                <span>Grid Map</span>
              </button>
            </div>

            {/* Frame Navigation */}
            <div className="mb-4">
              <button
                onClick={moveToNextFrame}
                disabled={!isPreviewActive}
                className="w-full bg-blue-600 text-white px-3 py-2 text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                <span>➡️</span>
                <span>Next Frame</span>
              </button>
              <div className="text-xs text-gray-500 mt-1 text-center">
                {captureSession.currentGridPosition} → Next
              </div>
              <div className="text-xs text-gray-400 mt-1 text-center">
                Press <kbd className="px-1 py-0.5 bg-gray-200 rounded text-xs">N</kbd> for quick access
              </div>
            </div>

            {/* Depth Control */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Depth:</span>
                <span className="text-sm font-medium text-gray-700">
                  {captureSession.currentDepth}μm
                </span>
              </div>
              <div className="flex space-x-1">
                {[50, 100, 150, 200].map((depth) => (
                  <button
                    key={depth}
                    onClick={() => changeDepth(depth)}
                    className={`flex-1 px-2 py-1 text-xs rounded ${
                      captureSession.currentDepth === depth
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    {depth}μm
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      
      {/* Complete Slide Confirm Modal */}
      {showCompleteSlideModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4" style={{ backgroundColor: theme.colors.surface.primary }}>
            <h2 className="text-lg font-semibold mb-3" style={{ color: theme.colors.text.primary }}>Complete Slide Analysis</h2>
            <p className="text-sm mb-4" style={{ color: theme.colors.text.secondary }}>
              It’s recommended to capture media across the entire grid (A1–E5) before completion. You can mark this slide as complete now, or continue capturing.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowCompleteSlideModal(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800">Cancel</button>
              <button
                onClick={() => {
                  try {
                    if (selectedSlide?.id) {
                      window.localStorage.setItem(`dsai.slide.status.${selectedSlide.id}`, 'completed');
                    }
                  } catch (_) {}
                  setShowCompleteSlideModal(false);
                  setCaptureStatus('✅ Slide analysis marked complete');
                  setTimeout(() => setCaptureStatus(null), 2500);
                  // Route back to Samples to create the next slide
                  navigate('/samples');
                }}
                className="px-4 py-2 rounded-xl border hover:ring-1 hover:ring-[var(--color-primary)] transition-all"
                style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
              >
                Mark Complete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Controls Toggle Button */}
      {!showQuickControls && (
        <button
          onClick={() => setShowQuickControls(true)}
          className="fixed top-4 right-4 z-50 p-2 rounded-full border shadow-sm transition-all hover:ring-2 hover:ring-[var(--color-primary)]"
          style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary }}
          title="Open Quick Controls"
        >
          <IconGear />
        </button>
      )}

      
    </div>
  );
};

export default Camera;