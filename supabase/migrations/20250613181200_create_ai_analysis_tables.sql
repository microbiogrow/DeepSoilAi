-- AI Analysis Tables for Microscope Image Analysis
-- These tables support the AI-powered analysis of microscope images
-- Run this after the main soil samples tables are created

-- Table to store raw AI analysis results
CREATE TABLE IF NOT EXISTS ai_analysis_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    frame_id UUID NOT NULL REFERENCES soil_sample_analysis_frames(id) ON DELETE CASCADE,
    analysis_data JSONB NOT NULL, -- Stores the complete analysis result including organisms, image_quality, etc.
    confidence_score DECIMAL(3,2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
    model_used VARCHAR(100) NOT NULL, -- e.g., "anthropic:claude-3-5-sonnet-20241022"
    processing_time_ms INTEGER NOT NULL,
    status VARCHAR(50) DEFAULT 'completed' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table to manage AI analysis job queue for async processing
CREATE TABLE IF NOT EXISTS ai_analysis_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    frame_id UUID NOT NULL REFERENCES soil_sample_analysis_frames(id) ON DELETE CASCADE,
    priority INTEGER DEFAULT 3 CHECK (priority >= 1 AND priority <= 5), -- 1 = highest, 5 = lowest
    status VARCHAR(50) DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
    retry_count INTEGER DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Prevent duplicate queue entries for the same frame
    UNIQUE(frame_id)
);

-- Add source column to existing soil_sample_frame_data table to distinguish manual vs AI entries
-- This assumes the table already exists from the main soil samples schema
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'soil_sample_frame_data' 
        AND column_name = 'source'
    ) THEN
        ALTER TABLE soil_sample_frame_data 
        ADD COLUMN source VARCHAR(20) DEFAULT 'manual' CHECK (source IN ('manual', 'ai'));
    END IF;
END $$;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ai_analysis_results_frame_id ON ai_analysis_results(frame_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_results_created_at ON ai_analysis_results(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_results_confidence ON ai_analysis_results(confidence_score DESC);

CREATE INDEX IF NOT EXISTS idx_ai_analysis_queue_status ON ai_analysis_queue(status);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_queue_priority ON ai_analysis_queue(priority, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_queue_frame_id ON ai_analysis_queue(frame_id);

CREATE INDEX IF NOT EXISTS idx_soil_sample_frame_data_source ON soil_sample_frame_data(source);

-- Comments for documentation
COMMENT ON TABLE ai_analysis_results IS 'Stores complete AI analysis results for microscope images including organism detections, measurements, and confidence scores';
COMMENT ON TABLE ai_analysis_queue IS 'Manages queued AI analysis jobs for async processing of microscope images';

COMMENT ON COLUMN ai_analysis_results.analysis_data IS 'JSONB containing complete analysis: organisms array, image_quality metrics, raw_ai_response, etc.';
COMMENT ON COLUMN ai_analysis_results.confidence_score IS 'Overall confidence score from 0.0 to 1.0 for the entire analysis';
COMMENT ON COLUMN ai_analysis_results.model_used IS 'AI model identifier used for analysis (provider:model format)';
COMMENT ON COLUMN ai_analysis_results.processing_time_ms IS 'Time taken to complete the analysis in milliseconds';

COMMENT ON COLUMN ai_analysis_queue.priority IS 'Priority level: 1=highest, 2=high, 3=normal, 4=low, 5=lowest';
COMMENT ON COLUMN ai_analysis_queue.retry_count IS 'Number of retry attempts for failed analyses';

-- Example of how to query analysis results:
/*
-- Get latest AI analysis for a frame
SELECT 
    ar.*,
    ar.analysis_data->>'overall_confidence' as overall_confidence,
    jsonb_array_length(ar.analysis_data->'organisms') as organism_types_found
FROM ai_analysis_results ar 
WHERE frame_id = 'your-frame-id' 
ORDER BY created_at DESC 
LIMIT 1;

-- Get all organisms detected in an analysis
SELECT 
    ar.frame_id,
    organism.value->>'type' as organism_type,
    (organism.value->>'count')::integer as count,
    (organism.value->>'confidence')::decimal as confidence
FROM ai_analysis_results ar,
     jsonb_array_elements(ar.analysis_data->'organisms') as organism
WHERE ar.frame_id = 'your-frame-id'
ORDER BY (organism.value->>'confidence')::decimal DESC;

-- Get queue status and priority
SELECT 
    aq.*,
    f.frame_number,
    s.name as sample_name
FROM ai_analysis_queue aq
JOIN soil_sample_analysis_frames f ON aq.frame_id = f.id
JOIN soil_samples s ON f.soil_sample_id = s.id
WHERE aq.status = 'queued'
ORDER BY aq.priority, aq.created_at;
*/ 