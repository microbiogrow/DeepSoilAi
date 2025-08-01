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
  
  // Sample and Core data capture endpoints - MIGRATED TO /samples
  SAMPLES: {
    CREATE_SAMPLE: '/samples',
    LIST_SAMPLES: '/samples',
    GET_DETAILS: (sampleId: string) => `/samples/${sampleId}`,
    ADD_CORE: (sampleId: string) => `/samples/${sampleId}/cores`,
    UPLOAD_CORE_MEDIA: (coreId: string) => `/cores/${coreId}/media`,
    // Updated frame endpoints to use /samples instead of /api/soil-samples
    UPDATE_FRAME: (frameId: string) => `/samples/frames/${frameId}`,
    ANALYZE_FRAME: (frameId: string) => `/samples/frames/${frameId}/analyze`,
    CREATE_FRAME: (sampleId: string) => `/samples/${sampleId}/frames`,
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