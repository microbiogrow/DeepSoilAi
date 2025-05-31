-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table for storing Govee API credentials linked to a facility and user
CREATE TABLE IF NOT EXISTS public.facility_govee_credentials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    api_key_encrypted TEXT NOT NULL, -- Stores the encrypted Govee API key
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_facility_user_govee_cred UNIQUE (facility_id, user_id) -- A facility can only have one Govee credential set per user
);

-- Add comments to the table and columns
COMMENT ON TABLE public.facility_govee_credentials IS '''Stores encrypted Govee API keys associated with a facility and user.''';
COMMENT ON COLUMN public.facility_govee_credentials.id IS '''Primary key for the Govee credential entry.''';
COMMENT ON COLUMN public.facility_govee_credentials.facility_id IS '''Foreign key referencing the facility this credential belongs to.''';
COMMENT ON COLUMN public.facility_govee_credentials.user_id IS '''Foreign key referencing the user who owns this credential and facility link.''';
COMMENT ON COLUMN public.facility_govee_credentials.api_key_encrypted IS '''The Govee API key, encrypted.''';
COMMENT ON COLUMN public.facility_govee_credentials.created_at IS '''Timestamp of when the credential entry was created.''';
COMMENT ON COLUMN public.facility_govee_credentials.updated_at IS '''Timestamp of when the credential entry was last updated.''';


-- Table for mapping Govee devices to a facility and user
CREATE TABLE IF NOT EXISTS public.facility_govee_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    govee_device_id TEXT NOT NULL, -- The unique identifier for the device from the Govee API
    govee_device_model TEXT NOT NULL, -- The model identifier for the device from the Govee API
    name_in_app TEXT, -- Optional user-defined friendly name for this device in our application
    is_hygrometer BOOLEAN DEFAULT TRUE, -- Indicates if the device is relevant as a hygrometer/thermometer
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_facility_user_govee_device UNIQUE (facility_id, user_id, govee_device_id) -- A specific Govee device can only be mapped once per facility per user
);

-- Add comments to the table and columns
COMMENT ON TABLE public.facility_govee_devices IS '''Maps Govee devices to a facility and user, storing their Govee IDs and models.''';
COMMENT ON COLUMN public.facility_govee_devices.id IS '''Primary key for the Govee device mapping.''';
COMMENT ON COLUMN public.facility_govee_devices.facility_id IS '''Foreign key referencing the facility this Govee device is associated with.''';
COMMENT ON COLUMN public.facility_govee_devices.user_id IS '''Foreign key referencing the user who owns this device mapping.''';
COMMENT ON COLUMN public.facility_govee_devices.govee_device_id IS '''The device ID as provided by the Govee API.''';
COMMENT ON COLUMN public.facility_govee_devices.govee_device_model IS '''The device model as provided by the Govee API.''';
COMMENT ON COLUMN public.facility_govee_devices.name_in_app IS '''A user-defined name for this Govee device within the DeepSoil application.''';
COMMENT ON COLUMN public.facility_govee_devices.is_hygrometer IS '''Flag to identify if the device is primarily a temperature/humidity sensor.''';
COMMENT ON COLUMN public.facility_govee_devices.created_at IS '''Timestamp of when the device mapping was created.''';
COMMENT ON COLUMN public.facility_govee_devices.updated_at IS '''Timestamp of when the device mapping was last updated.''';


-- Enable Row Level Security (RLS) for the new tables
ALTER TABLE public.facility_govee_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_govee_devices ENABLE ROW LEVEL SECURITY;

-- RLS Policies for facility_govee_credentials
-- Allow users to manage (select, insert, update, delete) their own Govee credentials
DROP POLICY IF EXISTS "Users can manage their own Govee credentials" ON public.facility_govee_credentials;
CREATE POLICY "Users can manage their own Govee credentials"
ON public.facility_govee_credentials
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- RLS Policies for facility_govee_devices
-- Allow users to manage (select, insert, update, delete) their own Govee device mappings
DROP POLICY IF EXISTS "Users can manage their own Govee device mappings" ON public.facility_govee_devices;
CREATE POLICY "Users can manage their own Govee device mappings"
ON public.facility_govee_devices
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Function to automatically update 'updated_at' timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for facility_govee_credentials
DROP TRIGGER IF EXISTS set_timestamp_facility_govee_credentials ON public.facility_govee_credentials;
CREATE TRIGGER set_timestamp_facility_govee_credentials
BEFORE UPDATE ON public.facility_govee_credentials
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger for facility_govee_devices
DROP TRIGGER IF EXISTS set_timestamp_facility_govee_devices ON public.facility_govee_devices;
CREATE TRIGGER set_timestamp_facility_govee_devices
BEFORE UPDATE ON public.facility_govee_devices
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column(); 