import { useMutation, useQuery } from '@tanstack/react-query';
import { compostService } from '../services/api/compostService';
import { CreateCompostPile } from '../../types';
import { invalidateQueries } from '../api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { db, databaseService } from '../services/storage/databaseService';
import { offlineSyncService } from '../services/storage/offlineSyncService';
import { AddReadingPayload } from '../services/api/compostService';

export const useGetCompostPileDetails = (pileId: string) => {
  return useQuery({
    queryKey: ['compostPiles', pileId],
    queryFn: async () => {
      const response = await compostService.getCompostPileDetails(pileId);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch compost pile details');
      }
      return response.data;
    },
    enabled: !!pileId,
  });
};

export const useCompostPiles = () => {
  return useQuery({
    queryKey: ['compostPiles'],
    queryFn: async () => {
      const serverResponse = await compostService.getCompostPiles();
      if (serverResponse.success && serverResponse.data) {
        db.transaction(tx => {
          tx.executeSql('DELETE FROM compost_piles');
          serverResponse.data?.forEach(pile => {
            tx.executeSql(
              'INSERT INTO compost_piles (id, name, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
              [pile.id, pile.name, JSON.stringify(pile.location), pile.status, pile.createdAt, pile.updatedAt]
            );
          });
        });
        return serverResponse.data;
      }

      console.log('Fetching compost piles from local database...');
      const localPiles = await databaseService.getCompostPiles();
      return localPiles;
    },
  });
};

export const useCreateCompostPile = () => {
  return useMutation({
    mutationFn: async (pileData: CreateCompostPile) => {
      const temporaryId = uuidv4();
      
      // Save to local DB
      db.transaction(tx => {
        tx.executeSql(
          'INSERT INTO compost_piles (id, name, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [temporaryId, pileData.name, JSON.stringify(pileData.location), pileData.status, new Date().toISOString(), new Date().toISOString()]
        );
      });
      
      // Queue for sync
      await offlineSyncService.queueForSync('compost_piles', temporaryId, 'create', pileData);
    },
    onSuccess: () => {
      invalidateQueries.compost();
    },
  });
}; 

export const useAddReading = () => {
  return useMutation({
    mutationFn: ({ pileId, data }: { pileId: string; data: AddReadingPayload }) =>
      compostService.addReading(pileId, data),
    onSuccess: () => {
      invalidateQueries.compost();
    },
  });
}; 