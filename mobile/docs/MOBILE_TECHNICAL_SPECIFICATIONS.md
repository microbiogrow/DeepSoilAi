# DeepSoil AI Mobile App - Technical Specifications

## 📋 **Document Overview**

This document provides detailed technical specifications for integrating the mobile application with the existing DeepSoil AI backend infrastructure. It serves as the definitive reference for mobile developers working on API integration, data models, and system architecture.

**Backend Version**: `deepsoilbackendv4`  
**Backend URL**: `http://localhost:8000` (development)  
**Authentication**: Supabase Auth + JWT  
**Database**: Supabase (PostgreSQL)  

---

## 🔗 **API Integration Specifications**

### **Base Configuration**

```typescript
// Mobile API Client Configuration
export const apiConfig = {
  baseURL: __DEV__ 
    ? 'http://localhost:8000'  // Development
    : 'https://api.deepsoil.ai', // Production
  timeout: 30000, // Extended for AI analysis operations
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
};

// Axios instance with authentication
import axios from 'axios';
import { supabase } from './supabase';

export const apiClient = axios.create(apiConfig);

apiClient.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});
```

### **Error Handling Strategy**

```typescript
// Standardized error handling for mobile
export interface ApiError {
  message: string;
  errors?: Record<string, string[]>; // Zod validation errors
  status: number;
  timestamp: string;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError: ApiError = {
      message: error.response?.data?.message || 'Network error',
      errors: error.response?.data?.errors,
      status: error.response?.status || 0,
      timestamp: new Date().toISOString(),
    };
    
    // Handle authentication errors
    if (apiError.status === 401) {
      // Redirect to login or refresh token
      supabase.auth.signOut();
    }
    
    return Promise.reject(apiError);
  }
);
```

---

## 🗄️ **Core Data Models**

### **User & Authentication**

```typescript
// User data structure from Supabase Auth
export interface User {
  id: string;
  email: string;
  email_confirmed_at?: string;
  created_at: string;
  updated_at: string;
  user_metadata: Record<string, any>;
  app_metadata: Record<string, any>;
}

// Extended user profile from backend
export interface UserProfile {
  id: string;
  user_id: string;
  role: 'admin' | 'user' | 'technician';
  credits_balance: number;
  subscription_status?: string;
  created_at: string;
  updated_at: string;
}
```

### **Compost Pile Management**

```typescript
// Primary data structure for compost piles
export interface CompostPile {
  id: string;
  user_id: string;
  name: string;
  location: string;
  description?: string;
  pile_type: 'hot_compost' | 'cold_compost' | 'vermicompost' | 'bokashi';
  status: 'planning' | 'building' | 'active' | 'curing' | 'finished';
  start_date?: string;
  estimated_completion_date?: string;
  created_at: string;
  updated_at: string;
}

// Temperature monitoring data
export interface TemperatureReading {
  id: string;
  pile_id: string;
  temperature_celsius: number;
  depth_cm?: number;
  location_description?: string;
  recorded_at: string;
  notes?: string;
}

// Moisture monitoring data
export interface MoistureReading {
  id: string;
  pile_id: string;
  moisture_percentage: number;
  measurement_method: 'visual' | 'digital_meter' | 'squeeze_test';
  location_description?: string;
  recorded_at: string;
  notes?: string;
}
```

### **Soil Analysis & Microscope Data**

```typescript
// Soil sample collection structure
export interface SoilSample {
  id: string;
  user_id: string;
  garden_bed_id?: string;
  sample_name: string;
  collection_date: string;
  gps_latitude?: number;
  gps_longitude?: number;
  depth_cm: number;
  soil_temperature_celsius?: number;
  ph_level?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// Microscope slide analysis frame
export interface MicroscopeFrame {
  id: string;
  soil_sample_id: string;
  frame_number: number; // 1-25 for standard analysis
  magnification: '100x' | '400x' | '1000x';
  image_url?: string;
  video_url?: string;
  analysis_status: 'pending' | 'ai_processing' | 'ai_complete' | 'manually_reviewed' | 'approved';
  created_at: string;
  updated_at: string;
}

// AI Analysis Results - Key feature for mobile integration
export interface AIAnalysisResult {
  id: string;
  frame_id: string;
  organism_type: 'bacteria' | 'fungi' | 'protozoa_flagellates' | 'protozoa_amoeba' | 
                 'protozoa_ciliates' | 'nematodes_bacterial_feeding' | 'nematodes_fungal_feeding' |
                 'nematodes_predatory' | 'arthropods' | 'other_microorganisms' | 'unidentified';
  count: number;
  confidence_score: number; // 0.0 to 1.0
  size_micrometers?: number;
  morphology_description?: string;
  location_description?: string;
  source: 'ai_analysis' | 'manual_count';
  ai_provider?: 'anthropic' | 'openai';
  created_at: string;
  updated_at: string;
}
```

