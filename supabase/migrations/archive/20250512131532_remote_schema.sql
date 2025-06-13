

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


CREATE EXTENSION IF NOT EXISTS "pgsodium";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgjwt" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."pile_material_category" AS ENUM (
    'Hi-Nitrogen',
    'Greens',
    'Woody'
);


ALTER TYPE "public"."pile_material_category" OWNER TO "postgres";


COMMENT ON TYPE "public"."pile_material_category" IS 'Pile Ingredient Category';



CREATE TYPE "public"."pile_stage" AS ENUM (
    'New',
    'Prep',
    'Active',
    'Thermophilic',
    'Mesophilic',
    'Maturation',
    'Finished'
);


ALTER TYPE "public"."pile_stage" OWNER TO "postgres";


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


ALTER TYPE "public"."rpc_recipe_result_row" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    BEGIN
      -- Insert a new row into the public.profiles table for the new user.
      -- Explicitly set the 'plan_id' column to a default value (e.g., 'free').
      -- Add any other columns that need default values here.
      INSERT INTO public.profiles (id, plan_id)
      VALUES (NEW.id, 'free'); -- <<< SET YOUR DEFAULT PLAN ID HERE

      -- Return the NEW record to satisfy the trigger requirement
      RETURN NEW;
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

SET default_tablespace = '';

SET default_table_access_method = "heap";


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
    "user_id" "uuid" NOT NULL
);


ALTER TABLE "public"."temperature_readings" OWNER TO "postgres";


COMMENT ON TABLE "public"."temperature_readings" IS 'compost pile temperature readings';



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


CREATE OR REPLACE FUNCTION "public"."trigger_set_timestamp"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trigger_set_timestamp"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_planting_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_planting_updated_at_column"() OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."beds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "facility_id" "uuid",
    "name" "text" NOT NULL,
    "type" "text" NOT NULL,
    "user_container_id" "text",
    "length" numeric,
    "width" numeric,
    "depth" numeric,
    "units" "text",
    "soil_type" "text",
    "soil_organic_matter" numeric,
    "fungi_bacteria_ratio" numeric,
    "last_amendment_date" "date",
    "cover_crop_used" "text",
    "compost_applied" boolean,
    "mulch_type" "text",
    "biology_observations" "jsonb",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "successional_stage" "text"
);


ALTER TABLE "public"."beds" OWNER TO "postgres";


COMMENT ON TABLE "public"."beds" IS 'Represents a physical growing space (bed, container, shelf, etc.) within a facility. Formerly spaces.';



COMMENT ON COLUMN "public"."beds"."fungi_bacteria_ratio" IS 'Fungi to bacteria ratio for the bed, SFW indicator.';



COMMENT ON COLUMN "public"."beds"."notes" IS 'General notes for the bed, previously named notes_sfw.';



COMMENT ON COLUMN "public"."beds"."successional_stage" IS 'Plant successional stage for the bed (e.g., early annual, mid-succession perennial, late-succession forest, etc.).';



CREATE TABLE IF NOT EXISTS "public"."calendar_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "title" "text" NOT NULL,
    "event_date" "date" NOT NULL,
    "description" "text",
    "source" "text" NOT NULL,
    "related_entity_id" "uuid"
);


ALTER TABLE "public"."calendar_events" OWNER TO "postgres";


COMMENT ON COLUMN "public"."calendar_events"."source" IS 'Source of the event (e.g., manual, compost_turn_reminder)';



COMMENT ON COLUMN "public"."calendar_events"."related_entity_id" IS 'Optional link to another entity (e.g., a specific compost pile ID)';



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
    "fungi_bacteria_ratio" numeric
);


ALTER TABLE "public"."facilities" OWNER TO "postgres";


COMMENT ON TABLE "public"."facilities" IS 'Top-level context for organizing growing spaces (e.g., farm, greenhouse, home).';



COMMENT ON COLUMN "public"."facilities"."successional_stage" IS 'Plant successional stage for the facility (e.g., early annual, mid-succession perennial, late-succession forest, etc.).';



