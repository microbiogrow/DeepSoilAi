import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { sampleService } from '../services/api/sampleService';
import { CalendarEventService } from '../services/api/calendarEventService';
import { CreateCore, CreateSample, MicroscopeFrame } from '../types';
import { invalidateQueries, queryKeys, supabase } from '../api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { getDatabaseService } from '../services/storage/databaseService';
import { offlineSyncService } from '../services/storage/offlineSyncService';
import { useQueryClient } from '@tanstack/react-query';
import { Sample } from '../types';

// =============================================================================
// SAMPLE & CORE HOOKS
// =============================================================================

/**
 * Fetches the list of samples, with offline support.
 * It first returns data from the local DB for a fast response,
 * then fetches from the server to update the local DB and the UI.
 */
export const useGetSamples = () => {
  return useQuery({
    queryKey: queryKeys.samples.list(),
    queryFn: async () => {
      try {
        const serverResponse = await sampleService.getSamples();
        if (serverResponse.success && serverResponse.data) {
          const dbService = await getDatabaseService();
          const db = dbService.getDatabase();
          // Use async transaction
          await db.execAsync([
            { sql: 'DELETE FROM samples;', args: [] },
            ...serverResponse.data.map(sample => ({
              sql: 'INSERT INTO samples (id, name, collection_date, notes) VALUES (?, ?, ?, ?);',
              args: [sample.id, sample.name, sample.collection_date, sample.notes || null],
            }))
          ], false);
          return serverResponse.data;
        }
      } catch (error) {
        console.warn('Failed to fetch from server or update local DB, falling back to local data.', error);
      }

      // If server fails (e.g., offline), get from local DB
      console.log('Fetching samples from local database...');
      const dbService = await getDatabaseService();
      const localSamples = await dbService.getSamples();
      return localSamples;
    },
  });
};

/**
 * Fetches the details of a single sample.
 * @param sampleId The ID of the sample to fetch.
 */
export const useGetSampleDetails = (sampleId: string) => {
  return useQuery({
    queryKey: queryKeys.samples.detail(sampleId),
    queryFn: async () => {
      // We need a getSampleDetails method in our service
      // Assuming it's added to sampleService
      const response = await sampleService.getSampleDetails(sampleId);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch sample details');
      }
      return response.data;
    },
    enabled: !!sampleId, // Only run the query if sampleId is available
  });
}

/**
 * Hook for creating a new sample, with offline support.
 */
export const useCreateSample = () => {
  return useMutation({
    mutationFn: async (sampleData: CreateSample) => {
      const dbService = await getDatabaseService();
      const db = dbService.getDatabase();
      const temporaryId = uuidv4();
      
      // Save to local DB
      await db.runAsync(
        'INSERT INTO samples (id, name, collection_date, notes) VALUES (?, ?, ?, ?)',
        [temporaryId, sampleData.name, sampleData.collection_date, sampleData.notes || null]
      );
      
      // Queue for sync
      await offlineSyncService.queueForSync('samples', temporaryId, 'create', sampleData);
      
      // Auto-log activity event
      CalendarEventService.logSampleActivity(
        temporaryId,
        sampleData.name,
        'SAMPLE_CREATED',
        { collection_date: sampleData.collection_date, notes: sampleData.notes }
      ).catch(err => console.warn('Failed to log sample creation activity:', err));
      
      return { id: temporaryId, ...sampleData };
    },
    onSuccess: () => {
      // Invalidate the samples list to refetch from the server.
      // In an offline scenario, we might want to refetch from the local DB instead.
      // For now, this will show the new sample once it's synced.
      invalidateQueries.samples();
    },
  });
};

/**
 * Hook for adding a core to a sample.
 */
export const useAddCore = () => {
  return useMutation({
    mutationFn: async ({ sampleId, sampleName, coreData }: { sampleId: string; sampleName?: string; coreData: CreateCore }) => {
      const response = await sampleService.addCore(sampleId, coreData);
      
      // Auto-log activity event for core addition
      if (response.success && response.data) {
        CalendarEventService.logSampleActivity(
          sampleId,
          sampleName || 'Sample',
          'CORE_ADDED',
          { 
            core_id: response.data.id,
            latitude: coreData.latitude,
            longitude: coreData.longitude,
            notes: coreData.notes 
          }
        ).catch(err => console.warn('Failed to log core addition activity:', err));
      }
      
      return response;
    },
    onSuccess: (data) => {
      // Invalidate the specific sample's detail query to refetch with the new core
      if (data.success && data.data) {
        invalidateQueries.samples(data.data.sampleId);
      } else {
        // Fallback to invalidating all samples if we don't have a specific id
        invalidateQueries.samples();
      }
    },
  });
};

/**
 * Hook for uploading media to a core.
 */
export const useUploadCoreMedia = () => {
  return useMutation({
    mutationFn: ({ coreId, mediaFiles }: { coreId: string; mediaFiles: File[] }) =>
      sampleService.uploadCoreMedia(coreId, mediaFiles),
    onSuccess: (data) => {
      // This is tricky because we don't have the sampleId from the media upload response.
      // A full solution might involve returning the sampleId from the API.
      // For now, we invalidate all samples, which is simpler but less efficient.
      invalidateQueries.samples();
    },
  });
};

// =============================================================================
// MICROSCOPE FRAME HOOKS
// =============================================================================

