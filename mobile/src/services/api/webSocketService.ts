import { io, Socket } from 'socket.io-client';
import { API_CONFIG } from '../../constants/api';
import { AIAnalysisResult } from '../../types';

// Define the shape of the data for different socket events
interface AnalysisProgressData {
  frame_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress_percentage?: number;
  estimated_completion_seconds?: number;
}

interface AnalysisCompleteData {
  frame_id: string;
  results: AIAnalysisResult[];
  total_organisms: number;
}

// Define the event listeners' signatures
type ProgressListener = (data: AnalysisProgressData) => void;
type CompletionListener = (data: AnalysisCompleteData) => void;

class WebSocketService {
  private socket: Socket | null = null;

  /**
   * Establishes a connection to the WebSocket server.
   * @param userId - The ID of the current user for authentication.
   */
  connect(userId: string) {
    if (this.socket?.connected) {
      console.log('Socket already connected.');
      return;
    }

    console.log('Connecting to WebSocket server...');
    this.socket = io(API_CONFIG.BASE_URL, {
      auth: { userId },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      console.log(`✅ WebSocket connected with ID: ${this.socket?.id}`);
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`🔌 WebSocket disconnected: ${reason}`);
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ WebSocket connection error:', error);
    });
  }

  /**
   * Disconnects from the WebSocket server.
   */
  disconnect() {
    this.socket?.disconnect();
  }

  /**
   * Subscribes to real-time analysis updates for a specific frame.
   * @param frameId - The ID of the frame to subscribe to.
   */
  subscribeToFrame(frameId: string) {
    console.log(`Subscribing to updates for frame ${frameId}...`);
    this.socket?.emit('subscribe_frame_analysis', { frame_id: frameId });
  }

  /**
   * Unsubscribes from real-time analysis updates for a specific frame.
   * @param frameId - The ID of the frame to unsubscribe from.
   */
  unsubscribeFromFrame(frameId: string) {
    console.log(`Unsubscribing from updates for frame ${frameId}...`);
    this.socket?.emit('unsubscribe_frame_analysis', { frame_id: frameId });
  }

  /**
   * Registers a listener for AI analysis progress events.
   * @param listener - The callback function to execute on progress updates.
   */
  onAnalysisProgress(listener: ProgressListener) {
    this.socket?.on('ai_analysis_progress', listener);
  }

  /**
   * Registers a listener for AI analysis completion events.
   * @param listener - The callback function to execute on completion.
   */
  onAnalysisComplete(listener: CompletionListener) {
    this.socket?.on('ai_analysis_complete', listener);
  }

  /**
   * Removes all listeners for a specific event.
   * @param eventName - The name of the event to remove listeners from.
   */
  removeAllListeners(eventName: 'ai_analysis_progress' | 'ai_analysis_complete') {
    this.socket?.removeAllListeners(eventName);
  }
}

// Export a singleton instance of the service
export const webSocketService = new WebSocketService(); 