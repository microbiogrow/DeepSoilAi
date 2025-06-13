-- Update soil_samples table to support consultant workflow
ALTER TABLE soil_samples
    -- Add for_user_id to track who the analysis is for
    ADD COLUMN for_user_id UUID REFERENCES auth.users(id),
    -- Add assigned_consultant to track who is working on it
    ADD COLUMN assigned_consultant UUID REFERENCES auth.users(id),
    -- Add analysis_report_id to link to generated reports
    ADD COLUMN analysis_report_id UUID,
    -- Update status enum to match new requirements
    ALTER COLUMN status TYPE TEXT USING 
        CASE status
            WHEN 'Collected' THEN 'pending'
            WHEN 'In-Analysis' THEN 'in_progress'
            WHEN 'Completed' THEN 'complete'
            ELSE 'cancelled'
        END;

-- Add RLS policies for the new fields
ALTER TABLE soil_samples ENABLE ROW LEVEL SECURITY;

-- Policy for users to see their own samples and samples assigned to them
CREATE POLICY "Users can view their own samples and assigned samples"
    ON soil_samples
    FOR SELECT
    USING (
        user_id = auth.uid() OR 
        for_user_id = auth.uid() OR 
        assigned_consultant = auth.uid()
    );

-- Policy for users to create samples for themselves or clients
CREATE POLICY "Users can create samples"
    ON soil_samples
    FOR INSERT
    WITH CHECK (
        user_id = auth.uid() AND
        (for_user_id = auth.uid() OR EXISTS (
            SELECT 1 FROM user_roles 
            WHERE user_id = auth.uid() 
            AND role = 'consultant'
        ))
    );

-- Policy for consultants to update assigned samples
CREATE POLICY "Consultants can update assigned samples"
    ON soil_samples
    FOR UPDATE
    USING (
        assigned_consultant = auth.uid() AND
        EXISTS (
            SELECT 1 FROM user_roles 
            WHERE user_id = auth.uid() 
            AND role = 'consultant'
        )
    );

-- Add index for faster queries on assigned_consultant
CREATE INDEX idx_soil_samples_assigned_consultant ON soil_samples(assigned_consultant);

-- Add index for faster queries on for_user_id
CREATE INDEX idx_soil_samples_for_user_id ON soil_samples(for_user_id); 