-- Create enum for application target types
CREATE TYPE compost_application_target_type AS ENUM ('bed', 'plant_set', 'plant');

-- Create enum for measurement units
CREATE TYPE measurement_unit AS ENUM ('kg', 'g', 'lb', 'oz', 'cubic_meters', 'cubic_feet', 'liters', 'gallons');

-- Create the compost_applications table
CREATE TABLE compost_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    pile_id UUID NOT NULL REFERENCES compost_piles(id) ON DELETE CASCADE,
    
    -- Target references
    bed_id UUID REFERENCES garden_beds(id) ON DELETE CASCADE,
    plant_set_id UUID REFERENCES plant_sets(id) ON DELETE CASCADE,
    plant_id UUID REFERENCES plants(id) ON DELETE CASCADE,
    
    -- Explicitly track the target type
    target_type compost_application_target_type NOT NULL,
    
    -- Application details
    amount DECIMAL(10,2) NOT NULL, -- Allow for decimal quantities
    unit measurement_unit NOT NULL, -- Unit of measurement
    application_date TIMESTAMP WITH TIME ZONE NOT NULL,
    
    -- Metadata
    metadata JSONB,
    source TEXT,
    type TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    
    -- Ensure only one target is set and it matches the target_type
    CONSTRAINT valid_target_combination CHECK (
        CASE target_type
            WHEN 'bed' THEN (bed_id IS NOT NULL AND plant_set_id IS NULL AND plant_id IS NULL)
            WHEN 'plant_set' THEN (bed_id IS NULL AND plant_set_id IS NOT NULL AND plant_id IS NULL)
            WHEN 'plant' THEN (bed_id IS NULL AND plant_set_id IS NULL AND plant_id IS NOT NULL)
        END
    ),
    
    -- Ensure amount is positive
    CONSTRAINT positive_amount CHECK (amount > 0)
);

-- Unique constraint to prevent duplicate applications
CREATE UNIQUE INDEX unique_compost_application_per_target_and_date
ON compost_applications (
    COALESCE(bed_id::text, plant_set_id::text, plant_id::text),
    pile_id,
    application_date
);

-- Enable RLS
ALTER TABLE compost_applications ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own compost applications"
    ON compost_applications FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own compost applications"
    ON compost_applications FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own compost applications"
    ON compost_applications FOR DELETE
    USING (auth.uid() = user_id);

-- Create indexes for common queries
CREATE INDEX idx_compost_applications_user_id ON compost_applications(user_id);
CREATE INDEX idx_compost_applications_bed_id ON compost_applications(bed_id);
CREATE INDEX idx_compost_applications_plant_set_id ON compost_applications(plant_set_id);
CREATE INDEX idx_compost_applications_plant_id ON compost_applications(plant_id);
CREATE INDEX idx_compost_applications_pile_id ON compost_applications(pile_id); 