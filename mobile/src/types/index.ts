// DeepSoil AI Mobile App - Type Definitions
// This file contains all TypeScript interfaces and types
// Based on the data models from our Mobile Technical Specifications

// =============================================================================
// USER & AUTHENTICATION TYPES
// =============================================================================

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatar?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  preferences: UserPreferences;
}

export type UserRole = 'admin' | 'user' | 'premium';

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  notifications: {
    push: boolean;
    email: boolean;
    compostReminders: boolean;
    soilAnalysisReports: boolean;
  };
  units: {
    temperature: 'celsius' | 'fahrenheit';
    weight: 'metric' | 'imperial';
  };
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  token?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

// =============================================================================
// COMPOST PILE MANAGEMENT TYPES
// =============================================================================

export interface CompostPile {
  id: string;
  name: string;
  description?: string;
  location: Location;
  status: CompostStatus;
  startDate: string;
  estimatedCompletionDate?: string;
  size: CompostSize;
  ingredients: CompostIngredient[];
  readings: CompostReading[];
  images: CompostImage[];
  notes: CompostNote[];
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export type CompostStatus = 'active' | 'curing' | 'ready' | 'archived';

export interface CompostSize {
  length: number;
  width: number;
  height: number;
  volume: number; // calculated in cubic feet/meters
  unit: 'metric' | 'imperial';
}

export interface CompostIngredient {
  id: string;
  name: string;
  type: 'green' | 'brown'; // nitrogen-rich vs carbon-rich
  amount: number;
  unit: string;
  dateAdded: string;
  carbonNitrogenRatio?: number;
}

export interface CompostReading {
  id: string;
  type: 'temperature' | 'moisture' | 'ph' | 'turning';
  value: number;
  unit: string;
  timestamp: string;
  notes?: string;
  location?: ReadingLocation; // different spots in the pile
}

export interface ReadingLocation {
  x: number; // position within the pile
  y: number;
  depth: number;
}

export interface CompostImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  caption?: string;
  timestamp: string;
  metadata: ImageMetadata;
}

export interface CompostNote {
  id: string;
  content: string;
  type: 'observation' | 'action' | 'reminder';
  timestamp: string;
  images?: string[]; // image IDs
}

// =============================================================================
// SOIL ANALYSIS & MICROSCOPE DATA TYPES
// =============================================================================

/**
 * @interface MicroscopeFrame
 * @description Represents a single microscope slide analysis frame.
 * This is a critical data structure for the AI-based soil analysis feature,
 * capturing the image and its analysis status.
 * Based on the mobile technical specifications.
 */
export interface MicroscopeFrame {
  id: string;
  soil_sample_id: string;
  frame_number: number; // e.g., 1-25 for standard analysis
  magnification: '100x' | '400x' | '1000x';
  image_url?: string;
  video_url?: string;
  analysis_status: 'pending' | 'ai_processing' | 'ai_complete' | 'manually_reviewed' | 'approved';
  created_at: string;
  updated_at: string;
}

/**
 * @interface AIAnalysisResult
 * @description Defines the structure for the results of an AI analysis on a microscope frame.
 * It details the type of organism detected, its count, confidence score, and other metadata.
 * Based on the mobile technical specifications.
 */
export interface AIAnalysisResult {
  id:string;
  frame_id: string;
  organism_type: 'bacteria' | 'fungi' | 'protozoa_flagellates' | 'protozoa_amoeba' | 
                 'protozoa_ciliates' | 'nematodes_bacterial_feeding' | 'nematodes_fungal_feeding' |
                 'nematodes_predatory' | 'arthropods' | 'other_microorganisms' | 'unidentified';
  count: number;
  confidence_score: number; // A value between 0.0 and 1.0
  size_micrometers?: number;
  morphology_description?: string;
  location_description?: string;
  source: 'ai_analysis' | 'manual_count';
  ai_provider?: 'anthropic' | 'openai';
  created_at: string;
  updated_at: string;
}