COMMENT ON COLUMN "public"."facilities"."fungi_bacteria_ratio" IS 'Fungi to bacteria ratio for the facility, SFW indicator.';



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
    "units" "text",
    "soil_organic_matter" numeric,
    "fungi_bacteria_ratio" numeric,
    "last_amendment_date" "date",
    "cover_crop_used" "text",
    "compost_applied" boolean,
    "mulch_type" "text",
    "biology_observations" "jsonb",
    "notes_sfw" "text",
    "successional_stage" "text"
);


ALTER TABLE "public"."garden_beds" OWNER TO "postgres";


COMMENT ON TABLE "public"."garden_beds" IS 'Stores information about user-created garden beds.';



COMMENT ON COLUMN "public"."garden_beds"."user_id" IS 'Owner of the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."facility_id" IS 'Optional link to a facility where the bed is located.';



COMMENT ON COLUMN "public"."garden_beds"."length" IS 'Length of the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."width" IS 'Width of the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."depth" IS 'Depth of the garden bed.';



COMMENT ON COLUMN "public"."garden_beds"."soil_type" IS 'Description of the soil type in the bed.';



COMMENT ON COLUMN "public"."garden_beds"."type" IS 'Type of garden bed (e.g., raised_bed, in_ground, container, etc.).';



COMMENT ON COLUMN "public"."garden_beds"."units" IS 'Units for dimensions (e.g., feet, meters).';



COMMENT ON COLUMN "public"."garden_beds"."soil_organic_matter" IS 'Percent organic matter in the soil.';



COMMENT ON COLUMN "public"."garden_beds"."fungi_bacteria_ratio" IS 'Fungi to bacteria ratio for the garden bed, SFW indicator.';



COMMENT ON COLUMN "public"."garden_beds"."last_amendment_date" IS 'Date of the last soil amendment.';



COMMENT ON COLUMN "public"."garden_beds"."cover_crop_used" IS 'Cover crop used in the bed.';



COMMENT ON COLUMN "public"."garden_beds"."compost_applied" IS 'Whether compost was applied.';



COMMENT ON COLUMN "public"."garden_beds"."mulch_type" IS 'Type of mulch used.';



COMMENT ON COLUMN "public"."garden_beds"."biology_observations" IS 'Flexible field for SFW microscope or lab results.';



COMMENT ON COLUMN "public"."garden_beds"."notes_sfw" IS 'General SFW/regen ag notes.';



COMMENT ON COLUMN "public"."garden_beds"."successional_stage" IS 'Plant successional stage for the garden bed.';



CREATE TABLE IF NOT EXISTS "public"."pile_recipe_ingredients" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "recipe_id" "uuid" NOT NULL,
    "material_name" "text" NOT NULL,
    "material_category" "public"."pile_material_category" NOT NULL,
    "amount" numeric NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL
);


ALTER TABLE "public"."pile_recipe_ingredients" OWNER TO "postgres";


COMMENT ON TABLE "public"."pile_recipe_ingredients" IS 'Compost Pile Recipe Ingredients';



CREATE TABLE IF NOT EXISTS "public"."pile_recipes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "measurement_unit" "text" NOT NULL,
    "recipe_notes" "text",
    "target_cn_ratio" numeric
);


ALTER TABLE "public"."pile_recipes" OWNER TO "postgres";


COMMENT ON TABLE "public"."pile_recipes" IS 'compost pile recipe''s';



CREATE TABLE IF NOT EXISTS "public"."pile_turns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "pile_id" "uuid" NOT NULL,
    "turn_timestamp" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "temperature_at_turn" real,
    "stage_at_turn" "public"."pile_stage",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."pile_turns" OWNER TO "postgres";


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
    "buildout_timestamp" timestamp with time zone
);


ALTER TABLE "public"."piles" OWNER TO "postgres";


COMMENT ON TABLE "public"."piles" IS 'new user compost piles';



COMMENT ON COLUMN "public"."piles"."buildout_timestamp" IS 'Timestamp indicating when the pile construction/assembly was completed.';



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


