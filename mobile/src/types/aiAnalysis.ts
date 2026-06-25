/**
 * AI Analysis types — mirrors DSAI_frontend/src/types/aiAnalysis.ts.
 * These are used for the microscope camera integration (deferred to post-MVP).
 */

export type OrganismType =
  | 'bacteria'
  | 'actinobacteria'
  | 'fungi'
  | 'flagellate'
  | 'amoeba'
  | 'ciliate'
  | 'bacterial_feeding_nematodes'
  | 'fungal_feeding_nematodes'
  | 'predatory_nematodes'
  | 'omnivorous_nematodes'
  | 'other';

export type AIProvider = 'anthropic' | 'openai';

export type AIModel = 'claude-3-5-sonnet-20241022' | 'gpt-4-vision-preview';

export interface OrganismMeasurements {
  diameter_micrometers?: number;
  length_micrometers?: number;
  area_micrometers?: number;
  width_micrometers?: number;
}

export interface OrganismDetection {
  type: OrganismType;
  count: number;
  confidence: number;
  measurements: OrganismMeasurements;
  qualitative_notes: string;
}

export interface ImageQualityMetrics {
  overall_score: number;
  clarity: number;
  focus: number;
  lighting: number;
  contrast?: number;
  resolution?: number;
}

export interface AIAnalysisResult {
  frame_id: string;
  analysis_id?: string;
  organisms: OrganismDetection[];
  image_quality: ImageQualityMetrics;
  overall_confidence: number;
  processing_time_ms: number;
  provider: AIProvider;
  model: AIModel;
  analyzed_at: string;
  cost_tokens?: number;
}

export interface AIAnalysisRequest {
  provider: AIProvider;
  model: AIModel;
  auto_save?: boolean;
  priority?: 1 | 2 | 3 | 4 | 5;
  analysis_options?: {
    detect_organisms?: boolean;
    count_organisms?: boolean;
    measure_sizes?: boolean;
    identify_species?: boolean;
  };
}
