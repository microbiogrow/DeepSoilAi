SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- Ensure pgvector extension is installed before any use of the vector type
-- This block runs outside a transaction, which is required on some managed Postgres services
DO $$ BEGIN EXECUTE 'CREATE EXTENSION IF NOT EXISTS vector SCHEMA public'; EXCEPTION WHEN OTHERS THEN NULL; END $$;






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgjwt" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






DO $$ BEGIN
    CREATE TYPE "public"."calendar_event_entity_type" AS ENUM (
        'PILE',
        'PILE_RECIPE',
        'TEMPERATURE_READING',
        'MOISTURE_READING',
        'FACILITY',
        'GARDEN_BED',
        'USER_NOTE',
        'NONE'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."calendar_event_entity_type" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."calendar_event_type" AS ENUM (
        'PILE_CREATED',
        'PILE_RECIPE_DEFINED',
        'PILE_RECIPE_COMPLETED',
        'PILE_ACTIVATED',
        'PILE_STAGE_CHANGED',
        'PILE_BUILDOUT_LOGGED',
        'PILE_TURNED',
        'PILE_MATURATION_STARTED',
        'PILE_COMPLETED',
        'PILE_DELETED',
        'TEMPERATURE_READING_LOGGED',
        'MOISTURE_READING_LOGGED',
        'NOTE_ADDED_TO_PILE',
        'FACILITY_CREATED',
        'BED_CREATED',
        'GENERAL_LOG_ENTRY'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."calendar_event_type" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."compost_application_target_type" AS ENUM (
        'bed',
        'plant_set',
        'plant'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."compost_application_target_type" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."measurement_unit" AS ENUM (
        'kg',
        'g',
        'lb',
        'oz',
        'cubic_meters',
        'cubic_feet',
        'liters',
        'gallons'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."measurement_unit" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."moisture_reading_method_enum" AS ENUM (
        'hand_squeeze',
        'probe',
        'visual_estimate',
        'other'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."moisture_reading_method_enum" OWNER TO "postgres";

COMMENT ON TYPE "public"."moisture_reading_method_enum" IS 'Enumeration of methods for taking a moisture reading.';

DO $$ BEGIN
    CREATE TYPE "public"."moisture_status" AS ENUM (
        'Very Dry',
        'Dry',
        'Optimal',
        'Wet',
        'Very Wet'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."moisture_status" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."organism_type" AS ENUM (
        'bacteria',
        'actinobacteria',
        'fungi',
        'flagellate',
        'amoeba',
        'ciliate',
        'nematode_bacterial',
        'nematode_fungal',
        'nematode_predatory',
        'nematode_root',
        'other'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."organism_type" OWNER TO "postgres";

DO $$ BEGIN
    CREATE TYPE "public"."pile_material_category" AS ENUM (
        'Hi-Nitrogen',
        'Greens',
        'Woody'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."pile_material_category" OWNER TO "postgres";

COMMENT ON TYPE "public"."pile_material_category" IS 'Pile Ingredient Category';

DO $$ BEGIN
    CREATE TYPE "public"."pile_stage" AS ENUM (
        'New',
        'Prep',
        'Active',
        'Mature',
        'Finished',
        'Deleted'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."pile_stage" OWNER TO "postgres";






DO $$ BEGIN
    CREATE TYPE "public"."plant_role_type" AS ENUM (
        'Cash Crop',
        'Cover Crop',
        'Companion Plant',
        'Overstory',
        'Understory'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."plant_role_type" OWNER TO "postgres";


DO $$ BEGIN
    CREATE TYPE "public"."rpc_recipe_result_row" AS (
        "recipe_id" "uuid",
        "pile_id" "uuid",
        "user_id" "uuid",
        "measurement_unit" "text",
        "recipe_notes" "text",
        "target_cn_ratio" numeric,
        "created_at" timestamp with time zone,
        "updated_at" timestamp with time zone,
        "ingredient_id" "uuid",
        "ing_material_name" "text",
        "ing_material_category" "public"."pile_material_category",
        "ing_amount" numeric,
        "ing_created_at" timestamp with time zone,
        "ing_updated_at" timestamp with time zone
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."rpc_recipe_result_row" OWNER TO "postgres";


DO $$ BEGIN
    CREATE TYPE "public"."user_role_type" AS ENUM (
        'user',
        'consultant',
        'admin'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "public"."user_role_type" OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."plantings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "garden_bed_id" "uuid",
    "crop_name" "text" NOT NULL,
    "variety" "text",
    "source" "text",
    "date_planted" timestamp with time zone NOT NULL,
    "quantity" numeric,
    "quantity_unit" "text",
    "expected_harvest_date" timestamp with time zone,
    "actual_harvest_date" timestamp with time zone,
    "status" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "plant_set_id" "uuid",
    "notes_sfw" "text",
    "fungi_bacteria_ratio" numeric,
    "successional_stage" "text",
    "plant_species" "text",
    "qualifier_tags" "text"[],
    "container_length" numeric,
    "container_width" numeric,
    "container_height" numeric,
    "container_dimension_units" "text",
    "plant_height" numeric,
    "plant_width" numeric,
    "plant_length" numeric,
    "plant_dimension_units" "text",
    "plant_width_is_drip_line" boolean DEFAULT false,
    "plant_role" "public"."plant_role_type",
    "plant_species_id" "uuid",
    "facility_id" "uuid"
);


ALTER TABLE "public"."plantings" OWNER TO "postgres";


COMMENT ON TABLE "public"."plantings" IS 'Stores details of specific crops/items planted within a garden_bed.';



COMMENT ON COLUMN "public"."plantings"."id" IS 'Primary key for the planting (UUID, auto-generated).';



COMMENT ON COLUMN "public"."plantings"."user_id" IS 'Foreign key to users.id, identifying the owner of the planting record itself.';



COMMENT ON COLUMN "public"."plantings"."garden_bed_id" IS 'Foreign key to garden_beds.id, linking planting to a specific garden bed. Deletes cascade.';



COMMENT ON COLUMN "public"."plantings"."crop_name" IS 'Name of the crop planted (e.g., "Tomato", "Carrot"). Cannot be null.';



COMMENT ON COLUMN "public"."plantings"."variety" IS 'Specific variety of the crop (e.g., "San Marzano", "Nantes").';



COMMENT ON COLUMN "public"."plantings"."source" IS 'Source of the seeds or plants (e.g., "Johnny''s Seeds", "Local Nursery", "Saved Seed").';



COMMENT ON COLUMN "public"."plantings"."date_planted" IS 'Date the item was planted (YYYY-MM-DD). Cannot be null.';



COMMENT ON COLUMN "public"."plantings"."quantity" IS 'Number or amount planted.';



COMMENT ON COLUMN "public"."plantings"."quantity_unit" IS 'Unit for the quantity (e.g., "plants", "seeds", "row feet").';



COMMENT ON COLUMN "public"."plantings"."expected_harvest_date" IS 'Anticipated date for harvest.';



COMMENT ON COLUMN "public"."plantings"."actual_harvest_date" IS 'Actual date the item was harvested.';



COMMENT ON COLUMN "public"."plantings"."status" IS 'Current status of the planting (e.g., "Planned", "Seeded", "Growing", "Harvested", "Failed").';



COMMENT ON COLUMN "public"."plantings"."notes" IS 'General notes for the planting, including SFW observations.';



COMMENT ON COLUMN "public"."plantings"."created_at" IS 'Timestamp of when the planting record was created.';



COMMENT ON COLUMN "public"."plantings"."updated_at" IS 'Timestamp of when the planting record was last updated.';



COMMENT ON COLUMN "public"."plantings"."successional_stage" IS 'Ecological successional stage of the plant (e.g., Pioneer, Climax).';



COMMENT ON COLUMN "public"."plantings"."plant_species" IS 'Species name of the plant (e.g., Tomato, Zea mays).';



COMMENT ON COLUMN "public"."plantings"."qualifier_tags" IS 'Array of tags describing the plant''s roles or characteristics (e.g., Cash Crop, Shade Tolerant).';



COMMENT ON COLUMN "public"."plantings"."container_length" IS 'Length of the plant''s container, if applicable.';



COMMENT ON COLUMN "public"."plantings"."container_width" IS 'Width of the plant''s container, if applicable.';



COMMENT ON COLUMN "public"."plantings"."container_height" IS 'Height/depth of the plant''s container, if applicable.';



COMMENT ON COLUMN "public"."plantings"."container_dimension_units" IS 'Units for container dimensions (e.g., inches, cm, gallons).';



COMMENT ON COLUMN "public"."plantings"."plant_height" IS 'Current height of the plant.';



COMMENT ON COLUMN "public"."plantings"."plant_width" IS 'Current width of the plant (e.g., canopy spread).';



COMMENT ON COLUMN "public"."plantings"."plant_length" IS 'Current length of the plant (e.g. for trunk diameter or non-symmetrical canopy).';



COMMENT ON COLUMN "public"."plantings"."plant_dimension_units" IS 'Units for plant dimensions (e.g., inches, cm).';



COMMENT ON COLUMN "public"."plantings"."plant_width_is_drip_line" IS 'True if plant_width measurement refers to the drip line.';



COMMENT ON COLUMN "public"."plantings"."plant_role" IS 'The ecological or agricultural role of the plant (e.g., Cash Crop, Cover Crop). This text column might be intended to align with an ENUM type defined elsewhere or allow flexible text input.';



COMMENT ON COLUMN "public"."plantings"."facility_id" IS 'Denormalized facility_id, populated by trigger, for easier querying of plantings by facility.';



CREATE OR REPLACE FUNCTION "public"."create_plantings_batch_with_set"("p_plant_set_id" "uuid", "p_plantings_data" "jsonb") RETURNS SETOF "public"."plantings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_garden_bed_id UUID; -- To store the bed_id from the plant_set
    v_facility_id UUID;   -- To store the facility_id from the garden_bed
    planting_item JSONB;
    new_planting_id UUID;
    created_planting_ids UUID[] := ARRAY[]::UUID[];
BEGIN
    -- Step 1: Get user_id and bed_id from the parent plant_set
    SELECT ps.user_id, ps.bed_id
    INTO v_user_id, v_garden_bed_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent plant_set with ID % not found.', p_plant_set_id;
    END IF;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    IF v_garden_bed_id IS NULL THEN
        RAISE EXCEPTION 'Bed ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    -- Step 2: Get facility_id from the garden_bed linked to the plant_set
    SELECT gb.facility_id
    INTO v_facility_id
    FROM public.garden_beds gb
    WHERE gb.id = v_garden_bed_id;
    -- v_facility_id will be NULL if garden_beds.facility_id is NULL for that bed.

    -- Step 3: Iterate over each planting definition in the JSONB array
    FOR planting_item IN SELECT * FROM jsonb_array_elements(p_plantings_data)
    LOOP
        INSERT INTO public.plantings (
            user_id,
            plant_set_id,
            plant_species_id, -- From JSON item, cast to UUID
            crop_name,        -- From JSON item
            date_planted,     -- From JSON item, cast to timestamptz
            status,           -- From JSON item (maps from initial_status)
            notes,            -- From JSON item
            plant_role,       -- From JSON item, cast to plant_role_type
            source,           -- From JSON item
            garden_bed_id,    -- This is the plant_sets.bed_id
            facility_id       -- This is the garden_beds.facility_id
        )
        VALUES (
            v_user_id,
            p_plant_set_id,
            (planting_item ->> 'plant_species_id')::uuid,
            planting_item ->> 'crop_name',
            (planting_item ->> 'date_planted')::timestamp with time zone,
            planting_item ->> 'initial_status',
            planting_item ->> 'notes',
            (planting_item ->> 'plant_role')::public.plant_role_type, -- Cast to the verified enum type
            planting_item ->> 'source',
            v_garden_bed_id,  -- Use the bed_id from the plant_set for plantings.garden_bed_id
            v_facility_id
        )
        RETURNING id INTO new_planting_id;
        created_planting_ids := array_append(created_planting_ids, new_planting_id);
    END LOOP;

    -- Step 4: Return all newly created planting records
    RETURN QUERY SELECT * FROM public.plantings WHERE id = ANY(created_planting_ids);

EXCEPTION
    WHEN OTHERS THEN
        RAISE INFO 'Error in create_plantings_batch_with_set: %', SQLERRM;
        RAISE INFO 'Problematic JSON item might be: %', planting_item;
        RAISE;
END;
$$;


ALTER FUNCTION "public"."create_plantings_batch_with_set"("p_plant_set_id" "uuid", "p_plantings_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_single_planting_with_set_logic"("p_plant_set_id" "uuid", "p_plant_species_id" "uuid", "p_crop_name" "text", "p_date_planted" timestamp with time zone, "p_initial_status" "text", "p_notes" "text", "p_plant_role" "text", "p_source" "text") RETURNS SETOF "public"."plantings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID;
    v_garden_bed_id UUID; -- To store the bed_id from the plant_set
    v_facility_id UUID;   -- To store the facility_id from the garden_bed
    new_planting_id UUID;
BEGIN
    -- Step 1: Get user_id and bed_id from the parent plant_set
    SELECT ps.user_id, ps.bed_id 
    INTO v_user_id, v_garden_bed_id
    FROM public.plant_sets ps
    WHERE ps.id = p_plant_set_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent plant_set with ID % not found.', p_plant_set_id;
    END IF;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'User ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    IF v_garden_bed_id IS NULL THEN
        -- This check is important given plant_sets.bed_id is NOT NULL.
        -- However, if it somehow became NULL, this would catch it.
        RAISE EXCEPTION 'Bed ID is NULL on parent plant_set %.', p_plant_set_id;
    END IF;

    -- Step 2: Get facility_id from the garden_bed linked to the plant_set
    -- garden_beds.facility_id is NULLABLE
    SELECT gb.facility_id
    INTO v_facility_id
    FROM public.garden_beds gb
    WHERE gb.id = v_garden_bed_id;

    -- No "NOT FOUND" check for garden_bed, as FK from plant_sets to garden_beds (via bed_id) should ensure it exists.
    -- If garden_bed was deleted, FK would prevent it or cascade. v_facility_id will be NULL if garden_beds.facility_id is NULL.

    -- Step 3: Insert the new planting record
    INSERT INTO public.plantings (
        user_id,
        plant_set_id,
        plant_species_id,
        crop_name,
        date_planted,
        status,            -- Maps from p_initial_status
        notes,
        plant_role,        -- Cast p_plant_role to the enum type
        source,
        garden_bed_id,     -- This is the plant_sets.bed_id
        facility_id        -- This is the garden_beds.facility_id
    )
    VALUES (
        v_user_id,
        p_plant_set_id,
        p_plant_species_id,
        p_crop_name,
        p_date_planted,
        p_initial_status,
        p_notes,
        p_plant_role::public.plant_role_type, -- Cast to the verified enum type
        p_source,
        v_garden_bed_id,   -- Use the bed_id from the plant_set for plantings.garden_bed_id
        v_facility_id
    )
    RETURNING id INTO new_planting_id;

    -- Step 4: Return the newly created planting record
    RETURN QUERY SELECT * FROM public.plantings WHERE id = new_planting_id;

EXCEPTION
    WHEN OTHERS THEN
        RAISE INFO 'Error in create_single_planting_with_set_logic: %', SQLERRM;
        RAISE;
END;
$$;


ALTER FUNCTION "public"."create_single_planting_with_set_logic"("p_plant_set_id" "uuid", "p_plant_species_id" "uuid", "p_crop_name" "text", "p_date_planted" timestamp with time zone, "p_initial_status" "text", "p_notes" "text", "p_plant_role" "text", "p_source" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Insert a new row into public.profiles
  -- Use NEW.id to get the id of the newly inserted user from auth.users
  INSERT INTO public.profiles (id, plan_id) -- Specify columns
  VALUES (
    NEW.id,
    'free' -- Set a default plan_id, adjust 'free' if needed
  );
  RETURN NEW; -- Return the newly inserted row from auth.users (required for trigger function)
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."handle_new_user"() IS 'Creates a corresponding profile row in public.profiles when a new user is added to auth.users.';



CREATE OR REPLACE FUNCTION "public"."handle_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_xylo_reports_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_xylo_reports_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real DEFAULT NULL::real, "p_turn_date" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS "json"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    pile_record RECORD;
    new_turn_record RECORD;
    updated_pile_fields JSON;
    increment_thermophilic_count BOOLEAN := FALSE;
    -- Use provided date or default to NOW()
    current_turn_timestamp TIMESTAMPTZ := COALESCE(p_turn_date, NOW());
BEGIN
    -- 1. Fetch the pile record (include buildout_timestamp)
    SELECT * INTO pile_record
    FROM public.piles
    WHERE id = target_pile_id;

    -- Check if pile exists
    IF pile_record IS NULL THEN
        RAISE EXCEPTION 'Pile not found: %', target_pile_id;
    END IF;

    -- Check ownership
    IF pile_record.user_id <> turner_user_id THEN
        RAISE EXCEPTION 'User does not own pile: User %, Pile %', turner_user_id, target_pile_id;
    END IF;

    -- Check if the pile is in a valid stage for turning
    IF pile_record.current_stage NOT IN ('Active', 'Thermophilic', 'Mesophilic') THEN
        RAISE EXCEPTION 'Invalid pile stage for turning: Pile % is in stage ''%''', target_pile_id, pile_record.current_stage;
    END IF;

    -- *** NEW VALIDATION ***
    -- Check if buildout has been logged
    IF pile_record.buildout_timestamp IS NULL THEN
        RAISE EXCEPTION 'Pile buildout must be logged before logging turns.';
    END IF;

    -- Check if turn date is before buildout date
    IF current_turn_timestamp < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;
    -- *** END NEW VALIDATION ***

    -- 2. Insert the new turn record using the determined timestamp
    INSERT INTO public.pile_turns (pile_id, turn_timestamp, temperature_at_turn, stage_at_turn)
    VALUES (target_pile_id, current_turn_timestamp, temperature_reading, pile_record.current_stage)
    RETURNING * INTO new_turn_record;

    -- 3. Update the corresponding pile record
    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    UPDATE public.piles
    SET
        last_turn_timestamp = current_turn_timestamp, -- Use the determined timestamp
        thermophilic_turn_count = CASE
                                      WHEN increment_thermophilic_count THEN COALESCE(thermophilic_turn_count, 0) + 1
                                      ELSE thermophilic_turn_count
                                  END
    WHERE id = target_pile_id
    RETURNING json_build_object(
        'id', id,
        'last_turn_timestamp', last_turn_timestamp,
        'thermophilic_turn_count', thermophilic_turn_count
    ) INTO updated_pile_fields;

    -- 4. Return the result
    RETURN json_build_object(
        'new_turn', row_to_json(new_turn_record),
        'updated_pile_fields', updated_pile_fields
    );

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile: %', SQLERRM;
        RAISE; -- Re-raise the current exception
END;
$$;


ALTER FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS "json"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    pile_record RECORD;
    new_turn_record RECORD;
    updated_pile_fields JSON;
    increment_thermophilic_count BOOLEAN := FALSE;
    current_turn_timestamp TIMESTAMPTZ := COALESCE(p_turn_date, NOW());
    
    -- Variables for pile_turn_number calculation
    v_max_turn_number INT;
    v_next_turn_number INT;
BEGIN
    -- 1. Fetch the pile record
    SELECT * INTO pile_record
    FROM public.piles
    WHERE id = target_pile_id;

    -- Check if pile exists
    IF pile_record IS NULL THEN
        RAISE EXCEPTION 'Pile not found: %', target_pile_id;
    END IF;

    -- Check ownership
    IF pile_record.user_id <> turner_user_id THEN
        RAISE EXCEPTION 'User does not own pile: User %, Pile %', turner_user_id, target_pile_id;
    END IF;

    -- Check if the pile is in a valid stage for turning
    IF pile_record.current_stage NOT IN ('Active', 'Thermophilic', 'Mesophilic') THEN
        RAISE EXCEPTION 'Invalid pile stage for turning: Pile % is in stage ''%''', target_pile_id, pile_record.current_stage;
    END IF;

    -- Check if buildout has been logged
    IF pile_record.buildout_timestamp IS NULL THEN
        RAISE EXCEPTION 'Pile buildout must be logged before logging turns.';
    END IF;

    -- Check if turn date is before buildout date
    IF current_turn_timestamp < pile_record.buildout_timestamp THEN
        RAISE EXCEPTION 'Turn date cannot be before the pile buildout date.';
    END IF;

    -- Calculate the next pile_turn_number
    SELECT MAX(pt.pile_turn_number)
    INTO v_max_turn_number
    FROM public.pile_turns pt
    WHERE pt.pile_id = target_pile_id;

    IF v_max_turn_number IS NULL THEN
        v_next_turn_number := 1;
    ELSE
        v_next_turn_number := v_max_turn_number + 1;
    END IF;

    -- 2. Insert the new turn record
    INSERT INTO public.pile_turns (
        pile_id,
        user_id, -- Added user_id to pile_turns insert for completeness, assuming it exists and is desired.
        turn_timestamp,
        temperature_at_turn,
        stage_at_turn,
        pile_turn_number -- Ensure this column exists in your pile_turns table
    )
    VALUES (
        target_pile_id,
        turner_user_id, -- Storing who logged the turn
        current_turn_timestamp,
        temperature_reading,
        pile_record.current_stage,
        v_next_turn_number
    )
    RETURNING * INTO new_turn_record;

    -- 3. Update the corresponding pile record
    IF pile_record.current_stage = 'Thermophilic' THEN
        increment_thermophilic_count := TRUE;
    END IF;

    UPDATE public.piles
    SET
        last_turn_timestamp = current_turn_timestamp,
        thermophilic_turn_count = CASE
                                      WHEN increment_thermophilic_count THEN COALESCE(thermophilic_turn_count, 0) + 1
                                      ELSE thermophilic_turn_count
                                  END
    WHERE id = target_pile_id
    RETURNING json_build_object(
        'id', id,
        'last_turn_timestamp', last_turn_timestamp,
        'thermophilic_turn_count', thermophilic_turn_count
    ) INTO updated_pile_fields;

    -- 4. Return the result
    RETURN json_build_object(
        'new_turn', row_to_json(new_turn_record),
        'updated_pile_fields', updated_pile_fields
    );

EXCEPTION
    WHEN OTHERS THEN
        -- It's good practice to log the specific error if possible,
        -- but RAISE NOTICE is a simple way to get info to server logs.
        RAISE NOTICE 'Error in log_pile_turn_and_update_pile (target_pile_id: %, turner_user_id: %): %',
            target_pile_id, turner_user_id, SQLERRM;
        RAISE; -- Re-raise the current exception to ensure the transaction rolls back
END;
$$;


ALTER FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone) IS 'Logs a pile turn, calculates the sequential pile_turn_number for that pile, updates pile statistics, and returns the new turn and updated pile fields. Parameters: target_pile_id, turner_user_id, temperature_reading, p_turn_date (optional, defaults to NOW()).';



CREATE TABLE IF NOT EXISTS "public"."temperature_readings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "date" "date",
    "created_at" timestamp with time zone DEFAULT ("now"() AT TIME ZONE 'utc'::"text"),
    "temperature_1" numeric,
    "temperature_2" numeric,
    "temperature_3" numeric,
    "notes" "text",
    "pile_id" "uuid" NOT NULL,
    "temperature_avg" numeric,
    "user_id" "uuid" NOT NULL,
    "unit" character varying(10)
);


ALTER TABLE "public"."temperature_readings" OWNER TO "postgres";


COMMENT ON TABLE "public"."temperature_readings" IS 'compost pile temperature readings';



COMMENT ON COLUMN "public"."temperature_readings"."unit" IS 'Unit of temperature measurement (e.g., C, F). To be populated by the application or user.';



CREATE OR REPLACE FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") RETURNS "public"."temperature_readings"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_pile_stage pile_stage; -- Use the actual enum type if it exists
    v_avg_temp NUMERIC;
    v_created_reading temperature_readings%ROWTYPE;
BEGIN
    -- 1. Verify ownership and get current stage
    SELECT current_stage INTO v_pile_stage
    FROM piles
    WHERE id = p_pile_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pile not found or user does not own pile (pile_id: %, user_id: %)', p_pile_id, p_user_id;
    END IF;

    -- 2. Calculate average temperature
    v_avg_temp := (p_temp1 + p_temp2 + p_temp3) / 3.0;

    -- 3. Insert the temperature reading
    INSERT INTO temperature_readings (pile_id, user_id, temperature_1, temperature_2, temperature_3, temperature_avg, date, notes)
    VALUES (p_pile_id, p_user_id, p_temp1, p_temp2, p_temp3, v_avg_temp, p_date, p_notes)
    RETURNING * INTO v_created_reading; -- Capture the inserted row

    -- 4. Check condition and potentially update pile stage
    IF v_pile_stage = 'Active' AND v_avg_temp > 131 THEN
        UPDATE piles
        SET current_stage = 'Thermophilic'
        WHERE id = p_pile_id;
    END IF;

    -- 5. Return the newly created temperature reading record
    RETURN v_created_reading;

EXCEPTION
    WHEN others THEN
        -- Log the error maybe?
        RAISE WARNING 'Error in log_temperature_reading_and_update_stage: %', SQLERRM;
        -- Re-raise the exception to ensure transaction rollback and error propagation
        RAISE;
END;
$$;


ALTER FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_date" "text", "p_unit" "text", "p_temp1" numeric DEFAULT NULL::numeric, "p_temp2" numeric DEFAULT NULL::numeric, "p_temp3" numeric DEFAULT NULL::numeric, "p_notes" "text" DEFAULT NULL::"text") RETURNS TABLE("reading_id" "uuid", "stage_updated" boolean, "message" "text", "success" boolean)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Entire original function body commented out for debugging

    -- Minimal logic to satisfy RETURNS TABLE:
    reading_id := gen_random_uuid(); -- Assign a dummy UUID
    stage_updated := FALSE;
    message := 'Function skeleton executed - for testing purposes.';
    success := TRUE;
    RETURN NEXT; 
    -- RETURN; -- Not strictly necessary if only one row is returned by RETURN NEXT

END;
$$;


ALTER FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_date" "text", "p_unit" "text", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid" DEFAULT NULL::"uuid", "filter" "jsonb" DEFAULT '{}'::"jsonb") RETURNS TABLE("id" bigint, "content" "text", "metadata" "jsonb", "similarity" double precision)
    LANGUAGE "plpgsql"
    AS $$
begin
  return query
  select
    documents.id,
    documents.content,
    documents.metadata,
    1 - (documents.embedding <=> query_embedding) as similarity
  from documents
  where
    -- Match the user_id if provided, or search global documents (where user_id is null)
    (documents.user_id = p_user_id or documents.user_id is null)
    -- Also match any additional metadata filters
    and documents.metadata @> filter
  order by documents.embedding <=> query_embedding
  limit match_count;
end;
$$;


ALTER FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid", "filter" "jsonb") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid", "filter" "jsonb") IS 'Performs a semantic search on the documents table to find the most similar document chunks based on a query embedding.';



CREATE OR REPLACE FUNCTION "public"."populate_planting_hierarchy_fks"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_bed_id UUID;
    v_facility_id UUID;
BEGIN
    -- Step A: Determine and populate garden_bed_id if not directly provided but plant_set_id is.
    IF NEW.garden_bed_id IS NULL AND NEW.plant_set_id IS NOT NULL THEN
        SELECT ps.bed_id
        INTO v_bed_id
        FROM public.plant_sets ps
        WHERE ps.id = NEW.plant_set_id;
        NEW.garden_bed_id := v_bed_id;
    END IF;

    -- Step B: Populate facility_id based on the (potentially newly populated) garden_bed_id.
    IF NEW.garden_bed_id IS NOT NULL THEN
        SELECT gb.facility_id
        INTO v_facility_id
        FROM public.garden_beds gb
        WHERE gb.id = NEW.garden_bed_id;
        NEW.facility_id := v_facility_id;
    ELSE
        -- If garden_bed_id is still NULL (e.g., neither garden_bed_id nor plant_set_id was provided, or plant_set had no bed_id)
        -- then facility_id should also be NULL.
        NEW.facility_id := NULL;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."populate_planting_hierarchy_fks"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."populate_planting_hierarchy_fks"() IS 'Automatically populates garden_bed_id (if derived from plant_set_id) and facility_id on the plantings table based on its relationships.';



CREATE OR REPLACE FUNCTION "public"."populate_soil_compaction_parent_fks"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."populate_soil_compaction_parent_fks"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."populate_soil_compaction_parent_fks"() IS 'Automatically populates parent foreign keys (facility_id, bed_id, plant_set_id) on soil_compaction_readings based on the most specific link provided (planting_id, plant_set_id, or bed_id).';



CREATE OR REPLACE FUNCTION "public"."test_simple_function"() RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RAISE NOTICE 'Test simple function executed.';
    RETURN 'Test successful';
END;
$$;


ALTER FUNCTION "public"."test_simple_function"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trigger_set_timestamp"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trigger_set_timestamp"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_garden_bed_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_garden_bed_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_planting_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_planting_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") RETURNS TABLE("id" "uuid", "pile_id" "uuid", "recipe_notes" "text", "measurement_unit" "text", "created_at" timestamp with time zone, "updated_at" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    v_user_id UUID := p_user_id;
    v_recipe_id UUID;
    ingredient_row RECORD;
BEGIN
    -- 1. Verify user owns the pile.
    IF NOT EXISTS (SELECT 1 FROM public.piles WHERE public.piles.id = p_pile_id AND public.piles.user_id = v_user_id) THEN
        RAISE EXCEPTION 'Pile not found (ID: %) or access denied for user ID: %', p_pile_id, v_user_id;
    END IF;

    -- 2. Upsert into pile_recipes table.
    INSERT INTO public.pile_recipes (pile_id, recipe_notes, measurement_unit, user_id)
    VALUES (p_pile_id, p_recipe_notes, p_measurement_unit, v_user_id)
    ON CONFLICT ON CONSTRAINT pile_recipes_pile_id_user_id_unique DO UPDATE SET
        recipe_notes = EXCLUDED.recipe_notes,
        measurement_unit = EXCLUDED.measurement_unit,
        updated_at = NOW()
    RETURNING public.pile_recipes.id INTO v_recipe_id;

    -- << NEW LOGIC >>
    -- 2b. Conditionally update the pile stage to 'Prep' if it was 'New'.
    -- Assumes the ENUM type is 'public.pile_stage'. Adjust cast if needed.
    UPDATE public.piles
    SET current_stage = 'Prep'::public.pile_stage
    WHERE public.piles.id = p_pile_id AND current_stage = 'New'::public.pile_stage; -- Qualified public.piles.id
    -- << END NEW LOGIC >>

    -- 3. If a recipe was successfully inserted or updated, proceed with ingredients.
    IF v_recipe_id IS NOT NULL THEN
        DELETE FROM public.pile_recipe_ingredients WHERE recipe_id = v_recipe_id;

        FOR ingredient_row IN SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
            material_name TEXT,
            material_category public.pile_material_category,
            amount NUMERIC
        )
        LOOP
            INSERT INTO public.pile_recipe_ingredients (
                recipe_id,
                user_id,
                material_name,
                material_category,
                amount
            )
            VALUES (
                v_recipe_id,
                v_user_id,
                ingredient_row.material_name,
                ingredient_row.material_category,
                ingredient_row.amount
            );
        END LOOP;
    ELSE
        RAISE EXCEPTION 'Failed to upsert recipe for pile ID: %', p_pile_id;
    END IF;

    -- 4. Return the upserted recipe details.
    RETURN QUERY
    SELECT pr.id, pr.pile_id, pr.recipe_notes, pr.measurement_unit, pr.created_at, pr.updated_at
    FROM public.pile_recipes pr
    WHERE pr.id = v_recipe_id AND pr.user_id = v_user_id;

END;
$$;


ALTER FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."calendar_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "title" "text" NOT NULL,
    "event_date" "date" NOT NULL,
    "description" "text",
    "source" "text" NOT NULL,
    "related_entity_id" "uuid",
    "event_type" "public"."calendar_event_type",
    "related_entity_type" "public"."calendar_event_entity_type",
    "metadata" "jsonb"
);


ALTER TABLE "public"."calendar_events" OWNER TO "postgres";


COMMENT ON COLUMN "public"."calendar_events"."source" IS 'Source of the event (e.g., manual, compost_turn_reminder)';



COMMENT ON COLUMN "public"."calendar_events"."related_entity_id" IS 'Optional link to another entity (e.g., a specific compost pile ID)';



COMMENT ON COLUMN "public"."calendar_events"."event_type" IS 'Structured type of the calendar event (e.g., PILE_TURNED, MOISTURE_READING_LOGGED).';



COMMENT ON COLUMN "public"."calendar_events"."related_entity_type" IS 'Specifies the type of entity that related_entity_id refers to (e.g., PILE, MOISTURE_READING).';



COMMENT ON COLUMN "public"."calendar_events"."metadata" IS 'JSONB field to store additional, event-specific details (e.g., old/new stage for stage changes, avg moisture for readings).';



CREATE TABLE IF NOT EXISTS "public"."compost_applications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "bed_id" "uuid",
    "plant_set_id" "uuid",
    "plant_id" "uuid",
    "target_type" "public"."compost_application_target_type" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "unit" "public"."measurement_unit" NOT NULL,
    "application_date" timestamp with time zone NOT NULL,
    "metadata" "jsonb",
    "source" "text",
    "type" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "positive_amount" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "valid_target_combination" CHECK (
CASE "target_type"
    WHEN 'bed'::"public"."compost_application_target_type" THEN (("bed_id" IS NOT NULL) AND ("plant_set_id" IS NULL) AND ("plant_id" IS NULL))
    WHEN 'plant_set'::"public"."compost_application_target_type" THEN (("bed_id" IS NULL) AND ("plant_set_id" IS NOT NULL) AND ("plant_id" IS NULL))
    WHEN 'plant'::"public"."compost_application_target_type" THEN (("bed_id" IS NULL) AND ("plant_set_id" IS NULL) AND ("plant_id" IS NOT NULL))
    ELSE NULL::boolean
END)
);


ALTER TABLE "public"."compost_applications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" bigint NOT NULL,
    "user_id" "uuid",
    "content" "text" NOT NULL,
    "metadata" "jsonb",
    "embedding" "public"."vector"(1536),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."documents" OWNER TO "postgres";


COMMENT ON TABLE "public"."documents" IS 'Stores document chunks and their vector embeddings for the RAG system.';



COMMENT ON COLUMN "public"."documents"."user_id" IS 'Foreign key to the user who owns this document. Null if it is a global document available to all users.';



COMMENT ON COLUMN "public"."documents"."content" IS 'The raw text content of the document chunk that is used for embedding.';



COMMENT ON COLUMN "public"."documents"."metadata" IS 'Structured metadata about the document, e.g., { "source": "filename.md", "chunk_number": 1 }.';



COMMENT ON COLUMN "public"."documents"."embedding" IS 'Vector embedding for the content, used for semantic similarity search. The dimension (1536) is dependent on the embedding model used.';



CREATE SEQUENCE IF NOT EXISTS "public"."documents_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE "public"."documents_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."documents_id_seq" OWNED BY "public"."documents"."id";



CREATE TABLE IF NOT EXISTS "public"."facilities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "type" "text",
    "location" "text",
    "management_practices" "text",
    "certifications" "text",
    "climate_zone" "text",
    "water_source" "text",
    "notes_sfw" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "successional_stage" "text",
    "fungi_bacteria_ratio" numeric,
    "description" "text",
    "length" numeric,
    "width" numeric,
    "depth" numeric,
    "dimension_units" "text",
    "garden_id" "uuid"
);


ALTER TABLE "public"."facilities" OWNER TO "postgres";


COMMENT ON COLUMN "public"."facilities"."garden_id" IS 'Foreign key referencing the high-level garden/site this facility belongs to. Nullable if a facility can exist independently.';



CREATE TABLE IF NOT EXISTS "public"."facility_govee_credentials" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "facility_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "api_key_encrypted" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."facility_govee_credentials" OWNER TO "postgres";


COMMENT ON TABLE "public"."facility_govee_credentials" IS '''Stores encrypted Govee API keys associated with a facility and user.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."id" IS '''Primary key for the Govee credential entry.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."facility_id" IS '''Foreign key referencing the facility this credential belongs to.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."user_id" IS '''Foreign key referencing the user who owns this credential and facility link.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."api_key_encrypted" IS '''The Govee API key, encrypted.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."created_at" IS '''Timestamp of when the credential entry was created.''';



COMMENT ON COLUMN "public"."facility_govee_credentials"."updated_at" IS '''Timestamp of when the credential entry was last updated.''';



CREATE TABLE IF NOT EXISTS "public"."facility_govee_devices" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "facility_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "govee_device_id" "text" NOT NULL,
    "govee_device_model" "text" NOT NULL,
    "name_in_app" "text",
    "is_hygrometer" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."facility_govee_devices" OWNER TO "postgres";


COMMENT ON TABLE "public"."facility_govee_devices" IS '''Maps Govee devices to a facility and user, storing their Govee IDs and models.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."id" IS '''Primary key for the Govee device mapping.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."facility_id" IS '''Foreign key referencing the facility this Govee device is associated with.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."user_id" IS '''Foreign key referencing the user who owns this device mapping.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."govee_device_id" IS '''The device ID as provided by the Govee API.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."govee_device_model" IS '''The device model as provided by the Govee API.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."name_in_app" IS '''A user-defined name for this Govee device within the DeepSoil application.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."is_hygrometer" IS '''Flag to identify if the device is primarily a temperature/humidity sensor.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."created_at" IS '''Timestamp of when the device mapping was created.''';



COMMENT ON COLUMN "public"."facility_govee_devices"."updated_at" IS '''Timestamp of when the device mapping was last updated.''';



CREATE TABLE IF NOT EXISTS "public"."garden_beds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "facility_id" "uuid",
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "length" numeric,
    "width" numeric,
    "depth" numeric,
    "unit" "text",
    "soil_type" "text",
    "notes" "text",
    "type" "text",
    "soil_organic_matter" numeric,
    "fungi_bacteria_ratio" numeric,
    "last_amendment_date" "date",
    "cover_crop_used" "text",
    "compost_applied" boolean,
    "mulch_type" "text",
    "biology_observations" "jsonb",
    "successional_stage" "text",
    "soil_ph" numeric,
    "sun_exposure" "text"
);


ALTER TABLE "public"."garden_beds" OWNER TO "postgres";


COMMENT ON TABLE "public"."garden_beds" IS 'Stores information about garden beds created by users.';



COMMENT ON COLUMN "public"."garden_beds"."id" IS 'Primary key for the garden bed (UUID, auto-generated).';



COMMENT ON COLUMN "public"."garden_beds"."user_id" IS 'Foreign key to users.id, identifying the owner of the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."facility_id" IS 'Optional link to a facility where the bed is located.';



COMMENT ON COLUMN "public"."garden_beds"."name" IS 'Name of the garden bed (e.g., "Front Yard Veggie Patch"). Cannot be null.';



COMMENT ON COLUMN "public"."garden_beds"."description" IS 'Optional description for the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."created_at" IS 'Timestamp of when the garden bed was created.';



COMMENT ON COLUMN "public"."garden_beds"."updated_at" IS 'Timestamp of when the garden bed was last updated.';



CREATE TABLE IF NOT EXISTS "public"."garden_journal_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "garden_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "entry_date" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "title" "text"
);


ALTER TABLE "public"."garden_journal_entries" OWNER TO "postgres";


COMMENT ON TABLE "public"."garden_journal_entries" IS 'Stores journal entries related to specific high-level gardens/sites.';



COMMENT ON COLUMN "public"."garden_journal_entries"."id" IS 'Unique identifier for the journal entry.';



COMMENT ON COLUMN "public"."garden_journal_entries"."garden_id" IS 'Foreign key referencing the garden/site this entry belongs to.';



COMMENT ON COLUMN "public"."garden_journal_entries"."user_id" IS 'Foreign key referencing the user who owns this journal entry (from auth.users).';



COMMENT ON COLUMN "public"."garden_journal_entries"."entry_date" IS 'The date and time the journal entry pertains to or was made.';



COMMENT ON COLUMN "public"."garden_journal_entries"."content" IS 'The main text content of the journal entry.';



COMMENT ON COLUMN "public"."garden_journal_entries"."created_at" IS 'Timestamp of when the journal entry was created.';



COMMENT ON COLUMN "public"."garden_journal_entries"."updated_at" IS 'Timestamp of when the journal entry was last updated.';



COMMENT ON COLUMN "public"."garden_journal_entries"."title" IS 'Optional title for the garden journal entry.';



CREATE TABLE IF NOT EXISTS "public"."gardens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "location" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE "public"."gardens" OWNER TO "postgres";


COMMENT ON TABLE "public"."gardens" IS 'Stores high-level garden/farm/client site information, owned by a user (e.g., a consultant).';



COMMENT ON COLUMN "public"."gardens"."id" IS 'Unique identifier for the garden/site.';



COMMENT ON COLUMN "public"."gardens"."user_id" IS 'Foreign key referencing the user who owns/manages this garden/site (from auth.users).';



COMMENT ON COLUMN "public"."gardens"."name" IS 'Name of the garden/site.';



COMMENT ON COLUMN "public"."gardens"."description" IS 'Optional description of the garden/site.';



COMMENT ON COLUMN "public"."gardens"."location" IS 'Optional location information for the garden/site.';



COMMENT ON COLUMN "public"."gardens"."created_at" IS 'Timestamp of when the garden/site record was created.';



COMMENT ON COLUMN "public"."gardens"."updated_at" IS 'Timestamp of when the garden/site record was last updated.';



CREATE TABLE IF NOT EXISTS "public"."moisture_readings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "reading_date" timestamp with time zone NOT NULL,
    "moisture_1" numeric(5,2),
    "moisture_2" numeric(5,2),
    "moisture_3" numeric(5,2),
    "moisture_avg" numeric(5,2),
    "notes" "text",
    "status" "public"."moisture_status",
    "value" "text",
    "method" "public"."moisture_reading_method_enum",
    "squeeze_test_drops" integer,
    "percentage_value" real,
    "observed_condition" "text"
);


ALTER TABLE "public"."moisture_readings" OWNER TO "postgres";


COMMENT ON COLUMN "public"."moisture_readings"."reading_date" IS 'Timestamp when the moisture reading was taken.';



COMMENT ON COLUMN "public"."moisture_readings"."notes" IS 'General notes about the moisture reading.';



COMMENT ON COLUMN "public"."moisture_readings"."value" IS 'The actual moisture reading value (can be numeric, a scale, or descriptive text). To be refined later into structured input.';



COMMENT ON COLUMN "public"."moisture_readings"."method" IS 'Method used for the moisture reading (e.g., hand_squeeze, probe).';



COMMENT ON COLUMN "public"."moisture_readings"."squeeze_test_drops" IS 'Number of water drops from a hand squeeze test. Relevant if method is ''hand_squeeze''.';



COMMENT ON COLUMN "public"."moisture_readings"."percentage_value" IS 'Numeric moisture percentage (e.g., from a probe). Relevant if method is ''probe'' or a direct numeric reading.';



COMMENT ON COLUMN "public"."moisture_readings"."observed_condition" IS 'Textual description of observed moisture conditions (e.g., ''crumbly'', ''muddy''). Relevant for ''visual_estimate'' or as additional context.';



CREATE TABLE IF NOT EXISTS "public"."ph_readings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "reading_date" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ph_value" numeric(4,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ph_readings" OWNER TO "postgres";


COMMENT ON TABLE "public"."ph_readings" IS 'Stores pH readings for compost piles.';



COMMENT ON COLUMN "public"."ph_readings"."pile_id" IS 'Foreign key to the compost pile this pH reading belongs to.';



COMMENT ON COLUMN "public"."ph_readings"."user_id" IS 'Foreign key to the user who owns this pH reading.';



COMMENT ON COLUMN "public"."ph_readings"."reading_date" IS 'Date and time when the pH reading was taken.';



COMMENT ON COLUMN "public"."ph_readings"."ph_value" IS 'The measured pH value.';



COMMENT ON COLUMN "public"."ph_readings"."notes" IS 'Optional notes about the pH reading.';



CREATE TABLE IF NOT EXISTS "public"."pile_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "note_date" timestamp with time zone DEFAULT "now"() NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."pile_notes" OWNER TO "postgres";


COMMENT ON TABLE "public"."pile_notes" IS 'Stores structured, dated notes specific to a compost pile, linked to a user.';



COMMENT ON COLUMN "public"."pile_notes"."note_date" IS 'The date/timestamp the user associates with the note content.';



CREATE TABLE IF NOT EXISTS "public"."pile_recipe_ingredients" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "recipe_id" "uuid" NOT NULL,
    "material_name" "text" NOT NULL,
    "material_category" "public"."pile_material_category" NOT NULL,
    "amount" numeric NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "unit" "text",
    "notes" "text"
);


ALTER TABLE "public"."pile_recipe_ingredients" OWNER TO "postgres";


COMMENT ON TABLE "public"."pile_recipe_ingredients" IS 'Compost Pile Recipe Ingredients';



COMMENT ON COLUMN "public"."pile_recipe_ingredients"."unit" IS 'Unit for the ingredient amount (e.g., kg, lbs, bags, buckets).';



COMMENT ON COLUMN "public"."pile_recipe_ingredients"."notes" IS 'Optional notes specific to this ingredient in this recipe (e.g., preparation, source).';



CREATE TABLE IF NOT EXISTS "public"."pile_recipes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "measurement_unit" "text" NOT NULL,
    "recipe_notes" "text",
    "target_cn_ratio" numeric,
    "recipe_name" "text"
);


ALTER TABLE "public"."pile_recipes" OWNER TO "postgres";


COMMENT ON TABLE "public"."pile_recipes" IS 'compost pile recipe''s';



COMMENT ON COLUMN "public"."pile_recipes"."recipe_name" IS 'The descriptive name for this compost pile recipe.';



CREATE TABLE IF NOT EXISTS "public"."pile_turns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "turn_timestamp" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "temperature_at_turn" real,
    "stage_at_turn" "public"."pile_stage",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "notes" "text",
    "temperature_unit" "text",
    "pile_turn_number" integer,
    CONSTRAINT "temperature_unit_check" CHECK (("temperature_unit" = ANY (ARRAY['C'::"text", 'F'::"text"])))
);


ALTER TABLE "public"."pile_turns" OWNER TO "postgres";


COMMENT ON COLUMN "public"."pile_turns"."notes" IS 'General notes specific to this compost pile turn.';



COMMENT ON COLUMN "public"."pile_turns"."temperature_unit" IS 'The unit of measurement for the temperature recorded at this turn (e.g., Celsius, Fahrenheit).';



COMMENT ON CONSTRAINT "temperature_unit_check" ON "public"."pile_turns" IS 'Ensures temperature_unit is either ''C'' for Celsius or ''F'' for Fahrenheit.';



CREATE TABLE IF NOT EXISTS "public"."piles" (
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text",
    "location" "text",
    "description" "text",
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "current_stage" "public"."pile_stage" DEFAULT 'New'::"public"."pile_stage" NOT NULL,
    "activation_timestamp" timestamp with time zone,
    "last_turn_timestamp" timestamp with time zone,
    "thermophilic_entry_timestamp" timestamp with time zone,
    "time_continuously_above_131_start_timestamp" timestamp with time zone,
    "thermophilic_turn_count" integer DEFAULT 0 NOT NULL,
    "maturation_entry_timestamp" timestamp with time zone,
    "ambient_temperature_threshold" real,
    "notes" "text",
    "buildout_timestamp" timestamp with time zone,
    "is_recipe_complete" boolean DEFAULT false NOT NULL,
    "recipe_completed_at" timestamp with time zone,
    "last_high_temp_at" timestamp with time zone,
    "last_turned_at" timestamp with time zone,
    "turn_count" integer DEFAULT 0 NOT NULL,
    "maturation_start_at" timestamp with time zone,
    "completed_at" timestamp with time zone,
    "current_stage_notes" "text",
    "image_url" "text"
);


ALTER TABLE "public"."piles" OWNER TO "postgres";


COMMENT ON TABLE "public"."piles" IS 'new user compost piles';



COMMENT ON COLUMN "public"."piles"."buildout_timestamp" IS 'Timestamp indicating when the pile construction/assembly was completed.';



CREATE TABLE IF NOT EXISTS "public"."plant_dimension_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "plant_id" "uuid",
    "log_date" timestamp with time zone DEFAULT "now"() NOT NULL,
    "plant_height" numeric,
    "plant_width" numeric,
    "plant_length" numeric,
    "dimension_units" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL
);


ALTER TABLE "public"."plant_dimension_logs" OWNER TO "postgres";


COMMENT ON TABLE "public"."plant_dimension_logs" IS 'Stores periodic measurements of plant dimensions (height, width, length) to track growth over time.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."id" IS 'Unique identifier for each dimension log entry.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."plant_id" IS 'Foreign key referencing the specific plant in the plantings table.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."log_date" IS 'Timestamp when the dimension measurement was taken.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."plant_height" IS 'Measured height of the plant at the time of logging.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."plant_width" IS 'Measured width of the plant (e.g., canopy spread) at the time of logging.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."plant_length" IS 'Measured length of the plant (e.g., trunk diameter or non-symmetrical canopy) at the time of logging.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."dimension_units" IS 'Units used for the plant dimensions (e.g., cm, inches).';



COMMENT ON COLUMN "public"."plant_dimension_logs"."notes" IS 'Any additional notes or observations related to the measurement.';



COMMENT ON COLUMN "public"."plant_dimension_logs"."created_at" IS 'Timestamp when the log entry was created in the database.';



CREATE TABLE IF NOT EXISTS "public"."plant_growth_photos" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "planting_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "photo_url" "text" NOT NULL,
    "thumbnail_url" "text",
    "caption" "text",
    "taken_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."plant_growth_photos" OWNER TO "postgres";


COMMENT ON COLUMN "public"."plant_growth_photos"."planting_id" IS 'Foreign key referencing the specific planting instance this photo belongs to.';



CREATE TABLE IF NOT EXISTS "public"."plant_sets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "bed_id" "uuid" NOT NULL,
    "name" "text",
    "crop" "text",
    "date_planted" "date",
    "cover_crop_interplanted" boolean,
    "companion_plants" "text",
    "compost_applied" boolean,
    "mulch_applied" boolean,
    "biology_observations" "jsonb",
    "notes_sfw" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "successional_stage" "text",
    "fungi_bacteria_ratio" numeric
);


ALTER TABLE "public"."plant_sets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plant_species" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "species_name" "text",
    "description" "text",
    "image_url" "text",
    "source_url" "text",
    "taxonomy" "jsonb",
    "varieties" "jsonb",
    "common_pests" "jsonb",
    "common_diseases" "jsonb",
    "regenerative_guidelines" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "cn_ratio_c" numeric,
    "cn_ratio_n" numeric,
    "carbon_content" numeric,
    "nitrogen_content" numeric,
    "water_content" numeric,
    "cellulose_content" numeric,
    "lignin_content" numeric,
    "additional_scraped_data" "jsonb",
    "common_names" "jsonb",
    "cultivation_details" "jsonb",
    "culinary_uses" "jsonb",
    "medicinal_properties" "jsonb",
    "ecological_role" "jsonb",
    "origin_and_distribution" "text",
    "propagation_methods" "jsonb",
    "warnings_or_toxicity" "text",
    "detailed_common_pests" "jsonb",
    "detailed_common_diseases" "jsonb",
    "suggested_companion_plants" "jsonb",
    "suggested_non_companion_plants" "jsonb",
    "main_image_id" "uuid",
    "image_gallery" "jsonb" DEFAULT '{}'::"jsonb"
);


ALTER TABLE "public"."plant_species" OWNER TO "postgres";


COMMENT ON COLUMN "public"."plant_species"."cn_ratio_c" IS 'Carbon part of the C:N ratio, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."cn_ratio_n" IS 'Nitrogen part of the C:N ratio, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."carbon_content" IS 'Carbon content percentage, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."nitrogen_content" IS 'Nitrogen content percentage, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."water_content" IS 'Water content percentage, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."cellulose_content" IS 'Cellulose content percentage, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."lignin_content" IS 'Lignin content percentage, if available from scraping.';



COMMENT ON COLUMN "public"."plant_species"."additional_scraped_data" IS 'Array of objects detailing each data source scraping attempt, including status, query used, and specific data or errors from that source.';



COMMENT ON COLUMN "public"."plant_species"."common_names" IS 'Array of common names for the plant species, including language. E.g., [{"name": "Tomato", "language": "eng"}]. Sourced from ITIS, GBIF, etc.';



COMMENT ON COLUMN "public"."plant_species"."cultivation_details" IS 'Structured cultivation information: { soil_type: string, sunlight_preference: string, water_needs: string, hardiness_zones: string }';



COMMENT ON COLUMN "public"."plant_species"."culinary_uses" IS 'Culinary uses of the plant, can be Markdown text or an array of strings.';



COMMENT ON COLUMN "public"."plant_species"."medicinal_properties" IS 'Medicinal properties and uses, can be Markdown text or an array of strings.';



COMMENT ON COLUMN "public"."plant_species"."ecological_role" IS 'Ecological role of the plant (e.g., "Attracts pollinators", "Nitrogen fixer"), can be Markdown text or an array of strings.';



COMMENT ON COLUMN "public"."plant_species"."origin_and_distribution" IS 'Text describing native range and where it''s commonly found (Markdown enabled).';



COMMENT ON COLUMN "public"."plant_species"."propagation_methods" IS 'Propagation methods (e.g., "Seed", "Cuttings"), can be Markdown text or an array of strings.';



COMMENT ON COLUMN "public"."plant_species"."warnings_or_toxicity" IS 'Important warnings or toxicity information (Markdown enabled).';



COMMENT ON COLUMN "public"."plant_species"."detailed_common_pests" IS 'Array of objects detailing common pests: { name: string; type: ''pest'' | ''disease''; description?: string; control_methods?: string; image_url?: string; }';



COMMENT ON COLUMN "public"."plant_species"."detailed_common_diseases" IS 'Array of objects detailing common diseases: { name: string; type: ''pest'' | ''disease''; description?: string; control_methods?: string; image_url?: string; }';



COMMENT ON COLUMN "public"."plant_species"."suggested_companion_plants" IS 'Array of objects for suggested companion plants: { species_id: string; name: string; benefits?: string; }';



COMMENT ON COLUMN "public"."plant_species"."suggested_non_companion_plants" IS 'Array of objects for plants to avoid planting with: { species_id: string; name: string; reasons?: string; }';



COMMENT ON COLUMN "public"."plant_species"."main_image_id" IS 'UUID of the main display image for the plant species, references an image in a storage bucket (e.g., plant_species_images).';



COMMENT ON COLUMN "public"."plant_species"."image_gallery" IS 'Stores an array of image metadata objects. Defaults to an empty array. Example: [{ "id": "uuid", "url": "...", "caption": "..." }]';



CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "plan_id" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "stripe_customer_id" "text",
    "stripe_subscription_id" "text",
    "ai_credits_monthly_allowance" integer DEFAULT 0,
    "ai_credits_remaining_monthly" integer DEFAULT 0,
    "ai_credits_banked" integer DEFAULT 0,
    "enable_ai_credit_auto_recharge" boolean DEFAULT false,
    "preferences" "jsonb",
    "user_role" "public"."user_role_type" DEFAULT 'user'::"public"."user_role_type" NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON TABLE "public"."profiles" IS 'Stores public profile information for users, linked to auth.users.';



COMMENT ON COLUMN "public"."profiles"."id" IS 'Links to the corresponding user in auth.users.';



COMMENT ON COLUMN "public"."profiles"."plan_id" IS 'Identifier for the user''s subscription plan (e.g., ''free'', ''basic'', ''pro'').';



COMMENT ON COLUMN "public"."profiles"."created_at" IS 'Timestamp of when the profile was created.';



COMMENT ON COLUMN "public"."profiles"."updated_at" IS 'Timestamp of when the profile was last updated.';



COMMENT ON COLUMN "public"."profiles"."ai_credits_monthly_allowance" IS 'Monthly allowance of AI credits based on the subscription plan.';



COMMENT ON COLUMN "public"."profiles"."ai_credits_remaining_monthly" IS 'Remaining AI credits from the current month''s allowance.';



COMMENT ON COLUMN "public"."profiles"."ai_credits_banked" IS 'Purchased, non-expiring AI credits.';



COMMENT ON COLUMN "public"."profiles"."enable_ai_credit_auto_recharge" IS 'User setting for enabling auto-recharge of AI credits.';



COMMENT ON COLUMN "public"."profiles"."preferences" IS 'Stores user-specific preferences, such as selected LLM provider, in a JSONB format.';



COMMENT ON COLUMN "public"."profiles"."user_role" IS 'Defines the role of the user in the system (user, consultant, admin)';



CREATE TABLE IF NOT EXISTS "public"."soil_compaction_readings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "reading_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "facility_id" "uuid",
    "bed_id" "uuid",
    "plant_set_id" "uuid",
    "planting_id" "uuid",
    "latitude" numeric(9,6),
    "longitude" numeric(9,6),
    "penetrometer_depth_inches" numeric(5,2) DEFAULT NULL::numeric,
    "pressure_psi" numeric(5,2),
    "soil_moisture" "text",
    "equipment_details" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "compaction_results" "jsonb",
    "reading_date" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "check_at_least_one_link" CHECK ((COALESCE("facility_id", "bed_id", "plant_set_id", "planting_id") IS NOT NULL)),
    CONSTRAINT "soil_compaction_readings_soil_moisture_check" CHECK (("soil_moisture" = ANY (ARRAY['dry'::"text", 'slightly_moist'::"text", 'moist'::"text", 'wet'::"text", 'saturated'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."soil_compaction_readings" OWNER TO "postgres";


COMMENT ON TABLE "public"."soil_compaction_readings" IS 'Stores soil compaction readings taken by users, linked to various garden structures.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."facility_id" IS 'Link to the facility if the reading is general for the facility.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."bed_id" IS 'Link to the garden bed if the reading is specific to a bed.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."plant_set_id" IS 'Link to the plant set if the reading is specific to a plant set.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."planting_id" IS 'Link to the specific planting instance for the most granular readings.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."penetrometer_depth_inches" IS 'Depth reading from the penetrometer in total inches.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."pressure_psi" IS 'Pressure reading (e.g., PSI) from the penetrometer, if available.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."soil_moisture" IS 'General assessment of soil moisture at the time of reading.';



COMMENT ON COLUMN "public"."soil_compaction_readings"."compaction_results" IS 'Stores an array of compaction measurement objects, e.g., [{depth: 10, pressure: 300}, {depth: 20, pressure: 450}]';



COMMENT ON COLUMN "public"."soil_compaction_readings"."reading_date" IS 'The date and time when the compaction reading was taken.';



CREATE TABLE IF NOT EXISTS "public"."soil_sample_analysis_frames" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "soil_sample_id" "uuid" NOT NULL,
    "frame_number" integer NOT NULL,
    "technician_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."soil_sample_analysis_frames" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."soil_sample_core_media" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "core_id" "uuid" NOT NULL,
    "media_url" "text" NOT NULL,
    "media_type" character varying(20) DEFAULT 'photo'::character varying NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."soil_sample_core_media" OWNER TO "postgres";


COMMENT ON TABLE "public"."soil_sample_core_media" IS 'Stores media files (e.g., photos) associated with a single soil sample core collection point.';



CREATE TABLE IF NOT EXISTS "public"."soil_sample_cores" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "soil_sample_id" "uuid" NOT NULL,
    "latitude" numeric(9,6) NOT NULL,
    "longitude" numeric(9,6) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."soil_sample_cores" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."soil_sample_frame_data" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "frame_id" "uuid" NOT NULL,
    "organism_type" "public"."organism_type" NOT NULL,
    "count" integer NOT NULL,
    "bacteria_dilution_factor" integer,
    "fungal_diameter_micrometers" numeric,
    "fungal_length_micrometers" numeric,
    "qualitative_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "soil_sample_frame_data_count_check" CHECK (("count" >= 0))
);


ALTER TABLE "public"."soil_sample_frame_data" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."soil_sample_frame_media" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "frame_id" "uuid" NOT NULL,
    "media_url" "text" NOT NULL,
    "media_type" character varying(20) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."soil_sample_frame_media" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."soil_samples" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" character varying(255) NOT NULL,
    "description" "text",
    "collection_date" timestamp with time zone NOT NULL,
    "status" "text" NOT NULL,
    "facility_id" "uuid",
    "bed_id" "uuid",
    "planting_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "for_user_id" "uuid",
    "assigned_consultant" "uuid",
    "analysis_report_id" "uuid"
);


ALTER TABLE "public"."soil_samples" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "stripe_subscription_id" "text" NOT NULL,
    "stripe_customer_id" "text" NOT NULL,
    "plan_id" "text" NOT NULL,
    "price_id" "text" NOT NULL,
    "status" "text" NOT NULL,
    "interval" "text" NOT NULL,
    "current_period_start" timestamp with time zone,
    "current_period_end" timestamp with time zone,
    "cancel_at_period_end" boolean DEFAULT false,
    "canceled_at" timestamp with time zone,
    "ended_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscriptions" OWNER TO "postgres";


COMMENT ON TABLE "public"."subscriptions" IS 'Stores detailed user subscription information from Stripe.';



COMMENT ON COLUMN "public"."subscriptions"."user_id" IS 'References the authenticated user.';



COMMENT ON COLUMN "public"."subscriptions"."stripe_subscription_id" IS 'Unique Stripe ID for the subscription.';



COMMENT ON COLUMN "public"."subscriptions"."stripe_customer_id" IS 'Stripe Customer ID.';



COMMENT ON COLUMN "public"."subscriptions"."plan_id" IS 'Internal plan identifier (e.g., free, base, pro, enterprise).';



COMMENT ON COLUMN "public"."subscriptions"."price_id" IS 'Specific Stripe Price ID for the subscribed plan and interval.';



COMMENT ON COLUMN "public"."subscriptions"."status" IS 'Current status of the subscription from Stripe (e.g., active, past_due, canceled).';



COMMENT ON COLUMN "public"."subscriptions"."interval" IS 'Billing interval (month or year).';



COMMENT ON COLUMN "public"."subscriptions"."current_period_start" IS 'Start of the current billing period.';



COMMENT ON COLUMN "public"."subscriptions"."current_period_end" IS 'End of the current billing period.';



COMMENT ON COLUMN "public"."subscriptions"."cancel_at_period_end" IS 'True if the subscription is set to cancel at the end of the current period.';



COMMENT ON COLUMN "public"."subscriptions"."canceled_at" IS 'Timestamp when the subscription was actually canceled.';



COMMENT ON COLUMN "public"."subscriptions"."ended_at" IS 'Timestamp when the subscription ended (if applicable).';



CREATE TABLE IF NOT EXISTS "public"."xylo_chat_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "session_id" "uuid" NOT NULL,
    "message_order" integer DEFAULT 0 NOT NULL,
    "user_message" "text",
    "xylo_response" "text",
    "model_name" "text",
    "rating" boolean,
    "is_deleted" boolean DEFAULT false NOT NULL,
    "duration_ms" integer,
    "token_count_prompt" integer,
    "token_count_response" integer,
    "cost" numeric,
    "is_favorited" boolean,
    "tags" "text",
    "updated_at" timestamp with time zone,
    "metadata" "json",
    "related_entity_id" "uuid",
    "related_entity_type" "text",
    "session_title" "text",
    "is_bookmarked" boolean DEFAULT false,
    "message_image_url" "text"
);


ALTER TABLE "public"."xylo_chat_history" OWNER TO "postgres";


COMMENT ON TABLE "public"."xylo_chat_history" IS 'User Xylo Chat History';



COMMENT ON COLUMN "public"."xylo_chat_history"."session_title" IS 'User-defined title for the chat session';



COMMENT ON COLUMN "public"."xylo_chat_history"."is_bookmarked" IS 'Indicates if the chat session is bookmarked by the user.';



COMMENT ON COLUMN "public"."xylo_chat_history"."message_image_url" IS 'Publicly accessible URL of an image associated with this specific user message, if any. Image is stored in Supabase Storage.';



CREATE TABLE IF NOT EXISTS "public"."xylo_reports" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "image_file_name" "text",
    "image_storage_path" "text",
    "title" "text",
    "xylo_analysis_text" "text",
    "subject_description" "text",
    "plant_species_guess" "text",
    "plant_age_estimate" "text",
    "disease_pest_observations" "text",
    "optimal_growing_conditions_summary" "text",
    "user_notes" "text",
    "related_entity_id" "uuid",
    "related_entity_type" "text"
);


ALTER TABLE "public"."xylo_reports" OWNER TO "postgres";


COMMENT ON TABLE "public"."xylo_reports" IS '''Stores reports generated by users interacting with Xylo, often including an image, Xylo''''''s analysis, and user notes about a plant or observation.''';



COMMENT ON COLUMN "public"."xylo_reports"."image_storage_path" IS '''Full path to the image in Supabase Storage, e.g., ''''''user_id/image_name.jpg''''''''';



COMMENT ON COLUMN "public"."xylo_reports"."title" IS '''A user-defined title for this Xylo report.''';



COMMENT ON COLUMN "public"."xylo_reports"."xylo_analysis_text" IS '''The textual analysis provided by Xylo regarding the image/subject.''';



COMMENT ON COLUMN "public"."xylo_reports"."subject_description" IS '''A general description of what is in the image or the subject of the report, can be user-entered or Xylo-derived.''';



COMMENT ON COLUMN "public"."xylo_reports"."plant_species_guess" IS '''Plant species identified or guessed, can be from Xylo or user input.''';



COMMENT ON COLUMN "public"."xylo_reports"."plant_age_estimate" IS '''Estimated age or developmental stage of the plant, if applicable.''';



COMMENT ON COLUMN "public"."xylo_reports"."disease_pest_observations" IS '''Notes on observed diseases, pests, or nutrient deficiencies.''';



COMMENT ON COLUMN "public"."xylo_reports"."optimal_growing_conditions_summary" IS '''Summary of optimal growing conditions for the plant, if provided by Xylo.''';



COMMENT ON COLUMN "public"."xylo_reports"."user_notes" IS '''Additional notes or observations added by the user.''';



COMMENT ON COLUMN "public"."xylo_reports"."related_entity_id" IS '''Optional foreign key to another entity in the system, like a compost pile or garden bed.''';



COMMENT ON COLUMN "public"."xylo_reports"."related_entity_type" IS '''Describes the type of the entity linked by related_entity_id.''';



ALTER TABLE ONLY "public"."documents" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."documents_id_seq"'::"regclass");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'calendar_events'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'calendar_events_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."calendar_events" DROP CONSTRAINT "calendar_events_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'compost_applications'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'compost_applications_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."compost_applications" DROP CONSTRAINT "compost_applications_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'documents'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'documents_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."documents" DROP CONSTRAINT "documents_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'facilities'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'facilities_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."facilities" DROP CONSTRAINT "facilities_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'facility_govee_credentials'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'facility_govee_credentials_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."facility_govee_credentials" DROP CONSTRAINT "facility_govee_credentials_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."facility_govee_credentials"
    ADD CONSTRAINT "facility_govee_credentials_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'facility_govee_devices'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'facility_govee_devices_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."facility_govee_devices" DROP CONSTRAINT "facility_govee_devices_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."facility_govee_devices"
    ADD CONSTRAINT "facility_govee_devices_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'garden_beds'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'garden_beds_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."garden_beds" DROP CONSTRAINT "garden_beds_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."garden_beds"
    ADD CONSTRAINT "garden_beds_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'garden_journal_entries'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'garden_journal_entries_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."garden_journal_entries" DROP CONSTRAINT "garden_journal_entries_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."garden_journal_entries"
    ADD CONSTRAINT "garden_journal_entries_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'gardens'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'gardens_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."gardens" DROP CONSTRAINT "gardens_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."gardens"
    ADD CONSTRAINT "gardens_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'moisture_readings'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'moisture_readings_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."moisture_readings" DROP CONSTRAINT "moisture_readings_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."moisture_readings"
    ADD CONSTRAINT "moisture_readings_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'ph_readings'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'ph_readings_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."ph_readings" DROP CONSTRAINT "ph_readings_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."ph_readings"
    ADD CONSTRAINT "ph_readings_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'pile_notes'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'pile_notes_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."pile_notes" DROP CONSTRAINT "pile_notes_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."pile_notes"
    ADD CONSTRAINT "pile_notes_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'pile_recipe_ingredients'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'pile_recipe_ingredients_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."pile_recipe_ingredients" DROP CONSTRAINT "pile_recipe_ingredients_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."pile_recipe_ingredients"
    ADD CONSTRAINT "pile_recipe_ingredients_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'pile_recipes'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'pile_recipes_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."pile_recipes" DROP CONSTRAINT "pile_recipes_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'pile_turns'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'pile_turns_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."pile_turns" DROP CONSTRAINT "pile_turns_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."pile_turns"
    ADD CONSTRAINT "pile_turns_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'piles'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'piles_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."piles" DROP CONSTRAINT "piles_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."piles"
    ADD CONSTRAINT "piles_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'plant_dimension_logs'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'plant_dimension_logs_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."plant_dimension_logs" DROP CONSTRAINT "plant_dimension_logs_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."plant_dimension_logs"
    ADD CONSTRAINT "plant_dimension_logs_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'plant_growth_photos'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'plant_growth_photos_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."plant_growth_photos" DROP CONSTRAINT "plant_growth_photos_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."plant_growth_photos"
    ADD CONSTRAINT "plant_growth_photos_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'plant_sets'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'plant_sets_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."plant_sets" DROP CONSTRAINT "plant_sets_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'plant_species'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'plant_species_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."plant_species" DROP CONSTRAINT "plant_species_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."plant_species"
    ADD CONSTRAINT "plant_species_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'plantings'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'plantings_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."plantings" DROP CONSTRAINT "plantings_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'profiles'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'profiles_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."profiles" DROP CONSTRAINT "profiles_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_compaction_readings'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_compaction_readings_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_compaction_readings" DROP CONSTRAINT "soil_compaction_readings_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_sample_analysis_frames'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_sample_analysis_frames_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_sample_analysis_frames" DROP CONSTRAINT "soil_sample_analysis_frames_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_sample_analysis_frames"
    ADD CONSTRAINT "soil_sample_analysis_frames_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_sample_core_media'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_sample_core_media_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_sample_core_media" DROP CONSTRAINT "soil_sample_core_media_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_sample_core_media"
    ADD CONSTRAINT "soil_sample_core_media_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_sample_cores'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_sample_cores_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_sample_cores" DROP CONSTRAINT "soil_sample_cores_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_sample_cores"
    ADD CONSTRAINT "soil_sample_cores_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_sample_frame_data'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_sample_frame_data_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_sample_frame_data" DROP CONSTRAINT "soil_sample_frame_data_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_sample_frame_data"
    ADD CONSTRAINT "soil_sample_frame_data_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_sample_frame_media'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_sample_frame_media_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_sample_frame_media" DROP CONSTRAINT "soil_sample_frame_media_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_sample_frame_media"
    ADD CONSTRAINT "soil_sample_frame_media_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'soil_samples'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'soil_samples_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."soil_samples" DROP CONSTRAINT "soil_samples_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'subscriptions'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'subscriptions_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."subscriptions" DROP CONSTRAINT "subscriptions_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'temperature_readings'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'temperature_readings_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."temperature_readings" DROP CONSTRAINT "temperature_readings_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'xylo_chat_history'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'xylo_chat_history_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."xylo_chat_history" DROP CONSTRAINT "xylo_chat_history_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."xylo_chat_history"
    ADD CONSTRAINT "xylo_chat_history_pkey" PRIMARY KEY ("id");



DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'xylo_reports'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'xylo_reports_pkey'
    ) THEN
        EXECUTE 'ALTER TABLE "public"."xylo_reports" DROP CONSTRAINT "xylo_reports_pkey"';
    END IF;
END $$;
ALTER TABLE ONLY "public"."xylo_reports"
    ADD CONSTRAINT "xylo_reports_pkey" PRIMARY KEY ("id");



CREATE INDEX "documents_embedding_hnsw_idx" ON "public"."documents" USING "hnsw" ("embedding" "public"."vector_cosine_ops");



CREATE INDEX "idx_compost_applications_bed_id" ON "public"."compost_applications" USING "btree" ("bed_id");



CREATE INDEX "idx_compost_applications_pile_id" ON "public"."compost_applications" USING "btree" ("pile_id");



CREATE INDEX "idx_compost_applications_plant_id" ON "public"."compost_applications" USING "btree" ("plant_id");



CREATE INDEX "idx_compost_applications_plant_set_id" ON "public"."compost_applications" USING "btree" ("plant_set_id");



CREATE INDEX "idx_compost_applications_user_id" ON "public"."compost_applications" USING "btree" ("user_id");



CREATE INDEX "idx_facilities_garden_id" ON "public"."facilities" USING "btree" ("garden_id");



CREATE INDEX "idx_facilities_user_id" ON "public"."facilities" USING "btree" ("user_id");



CREATE INDEX "idx_garden_beds_facility_id" ON "public"."garden_beds" USING "btree" ("facility_id");



COMMENT ON INDEX "public"."idx_garden_beds_facility_id" IS 'Index on the facility_id column of the garden_beds table to improve query performance for joins and lookups based on facility.';



CREATE INDEX "idx_garden_beds_user_id" ON "public"."garden_beds" USING "btree" ("user_id");



COMMENT ON INDEX "public"."idx_garden_beds_user_id" IS 'Index on the user_id column of the garden_beds table to improve query performance for joins and lookups based on user.';



CREATE INDEX "idx_garden_journal_entries_entry_date" ON "public"."garden_journal_entries" USING "btree" ("entry_date");



CREATE INDEX "idx_garden_journal_entries_garden_id" ON "public"."garden_journal_entries" USING "btree" ("garden_id");



CREATE INDEX "idx_garden_journal_entries_user_id" ON "public"."garden_journal_entries" USING "btree" ("user_id");



CREATE INDEX "idx_gardens_user_id" ON "public"."gardens" USING "btree" ("user_id");



CREATE INDEX "idx_moisture_readings_pile_id" ON "public"."moisture_readings" USING "btree" ("pile_id");



CREATE INDEX "idx_moisture_readings_reading_date" ON "public"."moisture_readings" USING "btree" ("reading_date");



CREATE INDEX "idx_moisture_readings_user_id" ON "public"."moisture_readings" USING "btree" ("user_id");



CREATE INDEX "idx_ph_readings_pile_id" ON "public"."ph_readings" USING "btree" ("pile_id");



CREATE INDEX "idx_ph_readings_user_id" ON "public"."ph_readings" USING "btree" ("user_id");



CREATE INDEX "idx_pile_turns_pile_id" ON "public"."pile_turns" USING "btree" ("pile_id");



CREATE INDEX "idx_pile_turns_user_id" ON "public"."pile_turns" USING "btree" ("user_id");



CREATE INDEX "idx_plant_growth_photos_planting_id" ON "public"."plant_growth_photos" USING "btree" ("planting_id");



CREATE INDEX "idx_plant_growth_photos_taken_at" ON "public"."plant_growth_photos" USING "btree" ("taken_at" DESC);



CREATE INDEX "idx_plant_growth_photos_user_id" ON "public"."plant_growth_photos" USING "btree" ("user_id");



CREATE INDEX "idx_plant_sets_space_id" ON "public"."plant_sets" USING "btree" ("bed_id");



CREATE INDEX "idx_plant_sets_user_id" ON "public"."plant_sets" USING "btree" ("user_id");



CREATE INDEX "idx_plant_species_name" ON "public"."plant_species" USING "btree" ("name");



CREATE INDEX "idx_plant_species_user_id" ON "public"."plant_species" USING "btree" ("user_id");



CREATE INDEX "idx_plantings_date_planted" ON "public"."plantings" USING "btree" ("date_planted");



CREATE INDEX "idx_plantings_facility_id" ON "public"."plantings" USING "btree" ("facility_id");



COMMENT ON INDEX "public"."idx_plantings_facility_id" IS 'Index on the denormalized facility_id column of the plantings table to improve query performance for lookups based on facility.';



CREATE INDEX "idx_plantings_garden_bed_id" ON "public"."plantings" USING "btree" ("garden_bed_id");



CREATE INDEX "idx_plantings_plant_species_id" ON "public"."plantings" USING "btree" ("plant_species_id");



CREATE INDEX "idx_plantings_user_id" ON "public"."plantings" USING "btree" ("user_id");



CREATE INDEX "idx_profiles_user_role" ON "public"."profiles" USING "btree" ("user_role");



CREATE INDEX "idx_soil_samples_assigned_consultant" ON "public"."soil_samples" USING "btree" ("assigned_consultant");



CREATE INDEX "idx_soil_samples_for_user_id" ON "public"."soil_samples" USING "btree" ("for_user_id");



CREATE INDEX "idx_subscriptions_plan_id" ON "public"."subscriptions" USING "btree" ("plan_id");



CREATE INDEX "idx_subscriptions_status" ON "public"."subscriptions" USING "btree" ("status");



CREATE INDEX "idx_subscriptions_stripe_customer_id" ON "public"."subscriptions" USING "btree" ("stripe_customer_id");



CREATE INDEX "idx_subscriptions_user_id" ON "public"."subscriptions" USING "btree" ("user_id");



CREATE INDEX "idx_xylo_reports_related_entity" ON "public"."xylo_reports" USING "btree" ("related_entity_id", "related_entity_type");



CREATE INDEX "idx_xylo_reports_user_id" ON "public"."xylo_reports" USING "btree" ("user_id");



CREATE UNIQUE INDEX "unique_compost_application_per_target_and_date" ON "public"."compost_applications" USING "btree" (COALESCE(("bed_id")::"text", ("plant_set_id")::"text", ("plant_id")::"text"), "pile_id", "application_date");



CREATE OR REPLACE TRIGGER "handle_updated_at_soil_compaction_readings" BEFORE UPDATE ON "public"."soil_compaction_readings" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "on_pile_turns_updated" BEFORE UPDATE ON "public"."pile_turns" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "on_xylo_reports_updated_at" BEFORE UPDATE ON "public"."xylo_reports" FOR EACH ROW EXECUTE FUNCTION "public"."handle_xylo_reports_updated_at"();



CREATE OR REPLACE TRIGGER "set_plant_growth_photos_updated_at" BEFORE UPDATE ON "public"."plant_growth_photos" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_plant_species_updated_at" BEFORE UPDATE ON "public"."plant_species" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_timestamp" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."trigger_set_timestamp"();



CREATE OR REPLACE TRIGGER "set_timestamp_facility_govee_credentials" BEFORE UPDATE ON "public"."facility_govee_credentials" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_timestamp_facility_govee_devices" BEFORE UPDATE ON "public"."facility_govee_devices" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "trigger_populate_planting_hierarchy" BEFORE INSERT OR UPDATE ON "public"."plantings" FOR EACH ROW EXECUTE FUNCTION "public"."populate_planting_hierarchy_fks"();



CREATE OR REPLACE TRIGGER "trigger_populate_soil_compaction_parents" BEFORE INSERT OR UPDATE ON "public"."soil_compaction_readings" FOR EACH ROW EXECUTE FUNCTION "public"."populate_soil_compaction_parent_fks"();



CREATE OR REPLACE TRIGGER "update_garden_beds_updated_at" BEFORE UPDATE ON "public"."garden_beds" FOR EACH ROW EXECUTE FUNCTION "public"."update_garden_bed_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_plantings_updated_at" BEFORE UPDATE ON "public"."plantings" FOR EACH ROW EXECUTE FUNCTION "public"."update_planting_updated_at_column"();



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "public"."plantings"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_plant_set_id_fkey" FOREIGN KEY ("plant_set_id") REFERENCES "public"."plant_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."compost_applications"
    ADD CONSTRAINT "compost_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_garden_id_fkey" FOREIGN KEY ("garden_id") REFERENCES "public"."gardens"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facility_govee_credentials"
    ADD CONSTRAINT "facility_govee_credentials_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facility_govee_credentials"
    ADD CONSTRAINT "facility_govee_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facility_govee_devices"
    ADD CONSTRAINT "facility_govee_devices_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facility_govee_devices"
    ADD CONSTRAINT "facility_govee_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ph_readings"
    ADD CONSTRAINT "fk_ph_readings_pile" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_growth_photos"
    ADD CONSTRAINT "fk_plant_growth_photos_planting_id" FOREIGN KEY ("planting_id") REFERENCES "public"."plantings"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."pile_recipe_ingredients"
    ADD CONSTRAINT "fk_pri_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "public"."pile_recipes"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."garden_beds"
    ADD CONSTRAINT "garden_beds_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."garden_beds"
    ADD CONSTRAINT "garden_beds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."garden_journal_entries"
    ADD CONSTRAINT "garden_journal_entries_garden_id_fkey" FOREIGN KEY ("garden_id") REFERENCES "public"."gardens"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."garden_journal_entries"
    ADD CONSTRAINT "garden_journal_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."gardens"
    ADD CONSTRAINT "gardens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."moisture_readings"
    ADD CONSTRAINT "moisture_readings_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."moisture_readings"
    ADD CONSTRAINT "moisture_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ph_readings"
    ADD CONSTRAINT "ph_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_notes"
    ADD CONSTRAINT "pile_notes_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_notes"
    ADD CONSTRAINT "pile_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_recipe_ingredients"
    ADD CONSTRAINT "pile_recipe_ingredients_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "public"."pile_recipes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_recipe_ingredients"
    ADD CONSTRAINT "pile_recipe_ingredients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_turns"
    ADD CONSTRAINT "pile_turns_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pile_turns"
    ADD CONSTRAINT "pile_turns_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."piles"
    ADD CONSTRAINT "piles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_dimension_logs"
    ADD CONSTRAINT "plant_dimension_logs_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "public"."plantings"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_dimension_logs"
    ADD CONSTRAINT "plant_dimension_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."plant_growth_photos"
    ADD CONSTRAINT "plant_growth_photos_planting_id_fkey" FOREIGN KEY ("planting_id") REFERENCES "public"."plantings"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_growth_photos"
    ADD CONSTRAINT "plant_growth_photos_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_species"
    ADD CONSTRAINT "plant_species_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_garden_bed_id_fkey" FOREIGN KEY ("garden_bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_plant_set_id_fkey" FOREIGN KEY ("plant_set_id") REFERENCES "public"."plant_sets"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_plant_species_id_fkey" FOREIGN KEY ("plant_species_id") REFERENCES "public"."plant_species"("id") ON UPDATE CASCADE ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_plant_set_id_fkey" FOREIGN KEY ("plant_set_id") REFERENCES "public"."plant_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_planting_id_fkey" FOREIGN KEY ("planting_id") REFERENCES "public"."plantings"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_compaction_readings"
    ADD CONSTRAINT "soil_compaction_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."soil_sample_analysis_frames"
    ADD CONSTRAINT "soil_sample_analysis_frames_soil_sample_id_fkey" FOREIGN KEY ("soil_sample_id") REFERENCES "public"."soil_samples"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_sample_core_media"
    ADD CONSTRAINT "soil_sample_core_media_core_id_fkey" FOREIGN KEY ("core_id") REFERENCES "public"."soil_sample_cores"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_sample_cores"
    ADD CONSTRAINT "soil_sample_cores_soil_sample_id_fkey" FOREIGN KEY ("soil_sample_id") REFERENCES "public"."soil_samples"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_sample_frame_data"
    ADD CONSTRAINT "soil_sample_frame_data_frame_id_fkey" FOREIGN KEY ("frame_id") REFERENCES "public"."soil_sample_analysis_frames"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_sample_frame_media"
    ADD CONSTRAINT "soil_sample_frame_media_frame_id_fkey" FOREIGN KEY ("frame_id") REFERENCES "public"."soil_sample_analysis_frames"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_assigned_consultant_fkey" FOREIGN KEY ("assigned_consultant") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_for_user_id_fkey" FOREIGN KEY ("for_user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_planting_id_fkey" FOREIGN KEY ("planting_id") REFERENCES "public"."plantings"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."soil_samples"
    ADD CONSTRAINT "soil_samples_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id");



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."xylo_chat_history"
    ADD CONSTRAINT "xylo_chat_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."xylo_reports"
    ADD CONSTRAINT "xylo_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Allow Authenticated users to read their own recipes" ON "public"."pile_recipes" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated DELETE on own facilities" ON "public"."facilities" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated DELETE on own moisture_readings" ON "public"."moisture_readings" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated DELETE on own plant_sets" ON "public"."plant_sets" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated INSERT on own facilities" ON "public"."facilities" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated INSERT on own moisture_readings" ON "public"."moisture_readings" FOR INSERT TO "authenticated" WITH CHECK ((("auth"."uid"() = "user_id") AND (EXISTS ( SELECT 1
   FROM "public"."piles" "p"
  WHERE (("p"."id" = "moisture_readings"."pile_id") AND ("p"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Allow authenticated INSERT on own plant_sets" ON "public"."plant_sets" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated SELECT on own facilities" ON "public"."facilities" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated SELECT on own moisture_readings" ON "public"."moisture_readings" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated SELECT on own plant_sets" ON "public"."plant_sets" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated UPDATE on own facilities" ON "public"."facilities" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated UPDATE on own moisture_readings" ON "public"."moisture_readings" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK ((("auth"."uid"() = "user_id") AND (EXISTS ( SELECT 1
   FROM "public"."piles" "p"
  WHERE (("p"."id" = "moisture_readings"."pile_id") AND ("p"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Allow authenticated UPDATE on own plant_sets" ON "public"."plant_sets" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to insert their own piles" ON "public"."piles" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to read their own pile recipe ingredi" ON "public"."pile_recipe_ingredients" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to read their own piles " ON "public"."piles" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to read their own temperature reading" ON "public"."temperature_readings" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to update ingredients for their recip" ON "public"."pile_recipe_ingredients" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
   FROM "public"."pile_recipes"
  WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id")))) WITH CHECK (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
   FROM "public"."pile_recipes"
  WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id"))));



CREATE POLICY "Allow authenticated users to update their own piles" ON "public"."piles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to update their own temperature readi" ON "public"."temperature_readings" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow authenticated users to update their pile recipes" ON "public"."pile_recipes" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow delete for pile owners" ON "public"."pile_turns" FOR DELETE USING ((( SELECT "piles"."user_id"
   FROM "public"."piles"
  WHERE ("piles"."id" = "pile_turns"."pile_id")) = "auth"."uid"()));



CREATE POLICY "Allow individual Read Access" ON "public"."calendar_events" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual delete access" ON "public"."calendar_events" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual delete access" ON "public"."soil_compaction_readings" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual insert access" ON "public"."calendar_events" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual insert access" ON "public"."soil_compaction_readings" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual read access" ON "public"."calendar_events" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual read access" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Allow individual select access" ON "public"."soil_compaction_readings" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual update access" ON "public"."calendar_events" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual update access" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Allow individual update access" ON "public"."soil_compaction_readings" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user DELETE access" ON "public"."xylo_chat_history" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user INSERT access" ON "public"."xylo_chat_history" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user SELECT access" ON "public"."xylo_chat_history" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user UPDATE access" ON "public"."xylo_chat_history" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user delete access for their own xylo_reports" ON "public"."xylo_reports" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user insert access for their own xylo_reports" ON "public"."xylo_reports" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user read access to their own xylo_reports" ON "public"."xylo_reports" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user update access for their own xylo_reports" ON "public"."xylo_reports" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow insert for pile owners" ON "public"."pile_turns" FOR INSERT WITH CHECK ((( SELECT "piles"."user_id"
   FROM "public"."piles"
  WHERE ("piles"."id" = "pile_turns"."pile_id")) = "auth"."uid"()));



CREATE POLICY "Allow select for pile owners" ON "public"."pile_turns" FOR SELECT USING ((( SELECT "piles"."user_id"
   FROM "public"."piles"
  WHERE ("piles"."id" = "pile_turns"."pile_id")) = "auth"."uid"()));



CREATE POLICY "Allow update for pile owners" ON "public"."pile_turns" FOR UPDATE USING ((( SELECT "piles"."user_id"
   FROM "public"."piles"
  WHERE ("piles"."id" = "pile_turns"."pile_id")) = "auth"."uid"())) WITH CHECK ((( SELECT "piles"."user_id"
   FROM "public"."piles"
  WHERE ("piles"."id" = "pile_turns"."pile_id")) = "auth"."uid"()));



CREATE POLICY "Allow users to delete their own garden beds" ON "public"."garden_beds" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to delete their own ph_readings" ON "public"."ph_readings" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to delete their own plant photos" ON "public"."plant_growth_photos" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to delete their own plant species" ON "public"."plant_species" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to delete their own plantings" ON "public"."plantings" FOR DELETE USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to insert plantings into their own garden beds" ON "public"."plantings" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to insert their own garden beds" ON "public"."garden_beds" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to insert their own ph_readings" ON "public"."ph_readings" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to insert their own plant photos" ON "public"."plant_growth_photos" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to insert their own plant species" ON "public"."plant_species" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to see their own ph_readings" ON "public"."ph_readings" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to select their own garden beds" ON "public"."garden_beds" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to select their own plantings" ON "public"."plantings" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to select their own subscriptions" ON "public"."subscriptions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to update their own garden beds" ON "public"."garden_beds" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to update their own ph_readings" ON "public"."ph_readings" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to update their own plant photos" ON "public"."plant_growth_photos" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to update their own plant species" ON "public"."plant_species" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to update their own plantings" ON "public"."plantings" FOR UPDATE USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"()))) WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to view their own plant photos" ON "public"."plant_growth_photos" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow users to view their own plant species" ON "public"."plant_species" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Consultants can read profiles they are assigned to" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."soil_samples"
  WHERE (("soil_samples"."assigned_consultant" = "auth"."uid"()) AND ("soil_samples"."for_user_id" = "profiles"."id")))));



CREATE POLICY "Consultants can update assigned samples" ON "public"."soil_samples" FOR UPDATE USING ((("assigned_consultant" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_role" = 'consultant'::"public"."user_role_type"))))));



CREATE POLICY "Enable authenticated users to delete their own piles" ON "public"."piles" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable delete for users based on user_id" ON "public"."calendar_events" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable delete of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR DELETE TO "authenticated" USING (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
   FROM "public"."pile_recipes"
  WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id"))));



CREATE POLICY "Enable delete of pile recipes for authenticated users based on " ON "public"."pile_recipes" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable delete of temperature readings for authenticated users b" ON "public"."temperature_readings" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable insert for authenticated users only" ON "public"."calendar_events" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable insert of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable insert of pile recipes for authenticated users only" ON "public"."pile_recipes" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable insert temperature readings for authenticated users only" ON "public"."temperature_readings" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable update for users based on email" ON "public"."calendar_events" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can create samples" ON "public"."soil_samples" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND (("for_user_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_role" = 'consultant'::"public"."user_role_type")))))));



CREATE POLICY "Users can delete their own compost applications" ON "public"."compost_applications" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own dimension logs" ON "public"."plant_dimension_logs" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own garden beds" ON "public"."garden_beds" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own soil samples" ON "public"."soil_samples" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own compost applications" ON "public"."compost_applications" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own dimension logs" ON "public"."plant_dimension_logs" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own garden beds" ON "public"."garden_beds" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own soil samples" ON "public"."soil_samples" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage core media for their own samples" ON "public"."soil_sample_core_media" USING ((EXISTS ( SELECT 1
   FROM ("public"."soil_samples"
     JOIN "public"."soil_sample_cores" ON (("soil_samples"."id" = "soil_sample_cores"."soil_sample_id")))
  WHERE (("soil_sample_cores"."id" = "soil_sample_core_media"."core_id") AND ("soil_samples"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage cores for their own samples" ON "public"."soil_sample_cores" USING ((EXISTS ( SELECT 1
   FROM "public"."soil_samples"
  WHERE (("soil_samples"."id" = "soil_sample_cores"."soil_sample_id") AND ("soil_samples"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage frame data for their own samples" ON "public"."soil_sample_frame_data" USING ((EXISTS ( SELECT 1
   FROM ("public"."soil_samples"
     JOIN "public"."soil_sample_analysis_frames" ON (("soil_samples"."id" = "soil_sample_analysis_frames"."soil_sample_id")))
  WHERE (("soil_sample_analysis_frames"."id" = "soil_sample_frame_data"."frame_id") AND ("soil_samples"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage frame media for their own samples" ON "public"."soil_sample_frame_media" USING ((EXISTS ( SELECT 1
   FROM ("public"."soil_samples"
     JOIN "public"."soil_sample_analysis_frames" ON (("soil_samples"."id" = "soil_sample_analysis_frames"."soil_sample_id")))
  WHERE (("soil_sample_analysis_frames"."id" = "soil_sample_frame_media"."frame_id") AND ("soil_samples"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage frames for their own samples" ON "public"."soil_sample_analysis_frames" USING ((EXISTS ( SELECT 1
   FROM "public"."soil_samples"
  WHERE (("soil_samples"."id" = "soil_sample_analysis_frames"."soil_sample_id") AND ("soil_samples"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage their own Govee credentials" ON "public"."facility_govee_credentials" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own Govee device mappings" ON "public"."facility_govee_devices" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own garden journal entries" ON "public"."garden_journal_entries" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own gardens" ON "public"."gardens" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage their own pile notes" ON "public"."pile_notes" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can read their own profile" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can select their own soil samples" ON "public"."soil_samples" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own dimension logs" ON "public"."plant_dimension_logs" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own garden beds" ON "public"."garden_beds" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own profile" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can update their own soil samples" ON "public"."soil_samples" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own compost applications" ON "public"."compost_applications" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own dimension logs" ON "public"."plant_dimension_logs" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own garden beds" ON "public"."garden_beds" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own samples and assigned samples" ON "public"."soil_samples" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR ("for_user_id" = "auth"."uid"()) OR ("assigned_consultant" = "auth"."uid"())));



ALTER TABLE "public"."calendar_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."compost_applications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facilities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facility_govee_credentials" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."facility_govee_devices" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."garden_beds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."garden_journal_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."gardens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."moisture_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ph_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_notes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_recipe_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_recipes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_turns" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."piles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plant_dimension_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plant_growth_photos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plant_sets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plant_species" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plantings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_compaction_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_sample_analysis_frames" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_sample_core_media" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_sample_cores" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_sample_frame_data" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_sample_frame_media" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."soil_samples" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."temperature_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."xylo_chat_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."xylo_reports" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "service_role";




















































































































































































GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON TABLE "public"."plantings" TO "anon";
GRANT ALL ON TABLE "public"."plantings" TO "authenticated";
GRANT ALL ON TABLE "public"."plantings" TO "service_role";



GRANT ALL ON FUNCTION "public"."create_plantings_batch_with_set"("p_plant_set_id" "uuid", "p_plantings_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."create_plantings_batch_with_set"("p_plant_set_id" "uuid", "p_plantings_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_plantings_batch_with_set"("p_plant_set_id" "uuid", "p_plantings_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_single_planting_with_set_logic"("p_plant_set_id" "uuid", "p_plant_species_id" "uuid", "p_crop_name" "text", "p_date_planted" timestamp with time zone, "p_initial_status" "text", "p_notes" "text", "p_plant_role" "text", "p_source" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_single_planting_with_set_logic"("p_plant_set_id" "uuid", "p_plant_species_id" "uuid", "p_crop_name" "text", "p_date_planted" timestamp with time zone, "p_initial_status" "text", "p_notes" "text", "p_plant_role" "text", "p_source" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_single_planting_with_set_logic"("p_plant_set_id" "uuid", "p_plant_species_id" "uuid", "p_crop_name" "text", "p_date_planted" timestamp with time zone, "p_initial_status" "text", "p_notes" "text", "p_plant_role" "text", "p_source" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_xylo_reports_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_xylo_reports_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_xylo_reports_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" numeric, "p_turn_date" timestamp with time zone) TO "service_role";



GRANT ALL ON TABLE "public"."temperature_readings" TO "anon";
GRANT ALL ON TABLE "public"."temperature_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."temperature_readings" TO "service_role";



GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_date" "text", "p_unit" "text", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_date" "text", "p_unit" "text", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_date" "text", "p_unit" "text", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid", "filter" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid", "filter" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."match_documents"("query_embedding" "public"."vector", "match_count" integer, "p_user_id" "uuid", "filter" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."populate_planting_hierarchy_fks"() TO "anon";
GRANT ALL ON FUNCTION "public"."populate_planting_hierarchy_fks"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."populate_planting_hierarchy_fks"() TO "service_role";



GRANT ALL ON FUNCTION "public"."populate_soil_compaction_parent_fks"() TO "anon";
GRANT ALL ON FUNCTION "public"."populate_soil_compaction_parent_fks"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."populate_soil_compaction_parent_fks"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."test_simple_function"() TO "anon";
GRANT ALL ON FUNCTION "public"."test_simple_function"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."test_simple_function"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "anon";
GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_garden_bed_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_garden_bed_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_garden_bed_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "service_role";


















GRANT ALL ON TABLE "public"."calendar_events" TO "anon";
GRANT ALL ON TABLE "public"."calendar_events" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_events" TO "service_role";



GRANT ALL ON TABLE "public"."compost_applications" TO "anon";
GRANT ALL ON TABLE "public"."compost_applications" TO "authenticated";
GRANT ALL ON TABLE "public"."compost_applications" TO "service_role";



GRANT ALL ON TABLE "public"."documents" TO "anon";
GRANT ALL ON TABLE "public"."documents" TO "authenticated";
GRANT ALL ON TABLE "public"."documents" TO "service_role";



GRANT ALL ON SEQUENCE "public"."documents_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."documents_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."documents_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."facilities" TO "anon";
GRANT ALL ON TABLE "public"."facilities" TO "authenticated";
GRANT ALL ON TABLE "public"."facilities" TO "service_role";



GRANT ALL ON TABLE "public"."facility_govee_credentials" TO "anon";
GRANT ALL ON TABLE "public"."facility_govee_credentials" TO "authenticated";
GRANT ALL ON TABLE "public"."facility_govee_credentials" TO "service_role";



GRANT ALL ON TABLE "public"."facility_govee_devices" TO "anon";
GRANT ALL ON TABLE "public"."facility_govee_devices" TO "authenticated";
GRANT ALL ON TABLE "public"."facility_govee_devices" TO "service_role";



GRANT ALL ON TABLE "public"."garden_beds" TO "anon";
GRANT ALL ON TABLE "public"."garden_beds" TO "authenticated";
GRANT ALL ON TABLE "public"."garden_beds" TO "service_role";



GRANT ALL ON TABLE "public"."garden_journal_entries" TO "anon";
GRANT ALL ON TABLE "public"."garden_journal_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."garden_journal_entries" TO "service_role";



GRANT ALL ON TABLE "public"."gardens" TO "anon";
GRANT ALL ON TABLE "public"."gardens" TO "authenticated";
GRANT ALL ON TABLE "public"."gardens" TO "service_role";



GRANT ALL ON TABLE "public"."moisture_readings" TO "anon";
GRANT ALL ON TABLE "public"."moisture_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."moisture_readings" TO "service_role";



GRANT ALL ON TABLE "public"."ph_readings" TO "anon";
GRANT ALL ON TABLE "public"."ph_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."ph_readings" TO "service_role";



GRANT ALL ON TABLE "public"."pile_notes" TO "anon";
GRANT ALL ON TABLE "public"."pile_notes" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_notes" TO "service_role";



GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "anon";
GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "service_role";



GRANT ALL ON TABLE "public"."pile_recipes" TO "anon";
GRANT ALL ON TABLE "public"."pile_recipes" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_recipes" TO "service_role";



GRANT ALL ON TABLE "public"."pile_turns" TO "anon";
GRANT ALL ON TABLE "public"."pile_turns" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_turns" TO "service_role";



GRANT ALL ON TABLE "public"."piles" TO "anon";
GRANT ALL ON TABLE "public"."piles" TO "authenticated";
GRANT ALL ON TABLE "public"."piles" TO "service_role";



GRANT ALL ON TABLE "public"."plant_dimension_logs" TO "anon";
GRANT ALL ON TABLE "public"."plant_dimension_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."plant_dimension_logs" TO "service_role";



GRANT ALL ON TABLE "public"."plant_growth_photos" TO "anon";
GRANT ALL ON TABLE "public"."plant_growth_photos" TO "authenticated";
GRANT ALL ON TABLE "public"."plant_growth_photos" TO "service_role";



GRANT ALL ON TABLE "public"."plant_sets" TO "anon";
GRANT ALL ON TABLE "public"."plant_sets" TO "authenticated";
GRANT ALL ON TABLE "public"."plant_sets" TO "service_role";



GRANT ALL ON TABLE "public"."plant_species" TO "anon";
GRANT ALL ON TABLE "public"."plant_species" TO "authenticated";
GRANT ALL ON TABLE "public"."plant_species" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."soil_compaction_readings" TO "anon";
GRANT ALL ON TABLE "public"."soil_compaction_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_compaction_readings" TO "service_role";



GRANT ALL ON TABLE "public"."soil_sample_analysis_frames" TO "anon";
GRANT ALL ON TABLE "public"."soil_sample_analysis_frames" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_sample_analysis_frames" TO "service_role";



GRANT ALL ON TABLE "public"."soil_sample_core_media" TO "anon";
GRANT ALL ON TABLE "public"."soil_sample_core_media" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_sample_core_media" TO "service_role";



GRANT ALL ON TABLE "public"."soil_sample_cores" TO "anon";
GRANT ALL ON TABLE "public"."soil_sample_cores" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_sample_cores" TO "service_role";



GRANT ALL ON TABLE "public"."soil_sample_frame_data" TO "anon";
GRANT ALL ON TABLE "public"."soil_sample_frame_data" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_sample_frame_data" TO "service_role";



GRANT ALL ON TABLE "public"."soil_sample_frame_media" TO "anon";
GRANT ALL ON TABLE "public"."soil_sample_frame_media" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_sample_frame_media" TO "service_role";



GRANT ALL ON TABLE "public"."soil_samples" TO "anon";
GRANT ALL ON TABLE "public"."soil_samples" TO "authenticated";
GRANT ALL ON TABLE "public"."soil_samples" TO "service_role";



GRANT ALL ON TABLE "public"."subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."xylo_chat_history" TO "anon";
GRANT ALL ON TABLE "public"."xylo_chat_history" TO "authenticated";
GRANT ALL ON TABLE "public"."xylo_chat_history" TO "service_role";



GRANT ALL ON TABLE "public"."xylo_reports" TO "anon";
GRANT ALL ON TABLE "public"."xylo_reports" TO "authenticated";
GRANT ALL ON TABLE "public"."xylo_reports" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS  TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES  TO "service_role";






























RESET ALL;

-- SAFE, IDEMPOTENT PRIMARY KEY CONSTRAINTS: Only add if not exists, never drop (prevents FK dependency errors)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'facilities'
          AND constraint_type = 'PRIMARY KEY'
          AND constraint_name = 'facilities_pkey'
    ) THEN
        ALTER TABLE "public"."facilities" ADD CONSTRAINT "facilities_pkey" PRIMARY KEY ("id");
    END IF;
END $$;