### **Plant & Garden Management**

```typescript
// Garden bed structure
export interface GardenBed {
  id: string;
  user_id: string;
  name: string;
  location_description: string;
  width_meters?: number;
  length_meters?: number;
  soil_type?: string;
  sun_exposure: 'full_sun' | 'partial_sun' | 'partial_shade' | 'full_shade';
  created_at: string;
  updated_at: string;
}

// Plant species database
export interface PlantSpecies {
  id: string;
  name: string;
  species_name: string;
  plant_type: 'vegetable' | 'herb' | 'flower' | 'fruit' | 'tree' | 'shrub';
  description?: string;
  image_url?: string;
  planting_season?: string;
  harvest_time_days?: number;
  source_url?: string;
  created_at: string;
  updated_at: string;
}

// Individual plant instances
export interface Planting {
  id: string;
  user_id: string;
  plant_species_id: string;
  garden_bed_id?: string;
  planted_date?: string;
  expected_harvest_date?: string;
  actual_harvest_date?: string;
  status: 'planned' | 'planted' | 'growing' | 'harvested' | 'failed';
  notes?: string;
  plant_species?: PlantSpecies; // Embedded for mobile efficiency
  created_at: string;
  updated_at: string;
}
```

### **AI Conversation System**

```typescript
// Xylo AI conversation session
export interface ConversationSession {
  id: string;
  user_id: string;
  title?: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
}

// Individual conversation messages
export interface ConversationMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  image_url?: string;
  timestamp: string;
  tokens_used?: number;
  ai_provider?: 'anthropic' | 'openai';
}
```

---

## 📡 **Critical API Endpoints for Mobile Integration**

### **Authentication Endpoints**

```typescript
// Supabase Auth integration - handled by Supabase client
// No custom backend endpoints needed for basic auth

// User profile management
interface UserRoutes {
  'GET /api/users/profile': {
    response: UserProfile;
  };
  'PUT /api/users/profile': {
    body: Partial<UserProfile>;
    response: UserProfile;
  };
  'GET /api/users/credits': {
    response: { balance: number; transactions: CreditTransaction[] };
  };
}
```

### **Compost Pile Management**

```typescript
interface CompostPileRoutes {
  // Core pile CRUD
  'GET /api/piles': {
    response: CompostPile[];
  };
  'POST /api/piles': {
    body: {
      name: string;
      location: string;
      description?: string;
      pile_type: CompostPile['pile_type'];
    };
    response: CompostPile;
  };
  'GET /api/piles/:pileId': {
    params: { pileId: string };
    response: CompostPile & {
      recent_temperatures: TemperatureReading[];
      recent_moisture: MoistureReading[];
      recipe_ingredients: any[]; // Recipe data if available
    };
  };
  'PUT /api/piles/:pileId': {
    params: { pileId: string };
    body: Partial<CompostPile>;
    response: CompostPile;
  };
  
  // Environmental monitoring
  'POST /api/piles/:pileId/temperature': {
    params: { pileId: string };
    body: {
      temperature_celsius: number;
      depth_cm?: number;
      location_description?: string;
      notes?: string;
    };
    response: TemperatureReading;
  };
  'POST /api/piles/:pileId/moisture': {
    params: { pileId: string };
    body: {
      moisture_percentage: number;
      measurement_method: MoistureReading['measurement_method'];
      location_description?: string;
      notes?: string;
    };
    response: MoistureReading;
  };
}
```

### **Soil Analysis & AI Features**

