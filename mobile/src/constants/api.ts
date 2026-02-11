// DeepSoil AI Mobile App - API Configuration
// This file contains all API endpoints and configuration constants
// Following the Mobile Technical Specifications document

// Base configuration for our backend API
export const API_CONFIG = {
  // Backend API base URL - Configured for Docker development environment
  BASE_URL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000',
  
  // API version for consistent versioning
  API_VERSION: 'v1',
  
  // Request timeout in milliseconds
  TIMEOUT: 30000,
  
  // Retry configuration for failed requests
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
} as const;

// Supabase configuration for authentication and real-time features
export const SUPABASE_CONFIG = {
  URL: '', // This will now be read from expo-constants in client.ts
  ANON_KEY: '', // This will now be read from expo-constants in client.ts
} as const;

// API endpoint paths organized by feature
export const API_ENDPOINTS = {
  // Health check endpoint
  HEALTH: '/health',
  
  // Authentication endpoints
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    PROFILE: '/auth/profile',
    UPDATE_PROFILE: '/auth/profile',
  },
  
  // Compost management endpoints
  COMPOST: {
    LIST: '/compost',
    CREATE: '/compost',
    DETAIL: (id: string) => `/compost/${id}`,
    UPDATE: (id: string) => `/compost/${id}`,
    DELETE: (id: string) => `/compost/${id}`,
    TEMPERATURE: (id: string) => `/compost/${id}/temperature`,
    MOISTURE: (id: string) => `/compost/${id}/moisture`,
    IMAGES: (id: string) => `/compost/${id}/images`,
  },
  
  // Soil analysis endpoints with AI features
  SOIL: {
    ANALYSIS: '/soil/analysis',
    MICROSCOPE: '/soil/microscope',
    AI_ANALYSIS: '/soil/ai-analysis',
    REPORTS: '/soil/reports',
    HISTORY: '/soil/history',
  },
  
  // Plant and garden management endpoints
  PLANTS: {
    LIST: '/plants',
    CREATE: '/plants',
    DETAIL: (id: string) => `/plants/${id}`,
    UPDATE: (id: string) => `/plants/${id}`,
    DELETE: (id: string) => `/plants/${id}`,
    HEALTH_CHECK: (id: string) => `/plants/${id}/health`,
  },
  
  // Garden management endpoints
  GARDENS: {
    LIST: '/gardens',
    CREATE: '/gardens',
    DETAIL: (id: string) => `/gardens/${id}`,
    UPDATE: (id: string) => `/gardens/${id}`,
    DELETE: (id: string) => `/gardens/${id}`,
  },
  
  // Sample and Core data capture endpoints
  SAMPLES: {
    CREATE_SAMPLE: '/samples',
    LIST_SAMPLES: '/samples',
    GET_DETAILS: (sampleId: string) => `/samples/${sampleId}`,
    ADD_CORE: (sampleId: string) => `/samples/${sampleId}/cores`,
    UPLOAD_CORE_MEDIA: (coreId: string) => `/cores/${coreId}/media`,
    // Frame endpoints migrated from /api/soil-samples to /samples for latest entitlement logic
    UPDATE_FRAME: (frameId: string) => `/samples/frames/${frameId}`,
    ANALYZE_FRAME: (frameId: string) => `/samples/frames/${frameId}/analyze`,
    CREATE_FRAME: (sampleId: string) => `/samples/${sampleId}/frames`,
  },
  
  // Calendar Events / Activity endpoints
  CALENDAR: {
    LIST: '/calendar-events',
    CREATE: '/calendar-events',
    DETAIL: (id: string) => `/calendar-events/${id}`,
    UPDATE: (id: string) => `/calendar-events/${id}`,
    DELETE: (id: string) => `/calendar-events/${id}`,
    BY_DATE_RANGE: (startDate: string, endDate: string) => 
      `/calendar-events?start_date=${startDate}&end_date=${endDate}`,
    BY_ENTITY: (entityType: string, entityId: string) => 
      `/calendar-events?entity_type=${entityType}&entity_id=${entityId}`,
  },
  
  // Xylo AI conversation system endpoints
  AI_CHAT: {
    SESSIONS: '/api/xylo/sessions',
    NEW_SESSION: '/api/xylo/sessions',
    MESSAGES: (sessionId: string) => `/api/xylo/sessions/${sessionId}/messages`,
    SEND_MESSAGE: '/api/xylo',
  },
  
  // File upload endpoints for images and documents
  UPLOADS: {
    IMAGE: '/uploads/image',
    DOCUMENT: '/uploads/document',
    MICROSCOPE_IMAGE: '/uploads/microscope',
  },
} as const;

// HTTP status codes for consistent error handling
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

// Request headers configuration
export const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
} as const;

// Image upload configuration
export const IMAGE_CONFIG = {
  MAX_SIZE: 10 * 1024 * 1024, // 10MB max file size for images
  ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  QUALITY: 0.8, // Image compression quality for uploads
} as const;

// WebSocket configuration for real-time updates
export const WEBSOCKET_CONFIG = {
  URL: process.env.EXPO_PUBLIC_WS_URL || 'ws://localhost:3000',
  RECONNECT_INTERVAL: 5000,
  MAX_RECONNECT_ATTEMPTS: 5,
} as const; 