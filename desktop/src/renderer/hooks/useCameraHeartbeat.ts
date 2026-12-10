import { useEffect, useRef } from 'react';
import { cameraStreamManager } from '../services/cameraStreamManager';

interface HeartbeatOptions {
  isPreviewActive: boolean;
  stallThresholdMs?: number; // time without frames before considering stalled
  cooldownMs?: number; // cooldown period between recovery attempts
  onRecoveryStatus?: (status: string) => void; // optional UI/status updates
}

/**
 * useCameraHeartbeat
 * Lightweight frame heartbeat monitor with guarded recovery and cooldown.
 * - Monitors incoming frame events to detect stalls.
 * - Attempts minimal recovery (re-register callback), then backend restart once per cooldown.
 * - Uses shared cameraStreamManager aggregation to avoid listener buildup.
 */
export function useCameraHeartbeat(options: HeartbeatOptions) {
  const {
    isPreviewActive,
    stallThresholdMs = 5000,
    cooldownMs = 30000,
    onRecoveryStatus,
  } = options;

  const lastFrameTimeRef = useRef<number>(Date.now());
  const recoveryInProgressRef = useRef<boolean>(false);
  const cooldownUntilRef = useRef<number>(0);
  const intervalIdRef = useRef<number | null>(null);
  const activeRef = useRef<boolean>(false);
  const stalledSamplesRef = useRef<number>(0);
  const restartCountRef = useRef<number>(0);

  useEffect(() => {
    // Only monitor when preview is active
    if (!isPreviewActive || typeof window === 'undefined' || !window.electronAPI) {
      return;
    }

    activeRef.current = true;
    lastFrameTimeRef.current = Date.now();

    // Lightweight frame listener via shared stream manager
    const frameHandler = (_event: any, _frameData: any) => {
      if (!activeRef.current) return;
      lastFrameTimeRef.current = Date.now();
    };

    let handlerRegistered = false;
    try {
      void cameraStreamManager.ensureFrameListener().catch((err) => {
        console.error('Heartbeat: error ensuring frame listener:', err);
      });
      cameraStreamManager.registerFrameHandler(frameHandler);
      handlerRegistered = true;
    } catch (err) {
      // Swallow errors; heartbeat will still run on status checks
      console.error('Heartbeat: error registering frame listener:', err);
    }

    // Periodic stall check
    intervalIdRef.current = window.setInterval(async () => {
      if (!activeRef.current) return;

      const now = Date.now();
      const last = lastFrameTimeRef.current;

      if (now - last <= stallThresholdMs) {
        restartCountRef.current = 0;
      }

      // Skip if within cooldown
      if (now < cooldownUntilRef.current) {
        return;
      }

      // If stalled beyond threshold, attempt recovery with guard
      if (now - last > stallThresholdMs && !recoveryInProgressRef.current) {
        recoveryInProgressRef.current = true;
        onRecoveryStatus?.('⚠️ Camera frames stalled — attempting recovery…');

        try {
          // Confirm stall with backend status to avoid false positives
          let backendStalled = false;
          try {
            const status = await (window.electronAPI?.getCameraStatus?.() ?? Promise.resolve(null));
            backendStalled = !status?.isPreviewActive || Boolean((status as any)?.isStalled);
          } catch (e) {
            // If status check fails, proceed cautiously
            backendStalled = true;
          }

          if (!backendStalled) {
            // Not a confirmed stall; defer recovery and reset sample counter
            stalledSamplesRef.current = 0;
            recoveryInProgressRef.current = false;
            return;
          }

          // Count consecutive stall samples; require two before restart
          stalledSamplesRef.current += 1;
          if (stalledSamplesRef.current < 2) {
            onRecoveryStatus?.('⏳ Heartbeat: confirming stall…');
            recoveryInProgressRef.current = false;
            return;
          }

          // Step 1: Try re-registering frame callback
          await window.electronAPI.setFrameCallback('camera-preview');
          onRecoveryStatus?.('🔄 Heartbeat: re-registered frame callback');

          // Give a short window to resume
          await new Promise(res => setTimeout(res, 1000));

          // If still stalled, request backend restart.
          // The Camera page's handleCameraUpdate will see isPreviewActive=true and
          // trigger its startPreview() orchestration (canvas, video, etc.).
          const stillStalled = Date.now() - lastFrameTimeRef.current > stallThresholdMs;
          if (stillStalled) {
            onRecoveryStatus?.('🛠️ Heartbeat: restarting preview (backend)…');
            try {
              await window.electronAPI?.stopCameraPreview?.();
              await new Promise(res => setTimeout(res, 500));
              await window.electronAPI?.startCameraPreview?.();
              // reset frame timer so we don't immediately re-detect stall
              lastFrameTimeRef.current = Date.now();
              restartCountRef.current += 1;

              // Repeated preview restarts mean the device/utility is wedged:
              // escalate to a full disconnect/reconnect of the saved camera.
              if (restartCountRef.current >= 3) {
                const defaultId = window.localStorage.getItem('dsai.camera.defaultId');
                if (defaultId) {
                  onRecoveryStatus?.('🔄 Heartbeat: reconnecting camera device…');
                  await window.electronAPI?.disconnectCamera?.();
                  await new Promise(res => setTimeout(res, 800));
                  await window.electronAPI?.connectCamera?.(defaultId);
                  await window.electronAPI?.startCameraPreview?.();
                  lastFrameTimeRef.current = Date.now();
                }
                restartCountRef.current = 0;
              }

              onRecoveryStatus?.('✅ Heartbeat: preview restart requested');
            } catch (restartErr) {
              console.error('Heartbeat: error during backend restart:', restartErr);
              onRecoveryStatus?.('❌ Heartbeat: restart failed');
            }

            // Enter cooldown to avoid loops
            cooldownUntilRef.current = Date.now() + cooldownMs;
            stalledSamplesRef.current = 0;
          }
        } catch (recErr) {
          console.error('Heartbeat: recovery attempt failed:', recErr);
          onRecoveryStatus?.('❌ Heartbeat: recovery attempt failed');
          // Enter cooldown to prevent rapid retries
          cooldownUntilRef.current = Date.now() + cooldownMs;
          stalledSamplesRef.current = 0;
        } finally {
          recoveryInProgressRef.current = false;
        }
      }
    }, 2000); // check every 2s

    // Cleanup: stop interval, mark inactive, and unregister local handler
    return () => {
      activeRef.current = false;
      if (handlerRegistered) {
        cameraStreamManager.unregisterFrameHandler(frameHandler);
      }
      if (intervalIdRef.current) {
        window.clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    };
  }, [isPreviewActive, stallThresholdMs, cooldownMs, onRecoveryStatus]);
}