```typescript
interface SoilAnalysisRoutes {
  // Soil sample management (migrated to /samples endpoints)
  'GET /samples': {
    response: SoilSample[];
  };
  'POST /samples': {
    body: {
      sample_name: string;
      collection_date: string;
      garden_bed_id?: string;
      gps_latitude?: number;
      gps_longitude?: number;
      depth_cm: number;
      notes?: string;
    };
    response: SoilSample;
  };
  'GET /samples/:sampleId': {
    params: { sampleId: string };
    response: SoilSample & {
      frames: MicroscopeFrame[];
    };
  };
  
  // Microscope frame management (migrated to /samples endpoints)
  'POST /samples/:sampleId/frames': {
    params: { sampleId: string };
    body: {
      frame_number: number;
      magnification: MicroscopeFrame['magnification'];
      image_file?: File; // Mobile will upload to Supabase Storage first
      image_url?: string; // Then provide URL
    };
    response: MicroscopeFrame;
  };
  
  // ** CRITICAL: AI Analysis Integration (migrated to /samples endpoints) **
  'POST /samples/frames/:frameId/analyze': {
    params: { frameId: string };
    body: {
      ai_provider?: 'anthropic' | 'openai';
      force_reanalysis?: boolean;
    };
    response: {
      analysis_id: string;
      status: 'queued' | 'processing' | 'completed' | 'failed';
      estimated_completion_seconds?: number;
    };
  };
  'GET /samples/frames/:frameId/ai-results': {
    params: { frameId: string };
    response: AIAnalysisResult[];
  };
  'GET /samples/:sampleId/ai-summary': {
    params: { sampleId: string };
    response: {
      total_organisms: Record<string, number>;
      confidence_scores: Record<string, number>;
      analysis_completion_percentage: number;
      frames_analyzed: number;
      frames_total: number;
    };
  };
}
```

### **AI Conversation (Xylo) Integration**

```typescript
interface XyloAIRoutes {
  // Session management
  'GET /api/xylo/sessions': {
    response: ConversationSession[];
  };
  'POST /api/xylo/sessions': {
    body: { title?: string };
    response: ConversationSession;
  };
  'GET /api/xylo/sessions/:sessionId/messages': {
    params: { sessionId: string };
    response: ConversationMessage[];
  };
  
  // ** CRITICAL: Main conversation endpoint **
  'POST /api/xylo': {
    body: {
      message: string;
      session_id?: string; // For conversation continuity
      image_url?: string; // For image analysis
      context_pile_id?: string; // For pile-specific context
      context_garden_id?: string; // For garden-specific context
    };
    response: {
      response: string;
      session_id: string;
      tokens_used: number;
      ai_provider: string;
      context_sources?: string[]; // MCP/RAG sources used
    };
  };
}
```

### **Plant & Garden Management**

```typescript
interface PlantGardenRoutes {
  // Garden beds
  'GET /api/garden-beds': {
    response: GardenBed[];
  };
  'POST /api/garden-beds': {
    body: {
      name: string;
      location_description: string;
      width_meters?: number;
      length_meters?: number;
      soil_type?: string;
      sun_exposure: GardenBed['sun_exposure'];
    };
    response: GardenBed;
  };
  
  // Plant species
  'GET /api/plant-species': {
    query?: {
      plant_type?: string;
      search?: string;
    };
    response: PlantSpecies[];
  };
  'GET /api/plant-species/:speciesId': {
    params: { speciesId: string };
    response: PlantSpecies;
  };
  
  // Plantings
  'GET /api/plantings': {
    query?: {
      garden_bed_id?: string;
      status?: string;
    };
    response: Planting[];
  };
  'POST /api/plantings': {
    body: {
      plant_species_id: string;
      garden_bed_id?: string;
      planted_date?: string;
      status: Planting['status'];
      notes?: string;
    };
    response: Planting;
  };
}
```

---

## 📱 **Mobile-Specific Implementation Patterns**

### **Image Upload Strategy**

```typescript
// Mobile image handling for microscope analysis
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

export const uploadMicroscopeImage = async (frameId: string, imageUri: string) => {
  try {
    // 1. Prepare image for upload
    const response = await fetch(imageUri);
    const blob = await response.blob();
    
    // 2. Upload to Supabase Storage
    const fileName = `microscope/${frameId}/${Date.now()}.jpg`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('soil-analysis')
      .upload(fileName, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });
    
    if (uploadError) throw uploadError;
    
    // 3. Get public URL
    const { data: urlData } = supabase.storage
      .from('soil-analysis')
      .getPublicUrl(uploadData.path);
    
    // 4. Update frame with image URL (using updated /samples endpoint)
    const frameUpdateResponse = await apiClient.put(`/samples/frames/${frameId}`, {
      image_url: urlData.publicUrl,
    });
    
    return {
      imageUrl: urlData.publicUrl,
      frame: frameUpdateResponse.data,
    };
  } catch (error) {
    console.error('Image upload failed:', error);
    throw error;
  }
};
```

### **Offline Data Strategy**

```typescript
// SQLite schema for offline storage
export const offlineSchema = `
  CREATE TABLE IF NOT EXISTS compost_piles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    status TEXT NOT NULL,
    sync_status TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  
  CREATE TABLE IF NOT EXISTS temperature_readings (
    id TEXT PRIMARY KEY,
    pile_id TEXT NOT NULL,
    temperature_celsius REAL NOT NULL,
    recorded_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'pending',
    FOREIGN KEY (pile_id) REFERENCES compost_piles (id)
  );
  
  CREATE TABLE IF NOT EXISTS sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    operation TEXT NOT NULL, -- 'create', 'update', 'delete'
    data TEXT NOT NULL, -- JSON string
    created_at TEXT NOT NULL
  );
