/**
 * Desktop Heartbeat Service
 * 
 * Sends periodic heartbeat pings to the backend to indicate desktop app is online.
 * The backend updates last_desktop_heartbeat_at timestamp, which the cloud frontend
 * uses to display online/offline status in the lab hub.
 */

const HEARTBEAT_INTERVAL = 60000; // 60 seconds

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let activeLabId: string | null = null;

/**
 * Start sending periodic heartbeats for the specified lab
 */
export function startHeartbeat(labId: string): void {
  // If already running for this lab, do nothing
  if (heartbeatTimer && activeLabId === labId) {
    console.log('[Heartbeat] Already running for lab', labId);
    return;
  }

  // Stop any existing heartbeat
  stopHeartbeat();

  activeLabId = labId;
  console.log('[Heartbeat] Starting for lab', labId);

  // Send immediate heartbeat
  sendHeartbeat(labId).catch((err) => {
    console.error('[Heartbeat] Initial heartbeat failed:', err);
  });

  // Start periodic heartbeat
  heartbeatTimer = setInterval(() => {
    sendHeartbeat(labId).catch((err) => {
      console.error('[Heartbeat] Periodic heartbeat failed:', err);
    });
  }, HEARTBEAT_INTERVAL);
}

/**
 * Stop sending heartbeats
 */
export function stopHeartbeat(): void {
  if (heartbeatTimer) {
    console.log('[Heartbeat] Stopping');
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    activeLabId = null;
  }
}

/**
 * Send a single heartbeat ping to the backend
 */
async function sendHeartbeat(labId: string): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyWindow: any = window as any;
    
    if (!anyWindow?.electronAPI?.apiFetch) {
      console.warn('[Heartbeat] apiFetch not available');
      return;
    }

    const path = `/labs/${labId}/heartbeat`;
    const response = await anyWindow.electronAPI.apiFetch(path, { method: 'POST' });

    if (!response?.ok) {
      console.error('[Heartbeat] Failed:', response?.status, response?.body);
      
      // If unauthorized, stop the heartbeat service
      if (response?.status === 401 || response?.status === 403) {
        console.warn('[Heartbeat] Auth error, stopping heartbeat service');
        stopHeartbeat();
      }
      return;
    }

    console.log('[Heartbeat] ✓ Sent successfully at', response.body?.heartbeat_at);
  } catch (err) {
    console.error('[Heartbeat] Exception:', err);
  }
}

/**
 * Get current heartbeat status
 */
export function getHeartbeatStatus(): { running: boolean; labId: string | null } {
  return {
    running: heartbeatTimer !== null,
    labId: activeLabId,
  };
}
