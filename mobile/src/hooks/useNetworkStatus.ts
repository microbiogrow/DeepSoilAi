import { useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { offlineSyncService } from '../services/storage/offlineSyncService';

export const useNetworkStatus = () => {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const online = state.isConnected && state.isInternetReachable;
      setIsOnline(online || false);

      if (online) {
        console.log('App is online, attempting to sync offline changes.');
        offlineSyncService.syncWhenOnline();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return isOnline;
}; 