`;

// Offline sync service
export class OfflineSyncService {
  async queueForSync(tableName: string, recordId: string, operation: string, data: any) {
    // Add to sync queue for later upload
    await db.runAsync(
      'INSERT INTO sync_queue (table_name, record_id, operation, data, created_at) VALUES (?, ?, ?, ?, ?)',
      [tableName, recordId, operation, JSON.stringify(data), new Date().toISOString()]
    );
  }
  
  async syncWhenOnline() {
    const queueItems = await db.getAllAsync('SELECT * FROM sync_queue ORDER BY created_at ASC');
    
    for (const item of queueItems) {
      try {
        const data = JSON.parse(item.data);
        
        switch (item.operation) {
          case 'create':
            await this.syncCreate(item.table_name, data);
            break;
          case 'update':
            await this.syncUpdate(item.table_name, item.record_id, data);
            break;
          case 'delete':
            await this.syncDelete(item.table_name, item.record_id);
            break;
        }
        
        // Remove from queue after successful sync
        await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [item.id]);
      } catch (error) {
        console.error(`Sync failed for ${item.table_name}:${item.record_id}`, error);
        // Keep in queue for retry
      }
    }
  }
}
```

### **Real-time Updates**

```typescript
// WebSocket integration for real-time AI analysis updates
import { io } from 'socket.io-client';

export const socketService = {
  socket: null as any,
  
  connect(userId: string) {
    this.socket = io(apiConfig.baseURL, {
      auth: { userId },
      transports: ['websocket'],
    });
    
    this.socket.on('connect', () => {
      console.log('Connected to real-time updates');
    });
    
    // Listen for AI analysis progress
    this.socket.on('ai_analysis_progress', (data: {
      frame_id: string;
      status: 'queued' | 'processing' | 'completed' | 'failed';
      progress_percentage?: number;
      estimated_completion_seconds?: number;
    }) => {
      // Update UI with analysis progress
      this.handleAnalysisProgress(data);
    });
    
    // Listen for analysis completion
    this.socket.on('ai_analysis_complete', (data: {
      frame_id: string;
      results: AIAnalysisResult[];
      total_organisms: number;
    }) => {
      // Refresh analysis results in UI
      this.handleAnalysisComplete(data);
    });
  },
  
  subscribeToFrame(frameId: string) {
    this.socket?.emit('subscribe_frame_analysis', { frame_id: frameId });
  },
  
  unsubscribeFromFrame(frameId: string) {
    this.socket?.emit('unsubscribe_frame_analysis', { frame_id: frameId });
  },
  
  disconnect() {
    this.socket?.disconnect();
  },
};
```

---

## ⚡ **Performance Optimization Guidelines**

### **API Request Optimization**

```typescript
// React Query configuration for optimal caching
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: 1,
    },
  },
});

// Prefetch strategies for common data
export const prefetchStrategies = {
  async prefetchUserData(userId: string) {
    await Promise.all([
      queryClient.prefetchQuery(['user', 'profile'], () => apiClient.get('/api/users/profile')),
      queryClient.prefetchQuery(['compost', 'piles'], () => apiClient.get('/api/piles')),
      queryClient.prefetchQuery(['garden', 'beds'], () => apiClient.get('/api/garden-beds')),
    ]);
  },
  
  async prefetchAnalysisData(sampleId: string) {
    await Promise.all([
      queryClient.prefetchQuery(['soil-sample', sampleId], () => 
        apiClient.get(`/samples/${sampleId}`)), // Updated to use /samples endpoint
      queryClient.prefetchQuery(['analysis-summary', sampleId], () => 
        apiClient.get(`/samples/${sampleId}/ai-summary`)), // Updated to use /samples endpoint
    ]);
  },
};
```

### **Image Handling Best Practices**

```typescript
// Optimized image compression for mobile
import * as ImageManipulator from 'expo-image-manipulator';

export const optimizeImageForUpload = async (imageUri: string, maxWidth = 2048) => {
  try {
    // Compress image for faster upload while maintaining quality for AI analysis
    const manipulatedImage = await ImageManipulator.manipulateAsync(
      imageUri,
      [
        { resize: { width: maxWidth } }, // Maintain aspect ratio
      ],
      {
        compress: 0.8, // 80% quality - balance between size and AI accuracy
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );
    
    return manipulatedImage.uri;
  } catch (error) {
    console.error('Image optimization failed:', error);
    return imageUri; // Fallback to original
  }
};
```

