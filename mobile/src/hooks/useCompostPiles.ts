import { useMutation, useQuery } from '@tanstack/react-query';
import { compostService } from '../services/api/compostService';
import { CalendarEventService } from '../services/api/calendarEventService';
import { CreateCompostPile } from '../../types';
import { invalidateQueries } from '../api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { getDatabaseService } from '../services/storage/databaseService';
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
      try {
        const serverResponse = await compostService.getCompostPiles();
        if (serverResponse.success && serverResponse.data) {
          const dbService = await getDatabaseService();
          const db = dbService.getDatabase();
          // Use async transaction
          await db.execAsync([
            { sql: 'DELETE FROM compost_piles;', args: [] },
            ...serverResponse.data.map(pile => ({
              sql: 'INSERT INTO compost_piles (id, name, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?);',
              args: [pile.id, pile.name, JSON.stringify(pile.location), pile.status, pile.createdAt, pile.updatedAt],
            }))
          ], false);
          return serverResponse.data;
        }
      } catch (error) {
        console.warn('Failed to fetch from server or update local DB, falling back to local data.', error);
      }
      
      console.log('Fetching compost piles from local database...');
      const dbService = await getDatabaseService();
      const localPiles = await dbService.getCompostPiles();
      return localPiles;
    },
  });
};

export const useCreateCompostPile = () => {
  return useMutation({
    mutationFn: async (pileData: CreateCompostPile) => {
      const dbService = await getDatabaseService();
      const db = dbService.getDatabase();
      const temporaryId = uuidv4();
      
      // Save to local DB using async transaction
      await db.runAsync(
        'INSERT INTO compost_piles (id, name, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [temporaryId, pileData.name, JSON.stringify(pileData.location), pileData.status, new Date().toISOString(), new Date().toISOString()]
      );
      
      // Queue for sync
      await offlineSyncService.queueForSync('compost_piles', temporaryId, 'create', pileData);
      
      // Auto-log activity event
      CalendarEventService.logCompostActivity(
        temporaryId,
        pileData.name,
        'PILE_CREATED',
        { status: pileData.status }
      ).catch(err => console.warn('Failed to log pile creation activity:', err));
      
      return { id: temporaryId, ...pileData };
    },
    onSuccess: () => {
      invalidateQueries.compost();
    },
  });
}; 

export const useAddReading = () => {
  return useMutation({
    mutationFn: async ({ pileId, pileName, data }: { pileId: string; pileName?: string; data: AddReadingPayload }) => {
      const response = await compostService.addReading(pileId, data);
      
      // Auto-log activity event for the reading
      if (response.success) {
        const eventType = data.type === 'temperature' 
          ? 'TEMPERATURE_READING_LOGGED' 
          : 'MOISTURE_READING_LOGGED';
        
        CalendarEventService.logCompostActivity(
          pileId,
          pileName || 'Compost Pile',
          eventType,
          { value: data.value, unit: data.unit, notes: data.notes }
        ).catch(err => console.warn(`Failed to log ${data.type} reading activity:`, err));
      }
      
      return response;
    },
    onSuccess: () => {
      invalidateQueries.compost();
    },
  });
}; 