COMMENT ON TABLE "public"."plant_sets" IS 'Represents a group of plants planted together in a space.';



COMMENT ON COLUMN "public"."plant_sets"."successional_stage" IS 'Plant successional stage for the plant set.';



COMMENT ON COLUMN "public"."plant_sets"."fungi_bacteria_ratio" IS 'Fungi to bacteria ratio for the plant set, SFW indicator.';



CREATE TABLE IF NOT EXISTS "public"."plantings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "garden_bed_id" "uuid",
    "crop" "text" NOT NULL,
    "variety" "text",
    "source" "text",
    "date_planted" "date" NOT NULL,
    "quantity" numeric,
    "quantity_unit" "text",
    "expected_harvest_date" "date",
    "actual_harvest_date" "date",
    "status" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "plant_set_id" "uuid",
    "notes_sfw" "text",
    "biology_observations" "jsonb"
);


ALTER TABLE "public"."plantings" OWNER TO "postgres";


COMMENT ON TABLE "public"."plantings" IS 'Represents an individual plant or planting event, linked to a plant set.';



COMMENT ON COLUMN "public"."plantings"."id" IS 'Primary key for the planting (UUID, auto-generated).';



COMMENT ON COLUMN "public"."plantings"."user_id" IS 'Foreign key to users.id, identifying the owner of the planting record itself.';



COMMENT ON COLUMN "public"."plantings"."garden_bed_id" IS 'Foreign key to garden_beds.id, linking planting to a specific garden bed. Deletes cascade.';



COMMENT ON COLUMN "public"."plantings"."crop" IS 'Name of the crop planted (e.g., "Tomato", "Carrot"). Cannot be null.';



COMMENT ON COLUMN "public"."plantings"."variety" IS 'Specific variety of the crop (e.g., "San Marzano", "Nantes").';



COMMENT ON COLUMN "public"."plantings"."source" IS 'Source of the seeds or plants (e.g., "Johnny''s Seeds", "Local Nursery", "Saved Seed").';



COMMENT ON COLUMN "public"."plantings"."date_planted" IS 'Date the item was planted (YYYY-MM-DD). Cannot be null.';



COMMENT ON COLUMN "public"."plantings"."quantity" IS 'Number or amount planted.';



COMMENT ON COLUMN "public"."plantings"."quantity_unit" IS 'Unit for the quantity (e.g., "plants", "seeds", "row feet").';



COMMENT ON COLUMN "public"."plantings"."expected_harvest_date" IS 'Anticipated date for harvest.';



COMMENT ON COLUMN "public"."plantings"."actual_harvest_date" IS 'Actual date the item was harvested.';



COMMENT ON COLUMN "public"."plantings"."status" IS 'Current status of the planting (e.g., "Planned", "Seeded", "Growing", "Harvested", "Failed").';



COMMENT ON COLUMN "public"."plantings"."notes" IS 'General notes about the planting, including SFW observations.';



COMMENT ON COLUMN "public"."plantings"."created_at" IS 'Timestamp of when the planting record was created.';



COMMENT ON COLUMN "public"."plantings"."updated_at" IS 'Timestamp of when the planting record was last updated.';



CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "plan_id" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "stripe_customer_id" "text",
    "stripe_subscription_id" "text"
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON TABLE "public"."profiles" IS 'Stores public profile information for users, linked to auth.users.';



COMMENT ON COLUMN "public"."profiles"."id" IS 'Links to the corresponding user in auth.users.';



COMMENT ON COLUMN "public"."profiles"."plan_id" IS 'Identifier for the user''s subscription plan (e.g., ''free'', ''basic'', ''pro'').';



COMMENT ON COLUMN "public"."profiles"."created_at" IS 'Timestamp of when the profile was created.';



COMMENT ON COLUMN "public"."profiles"."updated_at" IS 'Timestamp of when the profile was last updated.';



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
    "related_entity_type" "text"
);


ALTER TABLE "public"."xylo_chat_history" OWNER TO "postgres";