---

## 🔐 **Security Implementation**

### **Secure Storage Management**

```typescript
// Sensitive data storage using Expo SecureStore
import * as SecureStore from 'expo-secure-store';

export const secureStorage = {
  async storeCredentials(key: string, value: string) {
    await SecureStore.setItemAsync(key, value, {
      requireAuthentication: true,
      authenticationPrompt: 'Authenticate to access your data',
    });
  },
  
  async getCredentials(key: string): Promise<string | null> {
    return await SecureStore.getItemAsync(key, {
      requireAuthentication: true,
      authenticationPrompt: 'Authenticate to access your data',
    });
  },
  
  async clearCredentials(key: string) {
    await SecureStore.deleteItemAsync(key);
  },
};

// API key management
export const apiKeyManager = {
  async storeApiCredentials(session: any) {
    await secureStorage.storeCredentials('supabase_session', JSON.stringify(session));
  },
  
  async getStoredSession() {
    const sessionStr = await secureStorage.getCredentials('supabase_session');
    return sessionStr ? JSON.parse(sessionStr) : null;
  },
};
```

### **Biometric Authentication**

```typescript
// Biometric auth for sensitive operations
import * as LocalAuthentication from 'expo-local-authentication';

export const biometricAuth = {
  async isAvailable(): Promise<boolean> {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    return hasHardware && isEnrolled;
  },
  
  async authenticate(reason: string): Promise<boolean> {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use Passcode',
    });
    
    return result.success;
  },
  
  async protectSensitiveOperation(operation: () => Promise<any>, reason: string) {
    const isAvailable = await this.isAvailable();
    
    if (isAvailable) {
      const authenticated = await this.authenticate(reason);
      if (!authenticated) {
        throw new Error('Authentication required');
      }
    }
    
    return await operation();
  },
};
```

---

## 🧪 **Testing Strategy**

### **API Integration Tests**

```typescript
// Test utilities for API integration
import { apiClient } from '../api';

export const testHelpers = {
  async createTestPile(overrides = {}) {
    const testPile = {
      name: 'Test Pile',
      location: 'Test Location',
      pile_type: 'hot_compost',
      ...overrides,
    };
    
    const response = await apiClient.post('/api/piles', testPile);
    return response.data;
  },
  
  async createTestSoilSample(overrides = {}) {
    const testSample = {
      sample_name: 'Test Sample',
      collection_date: new Date().toISOString(),
      depth_cm: 15,
      ...overrides,
    };
    
    // Updated to use /samples endpoint for latest entitlement logic
    const response = await apiClient.post('/samples', testSample);
    return response.data;
  },
  
  async triggerAIAnalysis(frameId: string) {
    // Updated to use /samples endpoint for latest entitlement logic
    const response = await apiClient.post(`/samples/frames/${frameId}/analyze`);
    return response.data;
  },
};

// Example test cases
describe('Soil Analysis Integration', () => {
  test('should create soil sample and trigger AI analysis', async () => {
    const sample = await testHelpers.createTestSoilSample();
    expect(sample.id).toBeDefined();
    
    // Updated to use /samples endpoint for latest entitlement logic
    const frame = await apiClient.post(`/samples/${sample.id}/frames`, {
      frame_number: 1,
      magnification: '400x',
      image_url: 'https://example.com/test-image.jpg',
    });
    
    const analysis = await testHelpers.triggerAIAnalysis(frame.data.id);
    expect(analysis.status).toBe('queued');
  });
});
```

---

## 📈 **Monitoring & Analytics**

### **Performance Monitoring**

```typescript
// Performance tracking for mobile app
export const performanceMonitor = {
  startTimer(operation: string) {
    const start = Date.now();
    return {
      end: () => {
        const duration = Date.now() - start;
        this.logPerformance(operation, duration);
        return duration;
      },
    };
  },
  
  logPerformance(operation: string, duration: number) {
    console.log(`Performance: ${operation} took ${duration}ms`);
    
    // Send to analytics service
    if (duration > 5000) { // Log slow operations
      this.reportSlowOperation(operation, duration);
    }
  },
  
  async reportSlowOperation(operation: string, duration: number) {
    try {
      await apiClient.post('/api/analytics/performance', {
        operation,
        duration,
        platform: 'mobile',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Failed to report performance data:', error);
    }
  },
};
```

---

*This technical specification provides the foundation for seamless integration between the mobile application and the DeepSoil AI backend infrastructure. All endpoints and data models are based on the existing production backend system.* 