/**
 * @interface UploadMicroscopeImageParams
 * @description Defines the parameters required for the microscope image upload mutation.
 */
interface UploadMicroscopeImageParams {
  frameId: string;
  imageUri: string;
}

/**
 * @function useUploadMicroscopeImage
 * @description A custom hook that provides a mutation function for uploading a microscope image.
 *
 * This hook encapsulates the entire workflow for handling a microscope image upload:
 * 1.  **Image Optimization**: Compresses the image to reduce its file size for faster uploads
 *     while maintaining sufficient quality for AI analysis.
 * 2.  **File Upload**: Uploads the optimized image to a dedicated Supabase Storage bucket.
 * 3.  **Backend Update**: After a successful upload, it retrieves the public URL of the image
 *     and calls the backend service to update the corresponding microscope frame with this URL.
 *
 * It leverages React Query's `useMutation` to manage the asynchronous state, including
 * loading, error, and success states, and provides toast notifications for user feedback.
 *
 * @returns A mutation object from React Query with `mutate`, `isPending`, and other properties.
 */
export const useUploadMicroscopeImage = () => {
  return useMutation({
    mutationFn: async ({ frameId, imageUri }: UploadMicroscopeImageParams) => {
      console.log(`Optimizing image for frame ${frameId}...`);
      // 1. Optimize the image for upload.
      const manipulatedImage = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: 2048 } }], // Resize for consistency, maintaining aspect ratio.
        {
          compress: 0.8, // 80% quality strikes a balance between size and detail.
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      console.log('Preparing image blob for upload...');
      // 2. Prepare the image blob.
      const response = await fetch(manipulatedImage.uri);
      const blob = await response.blob();
      const fileName = `microscope/${frameId}/${new Date().toISOString()}.jpg`;

      console.log(`Uploading ${fileName} to Supabase Storage...`);
      // 3. Upload to Supabase Storage.
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('soil-analysis')
        .upload(fileName, blob, {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (uploadError) {
        console.error('❌ Supabase upload failed:', uploadError);
        throw new Error('Failed to upload image to storage.');
      }

      console.log('Retrieving public URL...');
      // 4. Get the public URL.
      const { data: urlData } = supabase.storage
        .from('soil-analysis')
        .getPublicUrl(uploadData.path);

      if (!urlData.publicUrl) {
        throw new Error('Failed to get public URL for the uploaded image.');
      }

      console.log(`Updating backend for frame ${frameId} with URL: ${urlData.publicUrl}`);
      // 5. Update the microscope frame with the new image URL.
      const updateResponse = await sampleService.updateMicroscopeFrame(frameId, {
        image_url: urlData.publicUrl,
      });

      if (!updateResponse.success) {
        throw new Error(updateResponse.error?.message || 'Failed to update backend with image URL.');
      }

      return updateResponse.data;
    },
    onSuccess: () => {
      Alert.alert('Success', 'Microscope image uploaded and linked successfully.');
      invalidateQueries.samples();
    },
    onError: (error: Error) => {
      Alert.alert('Upload Failed', error.message);
    },
  });
};

/**
 * @function useAnalyzeFrame
 * @description A custom hook that provides a mutation function for triggering the AI analysis of a microscope frame.
 *
 * This hook calls the backend service to start the analysis process for a given frame ID.
 * It uses React Query's `useMutation` to handle the asynchronous operation and provides
 * user feedback via alerts on success or failure.
 *
 * @returns A mutation object from React Query.
 */
export const useAnalyzeFrame = () => {
  return useMutation({
    mutationFn: async ({ frameId, sampleId, sampleName }: { frameId: string; sampleId?: string; sampleName?: string }) => {
      const response = await sampleService.analyzeFrame(frameId);
      
      // Auto-log activity event for frame analysis
      if (response.success && sampleId) {
        CalendarEventService.logSampleActivity(
          sampleId,
          sampleName || 'Sample',
          'FRAME_ANALYZED',
          { 
            frame_id: frameId,
            analysis_id: response.data?.analysis_id,
            status: response.data?.status
          }
        ).catch(err => console.warn('Failed to log frame analysis activity:', err));
      }
      
      return response;
    },
    onSuccess: (response) => {
      if (response.success) {
        Alert.alert('Analysis Started', `AI analysis has been queued. Status: ${response.data?.status}`);
        invalidateQueries.samples();
      } else {
        Alert.alert('Error', response.error?.message || 'Failed to start analysis.');
      }
    },
    onError: (error: Error) => {
      Alert.alert('Analysis Failed', error.message);
    },
  });
};

/**
 * @function useCreateFrame
 * @description A custom hook for creating a new microscope frame for a sample.
 * It provides a mutation function that, on success, can navigate to another screen
 * (e.g., the camera) with the new frame's ID.
 *
 * @returns A mutation object from React Query.
 */
export const useCreateFrame = () => {
  return useMutation({
    mutationFn: ({ sampleId, frameData }: { sampleId: string; frameData: Partial<MicroscopeFrame> }) =>
      sampleService.createFrame(sampleId, frameData),
    onSuccess: (response) => {
      if (response.success) {
        Alert.alert('Frame Created', `New frame with ID ${response.data?.id} created.`);
        invalidateQueries.samples();
      } else {
        Alert.alert('Error', response.error?.message || 'Failed to create frame.');
      }
    },
    onError: (error: Error) => {
      Alert.alert('Frame Creation Failed', error.message);
    },
  });
}; 