COMMENT ON TABLE "public"."xylo_chat_history" IS 'User Xylo Chat History';



ALTER TABLE ONLY "public"."beds"
    ADD CONSTRAINT "beds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."garden_beds"
    ADD CONSTRAINT "garden_beds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pile_recipe_ingredients"
    ADD CONSTRAINT "pile_recipe_ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_pile_id_key" UNIQUE ("pile_id");



ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_pile_id_user_id_unique" UNIQUE ("pile_id", "user_id");



COMMENT ON CONSTRAINT "pile_recipes_pile_id_user_id_unique" ON "public"."pile_recipes" IS 'Ensures that each combination of pile_id and user_id is unique, allowing only one recipe per pile for each user.';



ALTER TABLE ONLY "public"."pile_recipes"
    ADD CONSTRAINT "pile_recipes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pile_turns"
    ADD CONSTRAINT "pile_turns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."piles"
    ADD CONSTRAINT "piles_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."piles"
    ADD CONSTRAINT "piles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."xylo_chat_history"
    ADD CONSTRAINT "xylo_chat_history_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_beds_facility_id" ON "public"."beds" USING "btree" ("facility_id");



CREATE INDEX "idx_beds_type" ON "public"."beds" USING "btree" ("type");



CREATE INDEX "idx_beds_user_id" ON "public"."beds" USING "btree" ("user_id");



CREATE INDEX "idx_facilities_user_id" ON "public"."facilities" USING "btree" ("user_id");



CREATE INDEX "idx_pile_turns_pile_id" ON "public"."pile_turns" USING "btree" ("pile_id");



CREATE INDEX "idx_pile_turns_user_id" ON "public"."pile_turns" USING "btree" ("user_id");



CREATE INDEX "idx_plant_sets_space_id" ON "public"."plant_sets" USING "btree" ("bed_id");



CREATE INDEX "idx_plant_sets_user_id" ON "public"."plant_sets" USING "btree" ("user_id");



CREATE INDEX "idx_plantings_date_planted" ON "public"."plantings" USING "btree" ("date_planted");



CREATE INDEX "idx_plantings_garden_bed_id" ON "public"."plantings" USING "btree" ("garden_bed_id");



CREATE INDEX "idx_plantings_plant_set_id" ON "public"."plantings" USING "btree" ("plant_set_id");



CREATE INDEX "idx_plantings_user_id" ON "public"."plantings" USING "btree" ("user_id");



CREATE OR REPLACE TRIGGER "on_pile_turns_updated" BEFORE UPDATE ON "public"."pile_turns" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "set_timestamp" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."trigger_set_timestamp"();



CREATE OR REPLACE TRIGGER "update_plantings_updated_at" BEFORE UPDATE ON "public"."plantings" FOR EACH ROW EXECUTE FUNCTION "public"."update_planting_updated_at_column"();



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."garden_beds"
    ADD CONSTRAINT "garden_beds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_bed_id_fkey" FOREIGN KEY ("bed_id") REFERENCES "public"."beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plant_sets"
    ADD CONSTRAINT "plant_sets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_garden_bed_id_fkey" FOREIGN KEY ("garden_bed_id") REFERENCES "public"."garden_beds"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_plant_set_id_fkey" FOREIGN KEY ("plant_set_id") REFERENCES "public"."plant_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."plantings"
    ADD CONSTRAINT "plantings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."beds"
    ADD CONSTRAINT "spaces_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."beds"
    ADD CONSTRAINT "spaces_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id");



ALTER TABLE ONLY "public"."temperature_readings"
    ADD CONSTRAINT "temperature_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."xylo_chat_history"
    ADD CONSTRAINT "xylo_chat_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Allow Authenticated users to read their own recipes" ON "public"."pile_recipes" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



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