export interface SoilSample {
  id: string;
  name: string;
  description?: string;
  location: Location;
  collectionDate: string;
  depth: number; // depth in cm/inches
  soilType?: SoilType;
  analysis: SoilAnalysis;
  microscopeData?: MicroscopeData;
  aiInsights?: AIAnalysisResult;
  images: SoilImage[];
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export type SoilType = 'clay' | 'sand' | 'silt' | 'loam' | 'peat' | 'chalk';

export interface SoilAnalysis {
  location: string;
  pH: number;
  nitrogen: 'Low' | 'Medium' | 'High' | 'Analyzing...';
  phosphorus: 'Low' | 'Medium' | 'High' | 'Analyzing...';
  potassium: 'Low' | 'Medium' | 'High' | 'Analyzing...';
  organic_matter?: number;
  texture?: 'Sandy' | 'Clay' | 'Loam';
  imageUri?: string; // Optional URI for the soil image
}

export interface MicroscopeData {
  id: string;
  images: MicroscopeImage[];
  magnification: number;
  detectedOrganisms: DetectedOrganism[];
  soilStructure: SoilStructureAnalysis;
  aiProcessed: boolean;
  analysisDate: string;
}

export interface MicroscopeImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  magnification: number;
  fieldOfView: number; // in micrometers
  metadata: ImageMetadata;
  annotations?: ImageAnnotation[];
}

export interface DetectedOrganism {
  id: string;
  type: OrganismType;
  name: string;
  count: number;
  confidence: number; // AI confidence score 0-1
  boundingBoxes: BoundingBox[];
  healthIndicator: 'beneficial' | 'neutral' | 'harmful';
}

export type OrganismType = 'bacteria' | 'fungi' | 'protozoa' | 'nematode' | 'arthropod' | 'other';

export interface SoilStructureAnalysis {
  porosity: number; // percentage
  aggregateStability: number;
  particleSize: ParticleSizeDistribution;
  compaction: CompactionLevel;
}

export interface ParticleSizeDistribution {
  sand: number; // percentage
  silt: number;
  clay: number;
}

export type CompactionLevel = 'none' | 'light' | 'moderate' | 'severe';

export interface AIAnalysisResult {
  id: string;
  soilHealthScore: number; // 0-100
  recommendations: AIRecommendation[];
  riskFactors: RiskFactor[];
  confidence: number;
  processedAt: string;
  model: string; // AI model version used
}

export interface AIRecommendation {
  category: RecommendationCategory;
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  actionItems: string[];
  expectedOutcome?: string;
}

export type RecommendationCategory = 'fertilization' | 'irrigation' | 'pest_control' | 'soil_amendment' | 'planting';

export interface RiskFactor {
  type: RiskType;
  severity: 'low' | 'medium' | 'high';
  description: string;
  mitigation: string[];
}

export type RiskType = 'nutrient_deficiency' | 'ph_imbalance' | 'pest_presence' | 'disease_risk' | 'contamination';

// =============================================================================
// FIELD DATA CAPTURE (SAMPLE & CORE) TYPES
// =============================================================================

