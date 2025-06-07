-- 1. Create the soil_compaction_readings table
CREATE TABLE public.soil_compaction_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reading_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
    
    facility_id UUID REFERENCES public.facilities(id) ON DELETE CASCADE,
    bed_id UUID REFERENCES public.garden_beds(id) ON DELETE CASCADE,
    plant_set_id UUID REFERENCES public.plant_sets(id) ON DELETE CASCADE,
    planting_id UUID REFERENCES public.plantings(id) ON DELETE CASCADE,
    
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    
    penetrometer_depth_inches DECIMAL(5,2) NOT NULL,
    pressure_psi DECIMAL(5,2),
    
    soil_moisture TEXT CHECK (soil_moisture IN ('dry', 'slightly_moist', 'moist', 'wet', 'saturated', 'other')), -- Added 'other' for flexibility
    equipment_details TEXT,
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()) NOT NULL,

    CONSTRAINT check_at_least_one_link CHECK (COALESCE(facility_id, bed_id, plant_set_id, planting_id) IS NOT NULL)
);

-- Add comments to table and columns
COMMENT ON TABLE public.soil_compaction_readings IS 'Stores soil compaction readings taken by users, linked to various garden structures.';
COMMENT ON COLUMN public.soil_compaction_readings.facility_id IS 'Link to the facility if the reading is general for the facility.';
COMMENT ON COLUMN public.soil_compaction_readings.bed_id IS 'Link to the garden bed if the reading is specific to a bed.';
COMMENT ON COLUMN public.soil_compaction_readings.plant_set_id IS 'Link to the plant set if the reading is specific to a plant set.';
COMMENT ON COLUMN public.soil_compaction_readings.planting_id IS 'Link to the specific planting instance for the most granular readings.';
COMMENT ON COLUMN public.soil_compaction_readings.penetrometer_depth_inches IS 'Depth reading from the penetrometer in total inches.';
COMMENT ON COLUMN public.soil_compaction_readings.pressure_psi IS 'Pressure reading (e.g., PSI) from the penetrometer, if available.';
COMMENT ON COLUMN public.soil_compaction_readings.soil_moisture IS 'General assessment of soil moisture at the time of reading.';

-- 2. Create the trigger function to populate parent foreign keys
CREATE OR REPLACE FUNCTION public.populate_soil_compaction_parent_fks()
RETURNS TRIGGER AS $$
DECLARE
    v_planting_plant_set_id UUID;
    v_planting_bed_id UUID;
    v_plant_set_bed_id UUID;
    v_bed_facility_id UUID;
BEGIN
    -- If planting_id is provided, it's the most specific reference.
    -- Populate plant_set_id, bed_id, and facility_id based on the planting.
    IF NEW.planting_id IS NOT NULL THEN
        SELECT p.plant_set_id, COALESCE(p.garden_bed_id, ps.bed_id)
        INTO v_planting_plant_set_id, v_planting_bed_id
        FROM public.plantings p
        LEFT JOIN public.plant_sets ps ON p.plant_set_id = ps.id
        WHERE p.id = NEW.planting_id;

        NEW.plant_set_id := v_planting_plant_set_id;
        NEW.bed_id := v_planting_bed_id;

        IF NEW.bed_id IS NOT NULL THEN
            SELECT gb.facility_id
            INTO NEW.facility_id
            FROM public.garden_beds gb
            WHERE gb.id = NEW.bed_id;
        END IF;

    -- Else if plant_set_id is provided (and planting_id was NULL)
    -- Populate bed_id and facility_id based on the plant_set.
    ELSIF NEW.plant_set_id IS NOT NULL THEN
        SELECT ps.bed_id
        INTO v_plant_set_bed_id
        FROM public.plant_sets ps
        WHERE ps.id = NEW.plant_set_id;
        
        NEW.bed_id := v_plant_set_bed_id;

        IF NEW.bed_id IS NOT NULL THEN
            SELECT gb.facility_id
            INTO NEW.facility_id
            FROM public.garden_beds gb
            WHERE gb.id = NEW.bed_id;
        END IF;

    -- Else if bed_id is provided (and planting_id, plant_set_id were NULL)
    -- Populate facility_id based on the bed.
    ELSIF NEW.bed_id IS NOT NULL THEN
        SELECT gb.facility_id
        INTO v_bed_facility_id
        FROM public.garden_beds gb
        WHERE gb.id = NEW.bed_id;
        
        NEW.facility_id := v_bed_facility_id;
    END IF;
    -- If only facility_id was provided by the user, no further parent lookups are needed as it's the top level.

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER; 
-- Using SECURITY DEFINER to ensure the function can read parent tables,
-- even if the invoking user doesn't have direct SELECT grants on them.
-- Ensure the owner of this function has necessary SELECT privileges on plantings, plant_sets, and garden_beds.

COMMENT ON FUNCTION public.populate_soil_compaction_parent_fks() IS 'Automatically populates parent foreign keys (facility_id, bed_id, plant_set_id) on soil_compaction_readings based on the most specific link provided (planting_id, plant_set_id, or bed_id).';

-- 3. Create the trigger that calls the function
CREATE TRIGGER trigger_populate_soil_compaction_parents
BEFORE INSERT OR UPDATE ON public.soil_compaction_readings
FOR EACH ROW
EXECUTE FUNCTION public.populate_soil_compaction_parent_fks();

-- 4. Enable Row Level Security (RLS) on the table
ALTER TABLE public.soil_compaction_readings ENABLE ROW LEVEL SECURITY;

-- 5. Create RLS policies
-- Users can select their own readings
CREATE POLICY "Allow individual select access"
ON public.soil_compaction_readings
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert new readings for themselves
CREATE POLICY "Allow individual insert access"
ON public.soil_compaction_readings
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own readings
CREATE POLICY "Allow individual update access"
ON public.soil_compaction_readings
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own readings
CREATE POLICY "Allow individual delete access"
ON public.soil_compaction_readings
FOR DELETE
USING (auth.uid() = user_id);

-- Function to update the updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at on row update for soil_compaction_readings
CREATE TRIGGER handle_updated_at_soil_compaction_readings
BEFORE UPDATE ON public.soil_compaction_readings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