CREATE POLICY "Allow individual delete access" ON "public"."calendar_events" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual insert access" ON "public"."calendar_events" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual read access" ON "public"."calendar_events" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual read access" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Allow individual update access" ON "public"."calendar_events" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual update access" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Allow individual user DELETE access" ON "public"."xylo_chat_history" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user INSERT access" ON "public"."xylo_chat_history" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user SELECT access" ON "public"."xylo_chat_history" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Allow individual user UPDATE access" ON "public"."xylo_chat_history" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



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



CREATE POLICY "Allow users to delete their own plantings" ON "public"."plantings" FOR DELETE USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to insert plantings into their own garden beds" ON "public"."plantings" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to select their own plantings" ON "public"."plantings" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Allow users to update their own plantings" ON "public"."plantings" FOR UPDATE USING (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"()))) WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."garden_beds" "gb"
  WHERE (("gb"."id" = "plantings"."garden_bed_id") AND ("gb"."user_id" = "auth"."uid"())))) AND ("user_id" = "auth"."uid"())));



CREATE POLICY "Enable authenticated users to delete their own piles" ON "public"."piles" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable delete of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR DELETE TO "authenticated" USING (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
   FROM "public"."pile_recipes"
  WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id"))));



CREATE POLICY "Enable delete of pile recipes for authenticated users based on " ON "public"."pile_recipes" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable delete of temperature readings for authenticated users b" ON "public"."temperature_readings" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Enable insert of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable insert of pile recipes for authenticated users only" ON "public"."pile_recipes" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Enable insert temperature readings for authenticated users only" ON "public"."temperature_readings" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own garden beds" ON "public"."garden_beds" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own garden beds" ON "public"."garden_beds" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own garden beds" ON "public"."garden_beds" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own garden beds" ON "public"."garden_beds" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



ALTER TABLE "public"."calendar_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."garden_beds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_recipe_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_recipes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_turns" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."piles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."plantings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."temperature_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."xylo_chat_history" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";




















































































































































































GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_pile_turn_and_update_pile"("target_pile_id" "uuid", "turner_user_id" "uuid", "temperature_reading" real, "p_turn_date" timestamp with time zone) TO "service_role";



GRANT ALL ON TABLE "public"."temperature_readings" TO "anon";
GRANT ALL ON TABLE "public"."temperature_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."temperature_readings" TO "service_role";



GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_temperature_reading_and_update_stage"("p_pile_id" "uuid", "p_user_id" "uuid", "p_temp1" numeric, "p_temp2" numeric, "p_temp3" numeric, "p_date" "date", "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "anon";
GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trigger_set_timestamp"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_planting_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_recipe_notes" "text", "p_measurement_unit" "text", "p_ingredients" "jsonb") TO "service_role";



























GRANT ALL ON TABLE "public"."beds" TO "anon";
GRANT ALL ON TABLE "public"."beds" TO "authenticated";
GRANT ALL ON TABLE "public"."beds" TO "service_role";



GRANT ALL ON TABLE "public"."calendar_events" TO "anon";
GRANT ALL ON TABLE "public"."calendar_events" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_events" TO "service_role";



GRANT ALL ON TABLE "public"."facilities" TO "anon";
GRANT ALL ON TABLE "public"."facilities" TO "authenticated";
GRANT ALL ON TABLE "public"."facilities" TO "service_role";



GRANT ALL ON TABLE "public"."garden_beds" TO "anon";
GRANT ALL ON TABLE "public"."garden_beds" TO "authenticated";
GRANT ALL ON TABLE "public"."garden_beds" TO "service_role";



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



GRANT ALL ON TABLE "public"."plant_sets" TO "anon";
GRANT ALL ON TABLE "public"."plant_sets" TO "authenticated";
GRANT ALL ON TABLE "public"."plant_sets" TO "service_role";



GRANT ALL ON TABLE "public"."plantings" TO "anon";
GRANT ALL ON TABLE "public"."plantings" TO "authenticated";
GRANT ALL ON TABLE "public"."plantings" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."xylo_chat_history" TO "anon";
GRANT ALL ON TABLE "public"."xylo_chat_history" TO "authenticated";
GRANT ALL ON TABLE "public"."xylo_chat_history" TO "service_role";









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
