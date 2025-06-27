import { useMutation, useQuery } from '@tanstack/react-query';
import { sampleService } from '../services/api/sampleService';
import { CreateCore, CreateSample } from '../types';
import { invalidateQueries, queryKeys } from '../api/client';

/**
 * Fetches the list of samples.
 */
export const useGetSamples = () => {
  return useQuery({
    queryKey: queryKeys.samples.list(),
    queryFn: async () => {
      const response = await sampleService.getSamples();
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch samples');
      }
      return response.data;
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
 * Hook for creating a new sample.
 */
export const useCreateSample = () => {
  return useMutation({
    mutationFn: (sampleData: CreateSample) => sampleService.createSample(sampleData),
    onSuccess: () => {
      invalidateQueries.samples();
    },
  });
};

/**
 * Hook for adding a core to a sample.
 */
export const useAddCore = () => {
  return useMutation({
    mutationFn: ({ sampleId, coreData }: { sampleId: string; coreData: CreateCore }) =>
      sampleService.addCore(sampleId, coreData),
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