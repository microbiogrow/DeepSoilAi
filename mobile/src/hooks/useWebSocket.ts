import { useEffect, useState, useRef } from 'react';
import { webSocketService } from '../services/api/webSocketService';
import { AIAnalysisResult } from '../types';

interface AnalysisStatus {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress?: number;
  results?: AIAnalysisResult[];
}

export const useWebSocket = (userId: string | undefined) => {
  const [isConnected, setIsConnected] = useState(false);
  const [analysisUpdates, setAnalysisUpdates] = useState<Record<string, AnalysisStatus>>({});
  const listenersAttached = useRef(false);

  useEffect(() => {
    if (userId && !isConnected) {
      webSocketService.connect(userId);
      setIsConnected(true);

      if (!listenersAttached.current) {
        webSocketService.onAnalysisProgress((data) => {
          setAnalysisUpdates(prev => ({
            ...prev,
            [data.frame_id]: {
              status: data.status,
              progress: data.progress_percentage,
            },
          }));
        });

        webSocketService.onAnalysisComplete((data) => {
          setAnalysisUpdates(prev => ({
            ...prev,
            [data.frame_id]: {
              status: 'completed',
              results: data.results,
            },
          }));
        });
        
        listenersAttached.current = true;
      }
    }

    return () => {
      if (userId && isConnected) {
        webSocketService.disconnect();
        setIsConnected(false);
        listenersAttached.current = false;
        webSocketService.removeAllListeners('ai_analysis_progress');
        webSocketService.removeAllListeners('ai_analysis_complete');
      }
    };
  }, [userId, isConnected]);

  const subscribeToFrame = (frameId: string) => {
    webSocketService.subscribeToFrame(frameId);
  };

  const unsubscribeFromFrame = (frameId: string) => {
    webSocketService.unsubscribeFromFrame(frameId);
  };

  return { isConnected, analysisUpdates, subscribeToFrame, unsubscribeFromFrame };
}; 