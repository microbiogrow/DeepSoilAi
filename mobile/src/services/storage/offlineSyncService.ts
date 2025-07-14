import { db } from './databaseService';
import { sampleService } from '../api/sampleService';
// Import other services as needed, e.g., compostService

interface SyncQueueItem {
  id: number;
  table_name: string;
  record_id: string;
  operation: 'create' | 'update' | 'delete';
  payload: string;
}

class OfflineSyncService {
  /**
   * Adds an item to the synchronization queue.
   * @param tableName - The name of the table the record belongs to.
   * @param recordId - The ID of the record to sync.
   * @param operation - The operation to perform ('create', 'update', 'delete').
   * @param payload - The data to be sent to the backend.
   */
  async queueForSync(tableName: string, recordId: string, operation: 'create' | 'update' | 'delete', payload: any) {
    const payloadStr = JSON.stringify(payload);
    const createdAt = new Date().toISOString();
    
    db.transaction(tx => {
      tx.executeSql(
        'INSERT INTO sync_queue (table_name, record_id, operation, payload, created_at) VALUES (?, ?, ?, ?, ?)',
        [tableName, recordId, operation, payloadStr, createdAt],
        () => console.log(`Queued ${operation} for ${tableName}:${recordId}`),
        (_, error) => {
          console.error(`Failed to queue ${operation} for ${tableName}:${recordId}`, error);
          return false; // To rollback transaction
        }
      );
    });
  }

  /**
   * Processes the sync queue, attempting to send pending changes to the backend.
   */
  async syncWhenOnline() {
    console.log('Checking for items to sync...');
    db.transaction(tx => {
      tx.executeSql(
        'SELECT * FROM sync_queue ORDER BY created_at ASC',
        [],
        async (_, { rows }) => {
          const items = rows._array as SyncQueueItem[];
          if (items.length === 0) {
            console.log('Sync queue is empty.');
            return;
          }

          console.log(`Found ${items.length} items to sync.`);
          for (const item of items) {
            try {
              const success = await this.processQueueItem(item);
              if (success) {
                // Remove from queue after successful sync
                db.transaction(tx_inner => {
                    tx_inner.executeSql('DELETE FROM sync_queue WHERE id = ?', [item.id]);
                });
              }
            } catch (error) {
              console.error(`Sync failed for item ${item.id}`, error);
              // Optionally, implement a retry mechanism with backoff by updating an 'attempts' column
            }
          }
        }
      );
    });
  }

  /**
   * Processes a single item from the sync queue.
   * @param item - The sync queue item to process.
   * @returns A promise that resolves to true if the sync was successful, false otherwise.
   */
  private async processQueueItem(item: SyncQueueItem): Promise<boolean> {
    const payload = JSON.parse(item.payload);
    let response;

    // This is a simplified version. A real implementation would need a more robust
    // way to map table names and operations to service methods.
    switch (item.table_name) {
      case 'samples':
        if (item.operation === 'create') {
          response = await sampleService.createSample(payload);
        }
        // Add update/delete cases here
        break;
      case 'cores':
        if (item.operation === 'create') {
            const { sampleId, ...coreData } = payload;
            response = await sampleService.addCore(sampleId, coreData);
        }
        break;
      // Add cases for other tables like compost_piles, etc.
      default:
        console.warn(`No sync handler for table: ${item.table_name}`);
        return false;
    }
    
    return response?.success || false;
  }
}

export const offlineSyncService = new OfflineSyncService(); 