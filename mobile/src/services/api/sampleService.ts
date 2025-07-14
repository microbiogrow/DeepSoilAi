import { apiClient } from '../../api/client';
import { API_CONFIG, API_ENDPOINTS } from '../../constants/api';
import {
  ApiResponse,
  Core,
  CoreMedia,
  CreateCore,
  CreateSample,
  MicroscopeFrame,
  Sample,
} from '../../types';

export class SampleService {
  /**
   * Fetches the user's list of samples from the backend.
   * @returns A promise that resolves to the API response with a list of samples.
   */
  static async getSamples(): Promise<ApiResponse<Sample[]>> {
    try {
      console.log('Fetching sample list...');
      const response = await apiClient.get<Sample[]>(API_ENDPOINTS.SAMPLES.LIST_SAMPLES);
      
      if (response.success) {
        console.log('✅ Sample list fetched successfully.');
      } else {
        console.error('❌ Failed to fetch samples:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error fetching samples:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while fetching your samples.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Fetches the details of a single sample from the backend.
   * @param sampleId - The ID of the sample to fetch.
   * @returns A promise that resolves to the API response with the sample details.
   */
  static async getSampleDetails(sampleId: string): Promise<ApiResponse<Sample>> {
    try {
      console.log(`Fetching details for sample ${sampleId}...`);
      const response = await apiClient.get<Sample>(API_ENDPOINTS.SAMPLES.GET_DETAILS(sampleId));
      
      if (response.success) {
        console.log(`✅ Sample details for "${sampleId}" fetched successfully.`);
      } else {
        console.error(`❌ Failed to fetch sample details for ${sampleId}:`, response.error);
      }
      
      return response;
    } catch (error) {
      console.error(`❌ Unexpected error fetching sample details for ${sampleId}:`, error);
      return {
        success: false,
        error: {
          message: `An unexpected error occurred while fetching details for sample ${sampleId}.`,
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Creates a new sample.
   * @param sampleData - The data for the new sample.
   * @returns A promise that resolves to the API response with the created sample.
   */
  static async createSample(sampleData: CreateSample): Promise<ApiResponse<Sample>> {
    try {
      console.log('Creating new sample...');
      const response = await apiClient.post<Sample>(API_ENDPOINTS.SAMPLES.CREATE_SAMPLE, sampleData);
      
      if (response.success) {
        console.log(`✅ Sample "${sampleData.name}" created successfully.`);
      } else {
        console.error('❌ Failed to create sample:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error creating sample:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while creating the sample.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Adds a new core to a sample.
   * @param sampleId - The ID of the sample to add the core to.
   * @param coreData - The data for the new core.
   * @returns A promise that resolves to the API response with the created core.
   */
  static async addCore(sampleId: string, coreData: CreateCore): Promise<ApiResponse<Core>> {
    try {
      console.log(`Adding core to sample ${sampleId}...`);
      const response = await apiClient.post<Core>(API_ENDPOINTS.SAMPLES.ADD_CORE(sampleId), coreData);
      
      if (response.success) {
        console.log('✅ Core added successfully.');
      } else {
        console.error('❌ Failed to add core:', response.error);
      }
      
      return response;
    } catch (error) {
      console.error('❌ Unexpected error adding core:', error);
      return {
        success: false,
        error: {
          message: 'An unexpected error occurred while adding the core.',
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Uploads one or more media files to a specific core.
   * This method manually constructs the multipart/form-data request.
   * @param coreId - The ID of the core to upload media to.
   * @param mediaFiles - An array of files (e.g., from an input or image picker).
   * @returns A promise that resolves to the API response with the updated core media.
   */
  static async uploadCoreMedia(coreId: string, mediaFiles: File[]): Promise<ApiResponse<CoreMedia[]>> {
    console.log(`Uploading ${mediaFiles.length} media file(s) to core ${coreId}...`);
    const formData = new FormData();
    mediaFiles.forEach((file) => {
      formData.append('mediaFiles', file);
    });

    const endpoint = API_ENDPOINTS.SAMPLES.UPLOAD_CORE_MEDIA(coreId);
    const url = `${API_CONFIG.BASE_URL}${endpoint}`;

    try {
      // We are not using apiClient.uploadFile because we need to support multiple files under the same field name.
      // We will construct the request manually, inspired by apiClient's implementation.
      const token = (await apiClient['getAuthToken']()) || '';
      
      const headers = {
        Authorization: `Bearer ${token}`,
        // 'Content-Type': 'multipart/form-data' is not set, the browser does it.
      };

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          errorData = { message: await response.text() };
        }
        console.error('❌ Media upload failed:', errorData);
        throw new Error(errorData.message || 'Media upload failed');
      }

      const responseData = await response.json();
      console.log('✅ Media uploaded successfully.');
      
      return {
        success: true,
        data: responseData,
        timestamp: new Date().toISOString(),
      };

    } catch (error: any) {
      console.error('❌ Unexpected error uploading media:', error);
      return {
        success: false,
        error: {
          message: error.message || 'An unexpected error occurred during media upload.',
          code: 'UPLOAD_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Updates a microscope frame, typically to add an image URL after an upload.
   * @param frameId - The ID of the microscope frame to update.
   * @param frameData - The partial data of the frame to update.
   * @returns A promise that resolves to the API response with the updated frame.
   */
  static async updateMicroscopeFrame(
    frameId: string,
    frameData: Partial<MicroscopeFrame>
  ): Promise<ApiResponse<MicroscopeFrame>> {
    try {
      console.log(`Updating microscope frame ${frameId}...`);
      const response = await apiClient.put<MicroscopeFrame>(
        API_ENDPOINTS.SAMPLES.UPDATE_FRAME(frameId),
        frameData
      );

      if (response.success) {
        console.log(`✅ Frame ${frameId} updated successfully.`);
      } else {
        console.error(`❌ Failed to update frame ${frameId}:`, response.error);
      }

      return response;
    } catch (error) {
      console.error(`❌ Unexpected error updating frame ${frameId}:`, error);
      return {
        success: false,
        error: {
          message: `An unexpected error occurred while updating frame ${frameId}.`,
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Triggers the AI analysis for a specific microscope frame.
   * @param frameId - The ID of the microscope frame to analyze.
   * @returns A promise that resolves to the API response with the analysis status.
   */
  static async analyzeFrame(frameId: string): Promise<ApiResponse<{ analysis_id: string; status: string }>> {
    try {
      console.log(`Triggering AI analysis for frame ${frameId}...`);
      const response = await apiClient.post<{ analysis_id: string; status: string }>(
        API_ENDPOINTS.SAMPLES.ANALYZE_FRAME(frameId)
      );

      if (response.success) {
        console.log(`✅ AI analysis for frame ${frameId} started successfully.`);
      } else {
        console.error(`❌ Failed to start AI analysis for frame ${frameId}:`, response.error);
      }

      return response;
    } catch (error) {
      console.error(`❌ Unexpected error starting AI analysis for frame ${frameId}:`, error);
      return {
        success: false,
        error: {
          message: `An unexpected error occurred while starting AI analysis for frame ${frameId}.`,
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Creates a new microscope frame for a sample.
   * @param sampleId - The ID of the sample to create the frame for.
   * @param frameData - The initial data for the new frame.
   * @returns A promise that resolves to the API response with the created frame.
   */
  static async createFrame(
    sampleId: string,
    frameData: Partial<MicroscopeFrame>
  ): Promise<ApiResponse<MicroscopeFrame>> {
    try {
      console.log(`Creating new frame for sample ${sampleId}...`);
      const response = await apiClient.post<MicroscopeFrame>(
        API_ENDPOINTS.SAMPLES.CREATE_FRAME(sampleId),
        frameData
      );

      if (response.success) {
        console.log(`✅ Frame for sample ${sampleId} created successfully.`);
      } else {
        console.error(`❌ Failed to create frame for sample ${sampleId}:`, response.error);
      }

      return response;
    } catch (error) {
      console.error(`❌ Unexpected error creating frame for sample ${sampleId}:`, error);
      return {
        success: false,
        error: {
          message: `An unexpected error occurred while creating a frame for sample ${sampleId}.`,
          code: 'FETCH_ERROR',
        },
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export a singleton instance for convenience
export const sampleService = SampleService; 