export interface Sample {
  id: string;
  name: string;
  collection_date: string;
  notes?: string;
  cores: Core[];
  frames: MicroscopeFrame[]; // Added based on technical specification for AI analysis
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export interface Core {
  id: string;
  sampleId: string;
  latitude: number;
  longitude: number;
  notes?: string;
  media: CoreMedia[];
  createdAt: string;
  updatedAt: string;
}

export interface CoreMedia {
  id: string;
  coreId: string;
  url: string;
  thumbnailUrl?: string;
  type: 'image' | 'video';
  timestamp: string;
  fileSize: number;
  mimeType: string;
}

export type CreateSample = Pick<Sample, 'name' | 'collection_date' | 'notes'>;

export type CreateCore = Pick<Core, 'latitude' | 'longitude' | 'notes'>;

// =============================================================================
// PLANT & GARDEN MANAGEMENT TYPES
// =============================================================================

export interface Plant {
  id: string;
  name: string;
  scientificName?: string;
  variety?: string;
  gardenId?: string;
  location: Location;
  plantingDate: string;
  harvestDate?: string;
  status: PlantStatus;
  healthScore?: number; // 0-100
  growth: GrowthRecord[];
  careLog: CareLogEntry[];
  images: PlantImage[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export type PlantStatus = 'seedling' | 'growing' | 'flowering' | 'fruiting' | 'harvested' | 'dead';

export interface Garden {
  id: string;
  name: string;
  description?: string;
  location: Location;
  size: GardenSize;
  soilType: SoilType;
  sunExposure: SunExposure;
  plants: string[]; // plant IDs
  zones: GardenZone[];
  images: GardenImage[];
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export interface GardenSize {
  area: number; // square feet/meters
  unit: 'metric' | 'imperial';
  dimensions?: {
    length: number;
    width: number;
  };
}

export type SunExposure = 'full_sun' | 'partial_sun' | 'partial_shade' | 'full_shade';

export interface GardenZone {
  id: string;
  name: string;
  purpose: string; // e.g., "vegetables", "herbs", "flowers"
  coordinates: Coordinate[];
  soilConditions?: SoilAnalysis;
}

export interface Coordinate {
  x: number;
  y: number;
}

export interface GrowthRecord {
  id: string;
  date: string;
  height?: number;
  spread?: number;
  healthScore: number;
  notes?: string;
  images?: string[];
}

export interface CareLogEntry {
  id: string;
  type: CareType;
  date: string;
  details: string;
  amount?: number;
  unit?: string;
  nextDue?: string;
}

export type CareType = 'watering' | 'fertilizing' | 'pruning' | 'pesticide' | 'harvesting' | 'other';

// =============================================================================
// AI CONVERSATION SYSTEM TYPES (XYLO AI)
// =============================================================================

export interface Conversation {
  id: string;
  title?: string;
  context: ConversationContext;
  messages: Message[];
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
  userId: string;
}

export interface ConversationContext {
  type: ContextType;
  relatedIds: string[]; // IDs of related compost, soil, plant records
  location?: Location;
  currentSeason?: string;
  userExpertise: ExpertiseLevel;
}

export type ContextType = 'general' | 'compost' | 'soil' | 'plant' | 'garden' | 'troubleshooting';
export type ConversationStatus = 'active' | 'archived' | 'deleted';
export type ExpertiseLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachments?: MessageAttachment[];
  metadata?: MessageMetadata;
}

export interface MessageAttachment {
  id: string;
  type: 'image' | 'document' | 'data';
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

export interface MessageMetadata {
  processingTime?: number;
  confidence?: number;
  sources?: string[]; // references to data sources used
  actions?: SuggestedAction[];
}

export interface SuggestedAction {
  type: ActionType;
  label: string;
  data: Record<string, any>;
}

export type ActionType = 'create_reminder' | 'add_to_calendar' | 'create_note' | 'take_photo' | 'record_data';

// =============================================================================
// AI CHAT TYPES
// =============================================================================

export interface ConversationSession {
  id: string;
  user_id: string;
  title?: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
}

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

// =============================================================================
// SHARED/COMMON TYPES
// =============================================================================

export interface Location {
  latitude: number;
  longitude: number;
  address?: string;
  name?: string; // e.g., "Backyard Northwest Corner"
}

export interface ImageMetadata {
  width: number;
  height: number;
  fileSize: number;
  mimeType: string;
  exif?: ExifData;
  location?: Location;
  timestamp: string;
}

export interface ExifData {
  camera?: string;
  lens?: string;
  iso?: number;
  aperture?: number;
  shutterSpeed?: string;
  focalLength?: number;
}

export interface ImageAnnotation {
  id: string;
  type: 'rectangle' | 'circle' | 'polygon' | 'point';
  coordinates: number[];
  label: string;
  confidence?: number;
  metadata?: Record<string, any>;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

// Type aliases for image types
export type SoilImage = CompostImage;
export type PlantImage = CompostImage;
export type GardenImage = CompostImage;

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  message?: string;
  timestamp: string;
}

export type { ApiError } from '../api/client';

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

// Form types for creating/updating records
export type CreateCompostPile = Optional<CompostPile, 'id' | 'createdAt' | 'updatedAt' | 'userId'>;
export type UpdateCompostPile = Partial<CreateCompostPile>;

export type CreateSoilSample = Optional<SoilSample, 'id' | 'createdAt' | 'updatedAt' | 'userId'>;
export type UpdateSoilSample = Partial<CreateSoilSample>;

export type CreatePlant = Optional<Plant, 'id' | 'createdAt' | 'updatedAt' | 'userId'>;
export type UpdatePlant = Partial<CreatePlant>;

export type CreateGarden = Optional<Garden, 'id' | 'createdAt' | 'updatedAt' | 'userId'>;
export type UpdateGarden = Partial<CreateGarden>;

// Navigation types
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  Loading: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Activity: undefined;
  Compost: undefined;
  Soil: undefined;
  Plants: undefined;
  Samples: undefined;
  Chat: undefined;
  Settings: undefined;
};

export type CompostStackParamList = {
  CompostList: undefined;
  CompostDetail: { id: string };
  CompostCreate: undefined;
  CompostEdit: { id: string };
  GardenView: { id: string };
};

export type SoilStackParamList = {
  SoilList: undefined;
  SoilDetail: { id: string };
  SoilAnalysis: undefined;
  MicroscopeCapture: undefined;
};

export type PlantStackParamList = {
  PlantList: undefined;
  PlantDetail: { id: string };
  PlantCreate: undefined;
  PlantEdit: { id: string };
  GardenView: { id: string };
};

export type SampleStackParamList = {
  SampleList: undefined;
  SampleDetail: { sampleId: string };
  AddCore: { sampleId: string };
  Camera: { coreId: string };
};

// =============================================================================
// CALENDAR EVENT / ACTIVITY TYPES
// =============================================================================

export type CalendarEventType = 
  | 'PILE_CREATED'
  | 'PILE_TURNED'
  | 'PILE_STAGE_CHANGED'
  | 'TEMPERATURE_READING_LOGGED'
  | 'MOISTURE_READING_LOGGED'
  | 'SAMPLE_CREATED'
  | 'CORE_ADDED'
  | 'FRAME_ANALYZED'
  | 'GARDEN_CREATED'
  | 'PLANT_ADDED'
  | 'PLANT_HARVESTED'
  | 'COMPOST_APPLIED'
  | 'GENERAL_LOG_ENTRY';

export type CalendarEventEntityType = 
  | 'PILE'
  | 'SAMPLE'
  | 'CORE'
  | 'FRAME'
  | 'GARDEN'
  | 'PLANT'
  | 'SYSTEM'
  | 'BED'
  | 'NONE';

export interface CalendarEvent {
  id: string;
  user_id: string;
  created_at: string;
  title: string;
  event_date: string;
  description?: string;
  source: string;
  related_entity_id?: string;
  event_type?: CalendarEventType;
  related_entity_type?: CalendarEventEntityType;
  metadata?: Record<string, any>;
}

export interface CreateCalendarEvent {
  title: string;
  event_date: string;
  description?: string;
  source: string;
  related_entity_id?: string;
  event_type?: CalendarEventType;
  related_entity_type?: CalendarEventEntityType;
  metadata?: Record<string, any>;
}

export type ActivityStackParamList = {
  ActivityList: undefined;
  ActivityDetail: { eventId: string };
};

// Represents a user profile
export interface UserProfile {
  updated_at: string;
}

/**
 * Represents user credentials for authentication.
 */
export interface Credentials {
  email: string;
  password?: string; // Password might be optional for other auth methods in the future
}

/**
 * Represents the successful response from the authentication endpoint.
 */
export interface AuthResponse {
  token: string;
  user: User;
} 