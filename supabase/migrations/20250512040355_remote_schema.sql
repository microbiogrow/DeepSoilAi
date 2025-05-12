create type "public"."pile_material_category" as enum ('Hi-Nitrogen', 'Greens', 'Woody');

create type "public"."pile_stage" as enum ('New', 'Prep', 'Active', 'Thermophilic', 'Mesophilic', 'Maturation', 'Finished');

create table "public"."beds" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "facility_id" uuid,
    "name" text not null,
    "type" text not null,
    "user_container_id" text,
    "length" numeric,
    "width" numeric,
    "depth" numeric,
    "units" text,
    "soil_type" text,
    "soil_organic_matter" numeric,
    "fungi_bacteria_ratio" numeric,
    "last_amendment_date" date,
    "cover_crop_used" text,
    "compost_applied" boolean,
    "mulch_type" text,
    "biology_observations" jsonb,
    "notes" text,
    "created_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "updated_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "successional_stage" text
);


create table "public"."calendar_events" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "created_at" timestamp with time zone not null default now(),
    "title" text not null,
    "event_date" date not null,
    "description" text,
    "source" text not null,
    "related_entity_id" uuid
);


alter table "public"."calendar_events" enable row level security;

create table "public"."facilities" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "name" text not null,
    "type" text,
    "location" text,
    "management_practices" text,
    "certifications" text,
    "climate_zone" text,
    "water_source" text,
    "notes_sfw" text,
    "created_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "updated_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "successional_stage" text,
    "fungi_bacteria_ratio" numeric
);


create table "public"."garden_beds" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "facility_id" uuid,
    "name" text not null,
    "description" text,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
);


alter table "public"."garden_beds" enable row level security;

create table "public"."pile_recipe_ingredients" (
    "id" uuid not null default gen_random_uuid(),
    "created_at" timestamp with time zone not null default now(),
    "recipe_id" uuid not null,
    "material_name" text not null,
    "material_category" pile_material_category not null,
    "amount" numeric not null,
    "updated_at" timestamp with time zone not null default now(),
    "user_id" uuid not null
);


alter table "public"."pile_recipe_ingredients" enable row level security;

create table "public"."pile_recipes" (
    "id" uuid not null default gen_random_uuid(),
    "pile_id" uuid not null,
    "user_id" uuid not null default auth.uid(),
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now(),
    "measurement_unit" text not null,
    "recipe_notes" text,
    "target_cn_ratio" numeric
);


alter table "public"."pile_recipes" enable row level security;

create table "public"."pile_turns" (
    "id" uuid not null default gen_random_uuid(),
    "pile_id" uuid not null,
    "turn_timestamp" timestamp with time zone not null default now(),
    "user_id" uuid,
    "temperature_at_turn" real,
    "stage_at_turn" pile_stage,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
);


alter table "public"."pile_turns" enable row level security;

create table "public"."piles" (
    "created_at" timestamp with time zone not null default now(),
    "name" text,
    "location" text,
    "description" text,
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "current_stage" pile_stage not null default 'New'::pile_stage,
    "activation_timestamp" timestamp with time zone,
    "last_turn_timestamp" timestamp with time zone,
    "thermophilic_entry_timestamp" timestamp with time zone,
    "time_continuously_above_131_start_timestamp" timestamp with time zone,
    "thermophilic_turn_count" integer not null default 0,
    "maturation_entry_timestamp" timestamp with time zone,
    "ambient_temperature_threshold" real,
    "notes" text,
    "buildout_timestamp" timestamp with time zone
);


alter table "public"."piles" enable row level security;

create table "public"."plant_sets" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "bed_id" uuid not null,
    "name" text,
    "crop" text,
    "date_planted" date,
    "cover_crop_interplanted" boolean,
    "companion_plants" text,
    "compost_applied" boolean,
    "mulch_applied" boolean,
    "biology_observations" jsonb,
    "notes_sfw" text,
    "created_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "updated_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "successional_stage" text,
    "fungi_bacteria_ratio" numeric
);


create table "public"."plantings" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "garden_bed_id" uuid,
    "crop_name" text not null,
    "variety" text,
    "source" text,
    "date_planted" date not null,
    "quantity" numeric,
    "quantity_unit" text,
    "expected_harvest_date" date,
    "actual_harvest_date" date,
    "status" text,
    "notes" text,
    "created_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "updated_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "plant_set_id" uuid
);


alter table "public"."plantings" enable row level security;

create table "public"."profiles" (
    "id" uuid not null,
    "plan_id" text,
    "created_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "updated_at" timestamp with time zone not null default timezone('utc'::text, now()),
    "stripe_customer_id" text,
    "stripe_subscription_id" text
);


alter table "public"."profiles" enable row level security;

create table "public"."temperature_readings" (
    "id" uuid not null default gen_random_uuid(),
    "date" date,
    "created_at" timestamp with time zone default (now() AT TIME ZONE 'utc'::text),
    "temperature_1" numeric,
    "temperature_2" numeric,
    "temperature_3" numeric,
    "notes" text,
    "pile_id" uuid not null,
    "temperature_avg" numeric,
    "user_id" uuid not null
);


alter table "public"."temperature_readings" enable row level security;

create table "public"."xylo_chat_history" (
    "id" uuid not null default gen_random_uuid(),
    "created_at" timestamp with time zone not null default now(),
    "user_id" uuid not null,
    "session_id" uuid not null,
    "message_order" integer not null default 0,
    "user_message" text,
    "xylo_response" text,
    "model_name" text,
    "rating" boolean,
    "is_deleted" boolean not null default false,
    "duration_ms" integer,
    "token_count_prompt" integer,
    "token_count_response" integer,
    "cost" numeric,
    "is_favorited" boolean,
    "tags" text,
    "updated_at" timestamp with time zone,
    "metadata" json,
    "related_entity_id" uuid,
    "related_entity_type" text
);


alter table "public"."xylo_chat_history" enable row level security;

CREATE UNIQUE INDEX beds_pkey ON public.beds USING btree (id);

CREATE UNIQUE INDEX calendar_events_pkey ON public.calendar_events USING btree (id);

CREATE UNIQUE INDEX facilities_pkey ON public.facilities USING btree (id);

CREATE UNIQUE INDEX garden_beds_pkey ON public.garden_beds USING btree (id);

CREATE INDEX idx_beds_facility_id ON public.beds USING btree (facility_id);

CREATE INDEX idx_beds_type ON public.beds USING btree (type);

CREATE INDEX idx_beds_user_id ON public.beds USING btree (user_id);

CREATE INDEX idx_facilities_user_id ON public.facilities USING btree (user_id);

CREATE INDEX idx_garden_beds_user_id ON public.garden_beds USING btree (user_id);

CREATE INDEX idx_pile_turns_pile_id ON public.pile_turns USING btree (pile_id);

CREATE INDEX idx_pile_turns_user_id ON public.pile_turns USING btree (user_id);

CREATE INDEX idx_plant_sets_space_id ON public.plant_sets USING btree (bed_id);

CREATE INDEX idx_plant_sets_user_id ON public.plant_sets USING btree (user_id);

CREATE INDEX idx_plantings_date_planted ON public.plantings USING btree (date_planted);

CREATE INDEX idx_plantings_garden_bed_id ON public.plantings USING btree (garden_bed_id);

CREATE INDEX idx_plantings_user_id ON public.plantings USING btree (user_id);

CREATE UNIQUE INDEX pile_recipe_ingredients_pkey ON public.pile_recipe_ingredients USING btree (id);

CREATE UNIQUE INDEX pile_recipes_pile_id_key ON public.pile_recipes USING btree (pile_id);

CREATE UNIQUE INDEX pile_recipes_pile_id_user_id_unique ON public.pile_recipes USING btree (pile_id, user_id);

CREATE UNIQUE INDEX pile_recipes_pkey ON public.pile_recipes USING btree (id);

CREATE UNIQUE INDEX pile_turns_pkey ON public.pile_turns USING btree (id);

CREATE UNIQUE INDEX piles_id_key ON public.piles USING btree (id);

CREATE UNIQUE INDEX piles_pkey ON public.piles USING btree (id);

CREATE UNIQUE INDEX plant_sets_pkey ON public.plant_sets USING btree (id);

CREATE UNIQUE INDEX plantings_pkey ON public.plantings USING btree (id);

CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (id);

CREATE UNIQUE INDEX temperature_readings_id_key ON public.temperature_readings USING btree (id);

CREATE UNIQUE INDEX temperature_readings_pkey ON public.temperature_readings USING btree (id);

CREATE UNIQUE INDEX xylo_chat_history_pkey ON public.xylo_chat_history USING btree (id);

alter table "public"."beds" add constraint "beds_pkey" PRIMARY KEY using index "beds_pkey";

alter table "public"."calendar_events" add constraint "calendar_events_pkey" PRIMARY KEY using index "calendar_events_pkey";

alter table "public"."facilities" add constraint "facilities_pkey" PRIMARY KEY using index "facilities_pkey";

alter table "public"."garden_beds" add constraint "garden_beds_pkey" PRIMARY KEY using index "garden_beds_pkey";

alter table "public"."pile_recipe_ingredients" add constraint "pile_recipe_ingredients_pkey" PRIMARY KEY using index "pile_recipe_ingredients_pkey";

alter table "public"."pile_recipes" add constraint "pile_recipes_pkey" PRIMARY KEY using index "pile_recipes_pkey";

alter table "public"."pile_turns" add constraint "pile_turns_pkey" PRIMARY KEY using index "pile_turns_pkey";

alter table "public"."piles" add constraint "piles_pkey" PRIMARY KEY using index "piles_pkey";

alter table "public"."plant_sets" add constraint "plant_sets_pkey" PRIMARY KEY using index "plant_sets_pkey";

alter table "public"."plantings" add constraint "plantings_pkey" PRIMARY KEY using index "plantings_pkey";

alter table "public"."profiles" add constraint "profiles_pkey" PRIMARY KEY using index "profiles_pkey";

alter table "public"."temperature_readings" add constraint "temperature_readings_pkey" PRIMARY KEY using index "temperature_readings_pkey";

alter table "public"."xylo_chat_history" add constraint "xylo_chat_history_pkey" PRIMARY KEY using index "xylo_chat_history_pkey";

alter table "public"."beds" add constraint "beds_facility_id_fkey" FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL not valid;

alter table "public"."beds" validate constraint "beds_facility_id_fkey";

alter table "public"."beds" add constraint "beds_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."beds" validate constraint "beds_user_id_fkey";

alter table "public"."calendar_events" add constraint "calendar_events_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."calendar_events" validate constraint "calendar_events_user_id_fkey";

alter table "public"."facilities" add constraint "facilities_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."facilities" validate constraint "facilities_user_id_fkey";

alter table "public"."garden_beds" add constraint "garden_beds_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."garden_beds" validate constraint "garden_beds_user_id_fkey";

alter table "public"."pile_recipe_ingredients" add constraint "pile_recipe_ingredients_recipe_id_fkey" FOREIGN KEY (recipe_id) REFERENCES pile_recipes(id) ON DELETE CASCADE not valid;

alter table "public"."pile_recipe_ingredients" validate constraint "pile_recipe_ingredients_recipe_id_fkey";

alter table "public"."pile_recipe_ingredients" add constraint "pile_recipe_ingredients_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."pile_recipe_ingredients" validate constraint "pile_recipe_ingredients_user_id_fkey";

alter table "public"."pile_recipes" add constraint "pile_recipes_pile_id_fkey" FOREIGN KEY (pile_id) REFERENCES piles(id) ON DELETE CASCADE not valid;

alter table "public"."pile_recipes" validate constraint "pile_recipes_pile_id_fkey";

alter table "public"."pile_recipes" add constraint "pile_recipes_pile_id_key" UNIQUE using index "pile_recipes_pile_id_key";

alter table "public"."pile_recipes" add constraint "pile_recipes_pile_id_user_id_unique" UNIQUE using index "pile_recipes_pile_id_user_id_unique";

alter table "public"."pile_recipes" add constraint "pile_recipes_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."pile_recipes" validate constraint "pile_recipes_user_id_fkey";

alter table "public"."pile_turns" add constraint "pile_turns_pile_id_fkey" FOREIGN KEY (pile_id) REFERENCES piles(id) ON DELETE CASCADE not valid;

alter table "public"."pile_turns" validate constraint "pile_turns_pile_id_fkey";

alter table "public"."pile_turns" add constraint "pile_turns_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL not valid;

alter table "public"."pile_turns" validate constraint "pile_turns_user_id_fkey";

alter table "public"."piles" add constraint "piles_id_key" UNIQUE using index "piles_id_key";

alter table "public"."piles" add constraint "piles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."piles" validate constraint "piles_user_id_fkey";

alter table "public"."plant_sets" add constraint "plant_sets_bed_id_fkey" FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE CASCADE not valid;

alter table "public"."plant_sets" validate constraint "plant_sets_bed_id_fkey";

alter table "public"."plant_sets" add constraint "plant_sets_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."plant_sets" validate constraint "plant_sets_user_id_fkey";

alter table "public"."plantings" add constraint "fk_plantings_plant_set" FOREIGN KEY (plant_set_id) REFERENCES plant_sets(id) ON DELETE SET NULL not valid;

alter table "public"."plantings" validate constraint "fk_plantings_plant_set";

alter table "public"."plantings" add constraint "plantings_garden_bed_id_fkey" FOREIGN KEY (garden_bed_id) REFERENCES garden_beds(id) ON DELETE CASCADE not valid;

alter table "public"."plantings" validate constraint "plantings_garden_bed_id_fkey";

alter table "public"."plantings" add constraint "plantings_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."plantings" validate constraint "plantings_user_id_fkey";

alter table "public"."profiles" add constraint "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."profiles" validate constraint "profiles_id_fkey";

alter table "public"."temperature_readings" add constraint "temperature_readings_id_key" UNIQUE using index "temperature_readings_id_key";

alter table "public"."temperature_readings" add constraint "temperature_readings_pile_id_fkey" FOREIGN KEY (pile_id) REFERENCES piles(id) not valid;

alter table "public"."temperature_readings" validate constraint "temperature_readings_pile_id_fkey";

alter table "public"."temperature_readings" add constraint "temperature_readings_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."temperature_readings" validate constraint "temperature_readings_user_id_fkey";

alter table "public"."xylo_chat_history" add constraint "xylo_chat_history_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."xylo_chat_history" validate constraint "xylo_chat_history_user_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.log_pile_turn_and_update_pile(target_pile_id uuid, turner_user_id uuid, temperature_reading real DEFAULT NULL::real, p_turn_date timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS json
 LANGUAGE plpgsql
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.log_temperature_reading_and_update_stage(p_pile_id uuid, p_user_id uuid, p_temp1 numeric, p_temp2 numeric, p_temp3 numeric, p_date date, p_notes text)
 RETURNS temperature_readings
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

create type "public"."rpc_recipe_result_row" as ("recipe_id" uuid, "pile_id" uuid, "user_id" uuid, "measurement_unit" text, "recipe_notes" text, "target_cn_ratio" numeric, "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "ingredient_id" uuid, "ing_material_name" text, "ing_material_category" pile_material_category, "ing_amount" numeric, "ing_created_at" timestamp with time zone, "ing_updated_at" timestamp with time zone);

CREATE OR REPLACE FUNCTION public.trigger_set_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_garden_bed_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_planting_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_pile_recipe_with_ingredients(p_user_id uuid, p_pile_id uuid, p_recipe_notes text, p_measurement_unit text, p_ingredients jsonb)
 RETURNS TABLE(id uuid, pile_id uuid, recipe_notes text, measurement_unit text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
AS $function$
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
$function$
;

grant delete on table "public"."beds" to "anon";

grant insert on table "public"."beds" to "anon";

grant references on table "public"."beds" to "anon";

grant select on table "public"."beds" to "anon";

grant trigger on table "public"."beds" to "anon";

grant truncate on table "public"."beds" to "anon";

grant update on table "public"."beds" to "anon";

grant delete on table "public"."beds" to "authenticated";

grant insert on table "public"."beds" to "authenticated";

grant references on table "public"."beds" to "authenticated";

grant select on table "public"."beds" to "authenticated";

grant trigger on table "public"."beds" to "authenticated";

grant truncate on table "public"."beds" to "authenticated";

grant update on table "public"."beds" to "authenticated";

grant delete on table "public"."beds" to "service_role";

grant insert on table "public"."beds" to "service_role";

grant references on table "public"."beds" to "service_role";

grant select on table "public"."beds" to "service_role";

grant trigger on table "public"."beds" to "service_role";

grant truncate on table "public"."beds" to "service_role";

grant update on table "public"."beds" to "service_role";

grant delete on table "public"."calendar_events" to "anon";

grant insert on table "public"."calendar_events" to "anon";

grant references on table "public"."calendar_events" to "anon";

grant select on table "public"."calendar_events" to "anon";

grant trigger on table "public"."calendar_events" to "anon";

grant truncate on table "public"."calendar_events" to "anon";

grant update on table "public"."calendar_events" to "anon";

grant delete on table "public"."calendar_events" to "authenticated";

grant insert on table "public"."calendar_events" to "authenticated";

grant references on table "public"."calendar_events" to "authenticated";

grant select on table "public"."calendar_events" to "authenticated";

grant trigger on table "public"."calendar_events" to "authenticated";

grant truncate on table "public"."calendar_events" to "authenticated";

grant update on table "public"."calendar_events" to "authenticated";

grant delete on table "public"."calendar_events" to "service_role";

grant insert on table "public"."calendar_events" to "service_role";

grant references on table "public"."calendar_events" to "service_role";

grant select on table "public"."calendar_events" to "service_role";

grant trigger on table "public"."calendar_events" to "service_role";

grant truncate on table "public"."calendar_events" to "service_role";

grant update on table "public"."calendar_events" to "service_role";

grant delete on table "public"."facilities" to "anon";

grant insert on table "public"."facilities" to "anon";

grant references on table "public"."facilities" to "anon";

grant select on table "public"."facilities" to "anon";

grant trigger on table "public"."facilities" to "anon";

grant truncate on table "public"."facilities" to "anon";

grant update on table "public"."facilities" to "anon";

grant delete on table "public"."facilities" to "authenticated";

grant insert on table "public"."facilities" to "authenticated";

grant references on table "public"."facilities" to "authenticated";

grant select on table "public"."facilities" to "authenticated";

grant trigger on table "public"."facilities" to "authenticated";

grant truncate on table "public"."facilities" to "authenticated";

grant update on table "public"."facilities" to "authenticated";

grant delete on table "public"."facilities" to "service_role";

grant insert on table "public"."facilities" to "service_role";

grant references on table "public"."facilities" to "service_role";

grant select on table "public"."facilities" to "service_role";

grant trigger on table "public"."facilities" to "service_role";

grant truncate on table "public"."facilities" to "service_role";

grant update on table "public"."facilities" to "service_role";

grant delete on table "public"."garden_beds" to "anon";

grant insert on table "public"."garden_beds" to "anon";

grant references on table "public"."garden_beds" to "anon";

grant select on table "public"."garden_beds" to "anon";

grant trigger on table "public"."garden_beds" to "anon";

grant truncate on table "public"."garden_beds" to "anon";

grant update on table "public"."garden_beds" to "anon";

grant delete on table "public"."garden_beds" to "authenticated";

grant insert on table "public"."garden_beds" to "authenticated";

grant references on table "public"."garden_beds" to "authenticated";

grant select on table "public"."garden_beds" to "authenticated";

grant trigger on table "public"."garden_beds" to "authenticated";

grant truncate on table "public"."garden_beds" to "authenticated";

grant update on table "public"."garden_beds" to "authenticated";

grant delete on table "public"."garden_beds" to "service_role";

grant insert on table "public"."garden_beds" to "service_role";

grant references on table "public"."garden_beds" to "service_role";

grant select on table "public"."garden_beds" to "service_role";

grant trigger on table "public"."garden_beds" to "service_role";

grant truncate on table "public"."garden_beds" to "service_role";

grant update on table "public"."garden_beds" to "service_role";

grant delete on table "public"."pile_recipe_ingredients" to "anon";

grant insert on table "public"."pile_recipe_ingredients" to "anon";

grant references on table "public"."pile_recipe_ingredients" to "anon";

grant select on table "public"."pile_recipe_ingredients" to "anon";

grant trigger on table "public"."pile_recipe_ingredients" to "anon";

grant truncate on table "public"."pile_recipe_ingredients" to "anon";

grant update on table "public"."pile_recipe_ingredients" to "anon";

grant delete on table "public"."pile_recipe_ingredients" to "authenticated";

grant insert on table "public"."pile_recipe_ingredients" to "authenticated";

grant references on table "public"."pile_recipe_ingredients" to "authenticated";

grant select on table "public"."pile_recipe_ingredients" to "authenticated";

grant trigger on table "public"."pile_recipe_ingredients" to "authenticated";

grant truncate on table "public"."pile_recipe_ingredients" to "authenticated";

grant update on table "public"."pile_recipe_ingredients" to "authenticated";

grant delete on table "public"."pile_recipe_ingredients" to "service_role";

grant insert on table "public"."pile_recipe_ingredients" to "service_role";

grant references on table "public"."pile_recipe_ingredients" to "service_role";

grant select on table "public"."pile_recipe_ingredients" to "service_role";

grant trigger on table "public"."pile_recipe_ingredients" to "service_role";

grant truncate on table "public"."pile_recipe_ingredients" to "service_role";

grant update on table "public"."pile_recipe_ingredients" to "service_role";

grant delete on table "public"."pile_recipes" to "anon";

grant insert on table "public"."pile_recipes" to "anon";

grant references on table "public"."pile_recipes" to "anon";

grant select on table "public"."pile_recipes" to "anon";

grant trigger on table "public"."pile_recipes" to "anon";

grant truncate on table "public"."pile_recipes" to "anon";

grant update on table "public"."pile_recipes" to "anon";

grant delete on table "public"."pile_recipes" to "authenticated";

grant insert on table "public"."pile_recipes" to "authenticated";

grant references on table "public"."pile_recipes" to "authenticated";

grant select on table "public"."pile_recipes" to "authenticated";

grant trigger on table "public"."pile_recipes" to "authenticated";

grant truncate on table "public"."pile_recipes" to "authenticated";

grant update on table "public"."pile_recipes" to "authenticated";

grant delete on table "public"."pile_recipes" to "service_role";

grant insert on table "public"."pile_recipes" to "service_role";

grant references on table "public"."pile_recipes" to "service_role";

grant select on table "public"."pile_recipes" to "service_role";

grant trigger on table "public"."pile_recipes" to "service_role";

grant truncate on table "public"."pile_recipes" to "service_role";

grant update on table "public"."pile_recipes" to "service_role";

grant delete on table "public"."pile_turns" to "anon";

grant insert on table "public"."pile_turns" to "anon";

grant references on table "public"."pile_turns" to "anon";

grant select on table "public"."pile_turns" to "anon";

grant trigger on table "public"."pile_turns" to "anon";

grant truncate on table "public"."pile_turns" to "anon";

grant update on table "public"."pile_turns" to "anon";

grant delete on table "public"."pile_turns" to "authenticated";

grant insert on table "public"."pile_turns" to "authenticated";

grant references on table "public"."pile_turns" to "authenticated";

grant select on table "public"."pile_turns" to "authenticated";

grant trigger on table "public"."pile_turns" to "authenticated";

grant truncate on table "public"."pile_turns" to "authenticated";

grant update on table "public"."pile_turns" to "authenticated";

grant delete on table "public"."pile_turns" to "service_role";

grant insert on table "public"."pile_turns" to "service_role";

grant references on table "public"."pile_turns" to "service_role";

grant select on table "public"."pile_turns" to "service_role";

grant trigger on table "public"."pile_turns" to "service_role";

grant truncate on table "public"."pile_turns" to "service_role";

grant update on table "public"."pile_turns" to "service_role";

grant delete on table "public"."piles" to "anon";

grant insert on table "public"."piles" to "anon";

grant references on table "public"."piles" to "anon";

grant select on table "public"."piles" to "anon";

grant trigger on table "public"."piles" to "anon";

grant truncate on table "public"."piles" to "anon";

grant update on table "public"."piles" to "anon";

grant delete on table "public"."piles" to "authenticated";

grant insert on table "public"."piles" to "authenticated";

grant references on table "public"."piles" to "authenticated";

grant select on table "public"."piles" to "authenticated";

grant trigger on table "public"."piles" to "authenticated";

grant truncate on table "public"."piles" to "authenticated";

grant update on table "public"."piles" to "authenticated";

grant delete on table "public"."piles" to "service_role";

grant insert on table "public"."piles" to "service_role";

grant references on table "public"."piles" to "service_role";

grant select on table "public"."piles" to "service_role";

grant trigger on table "public"."piles" to "service_role";

grant truncate on table "public"."piles" to "service_role";

grant update on table "public"."piles" to "service_role";

grant delete on table "public"."plant_sets" to "anon";

grant insert on table "public"."plant_sets" to "anon";

grant references on table "public"."plant_sets" to "anon";

grant select on table "public"."plant_sets" to "anon";

grant trigger on table "public"."plant_sets" to "anon";

grant truncate on table "public"."plant_sets" to "anon";

grant update on table "public"."plant_sets" to "anon";

grant delete on table "public"."plant_sets" to "authenticated";

grant insert on table "public"."plant_sets" to "authenticated";

grant references on table "public"."plant_sets" to "authenticated";

grant select on table "public"."plant_sets" to "authenticated";

grant trigger on table "public"."plant_sets" to "authenticated";

grant truncate on table "public"."plant_sets" to "authenticated";

grant update on table "public"."plant_sets" to "authenticated";

grant delete on table "public"."plant_sets" to "service_role";

grant insert on table "public"."plant_sets" to "service_role";

grant references on table "public"."plant_sets" to "service_role";

grant select on table "public"."plant_sets" to "service_role";

grant trigger on table "public"."plant_sets" to "service_role";

grant truncate on table "public"."plant_sets" to "service_role";

grant update on table "public"."plant_sets" to "service_role";

grant delete on table "public"."plantings" to "anon";

grant insert on table "public"."plantings" to "anon";

grant references on table "public"."plantings" to "anon";

grant select on table "public"."plantings" to "anon";

grant trigger on table "public"."plantings" to "anon";

grant truncate on table "public"."plantings" to "anon";

grant update on table "public"."plantings" to "anon";

grant delete on table "public"."plantings" to "authenticated";

grant insert on table "public"."plantings" to "authenticated";

grant references on table "public"."plantings" to "authenticated";

grant select on table "public"."plantings" to "authenticated";

grant trigger on table "public"."plantings" to "authenticated";

grant truncate on table "public"."plantings" to "authenticated";

grant update on table "public"."plantings" to "authenticated";

grant delete on table "public"."plantings" to "service_role";

grant insert on table "public"."plantings" to "service_role";

grant references on table "public"."plantings" to "service_role";

grant select on table "public"."plantings" to "service_role";

grant trigger on table "public"."plantings" to "service_role";

grant truncate on table "public"."plantings" to "service_role";

grant update on table "public"."plantings" to "service_role";

grant delete on table "public"."profiles" to "anon";

grant insert on table "public"."profiles" to "anon";

grant references on table "public"."profiles" to "anon";

grant select on table "public"."profiles" to "anon";

grant trigger on table "public"."profiles" to "anon";

grant truncate on table "public"."profiles" to "anon";

grant update on table "public"."profiles" to "anon";

grant delete on table "public"."profiles" to "authenticated";

grant insert on table "public"."profiles" to "authenticated";

grant references on table "public"."profiles" to "authenticated";

grant select on table "public"."profiles" to "authenticated";

grant trigger on table "public"."profiles" to "authenticated";

grant truncate on table "public"."profiles" to "authenticated";

grant update on table "public"."profiles" to "authenticated";

grant delete on table "public"."profiles" to "service_role";

grant insert on table "public"."profiles" to "service_role";

grant references on table "public"."profiles" to "service_role";

grant select on table "public"."profiles" to "service_role";

grant trigger on table "public"."profiles" to "service_role";

grant truncate on table "public"."profiles" to "service_role";

grant update on table "public"."profiles" to "service_role";

grant delete on table "public"."temperature_readings" to "anon";

grant insert on table "public"."temperature_readings" to "anon";

grant references on table "public"."temperature_readings" to "anon";

grant select on table "public"."temperature_readings" to "anon";

grant trigger on table "public"."temperature_readings" to "anon";

grant truncate on table "public"."temperature_readings" to "anon";

grant update on table "public"."temperature_readings" to "anon";

grant delete on table "public"."temperature_readings" to "authenticated";

grant insert on table "public"."temperature_readings" to "authenticated";

grant references on table "public"."temperature_readings" to "authenticated";

grant select on table "public"."temperature_readings" to "authenticated";

grant trigger on table "public"."temperature_readings" to "authenticated";

grant truncate on table "public"."temperature_readings" to "authenticated";

grant update on table "public"."temperature_readings" to "authenticated";

grant delete on table "public"."temperature_readings" to "service_role";

grant insert on table "public"."temperature_readings" to "service_role";

grant references on table "public"."temperature_readings" to "service_role";

grant select on table "public"."temperature_readings" to "service_role";

grant trigger on table "public"."temperature_readings" to "service_role";

grant truncate on table "public"."temperature_readings" to "service_role";

grant update on table "public"."temperature_readings" to "service_role";

grant delete on table "public"."xylo_chat_history" to "anon";

grant insert on table "public"."xylo_chat_history" to "anon";

grant references on table "public"."xylo_chat_history" to "anon";

grant select on table "public"."xylo_chat_history" to "anon";

grant trigger on table "public"."xylo_chat_history" to "anon";

grant truncate on table "public"."xylo_chat_history" to "anon";

grant update on table "public"."xylo_chat_history" to "anon";

grant delete on table "public"."xylo_chat_history" to "authenticated";

grant insert on table "public"."xylo_chat_history" to "authenticated";

grant references on table "public"."xylo_chat_history" to "authenticated";

grant select on table "public"."xylo_chat_history" to "authenticated";

grant trigger on table "public"."xylo_chat_history" to "authenticated";

grant truncate on table "public"."xylo_chat_history" to "authenticated";

grant update on table "public"."xylo_chat_history" to "authenticated";

grant delete on table "public"."xylo_chat_history" to "service_role";

grant insert on table "public"."xylo_chat_history" to "service_role";

grant references on table "public"."xylo_chat_history" to "service_role";

grant select on table "public"."xylo_chat_history" to "service_role";

grant trigger on table "public"."xylo_chat_history" to "service_role";

grant truncate on table "public"."xylo_chat_history" to "service_role";

grant update on table "public"."xylo_chat_history" to "service_role";

create policy "Allow individual Read Access"
on "public"."calendar_events"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow individual delete access"
on "public"."calendar_events"
as permissive
for delete
to public
using ((auth.uid() = user_id));


create policy "Allow individual insert access"
on "public"."calendar_events"
as permissive
for insert
to public
with check ((auth.uid() = user_id));


create policy "Allow individual read access"
on "public"."calendar_events"
as permissive
for select
to public
using ((auth.uid() = user_id));


create policy "Allow individual update access"
on "public"."calendar_events"
as permissive
for update
to public
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Enable delete for users based on user_id"
on "public"."calendar_events"
as permissive
for delete
to authenticated
using ((auth.uid() = user_id));


create policy "Enable insert for authenticated users only"
on "public"."calendar_events"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Enable update for users based on email"
on "public"."calendar_events"
as permissive
for update
to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Allow users to delete their own garden beds"
on "public"."garden_beds"
as permissive
for delete
to public
using ((auth.uid() = user_id));


create policy "Allow users to insert their own garden beds"
on "public"."garden_beds"
as permissive
for insert
to public
with check ((auth.uid() = user_id));


create policy "Allow users to select their own garden beds"
on "public"."garden_beds"
as permissive
for select
to public
using ((auth.uid() = user_id));


create policy "Allow users to update their own garden beds"
on "public"."garden_beds"
as permissive
for update
to public
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Users can delete their own garden beds"
on "public"."garden_beds"
as permissive
for delete
to authenticated
using ((auth.uid() = user_id));


create policy "Users can insert their own garden beds"
on "public"."garden_beds"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Users can update their own garden beds"
on "public"."garden_beds"
as permissive
for update
to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Users can view their own garden beds"
on "public"."garden_beds"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow authenticated users to read their own pile recipe ingredi"
on "public"."pile_recipe_ingredients"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow authenticated users to update ingredients for their recip"
on "public"."pile_recipe_ingredients"
as permissive
for update
to authenticated
using ((auth.uid() = ( SELECT pile_recipes.user_id
   FROM pile_recipes
  WHERE (pile_recipes.id = pile_recipe_ingredients.recipe_id))))
with check ((auth.uid() = ( SELECT pile_recipes.user_id
   FROM pile_recipes
  WHERE (pile_recipes.id = pile_recipe_ingredients.recipe_id))));


create policy "Enable delete of pile recipe ingredients for authenticated user"
on "public"."pile_recipe_ingredients"
as permissive
for delete
to authenticated
using ((auth.uid() = ( SELECT pile_recipes.user_id
   FROM pile_recipes
  WHERE (pile_recipes.id = pile_recipe_ingredients.recipe_id))));


create policy "Enable insert of pile recipe ingredients for authenticated user"
on "public"."pile_recipe_ingredients"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Allow Authenticated users to read their own recipes"
on "public"."pile_recipes"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow authenticated users to update their pile recipes"
on "public"."pile_recipes"
as permissive
for update
to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Enable delete of pile recipes for authenticated users based on "
on "public"."pile_recipes"
as permissive
for delete
to authenticated
using ((( SELECT auth.uid() AS uid) = user_id));


create policy "Enable insert of pile recipes for authenticated users only"
on "public"."pile_recipes"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Allow delete for pile owners"
on "public"."pile_turns"
as permissive
for delete
to public
using ((( SELECT piles.user_id
   FROM piles
  WHERE (piles.id = pile_turns.pile_id)) = auth.uid()));


create policy "Allow insert for pile owners"
on "public"."pile_turns"
as permissive
for insert
to public
with check ((( SELECT piles.user_id
   FROM piles
  WHERE (piles.id = pile_turns.pile_id)) = auth.uid()));


create policy "Allow select for pile owners"
on "public"."pile_turns"
as permissive
for select
to public
using ((( SELECT piles.user_id
   FROM piles
  WHERE (piles.id = pile_turns.pile_id)) = auth.uid()));


create policy "Allow update for pile owners"
on "public"."pile_turns"
as permissive
for update
to public
using ((( SELECT piles.user_id
   FROM piles
  WHERE (piles.id = pile_turns.pile_id)) = auth.uid()))
with check ((( SELECT piles.user_id
   FROM piles
  WHERE (piles.id = pile_turns.pile_id)) = auth.uid()));


create policy "Allow authenticated users to insert their own piles"
on "public"."piles"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Allow authenticated users to read their own piles "
on "public"."piles"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow authenticated users to update their own piles"
on "public"."piles"
as permissive
for update
to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Enable authenticated users to delete their own piles"
on "public"."piles"
as permissive
for delete
to authenticated
using ((( SELECT auth.uid() AS uid) = user_id));


create policy "Allow users to delete their own plantings"
on "public"."plantings"
as permissive
for delete
to public
using (((EXISTS ( SELECT 1
   FROM garden_beds gb
  WHERE ((gb.id = plantings.garden_bed_id) AND (gb.user_id = auth.uid())))) AND (user_id = auth.uid())));


create policy "Allow users to insert plantings into their own garden beds"
on "public"."plantings"
as permissive
for insert
to public
with check (((EXISTS ( SELECT 1
   FROM garden_beds gb
  WHERE ((gb.id = plantings.garden_bed_id) AND (gb.user_id = auth.uid())))) AND (user_id = auth.uid())));


create policy "Allow users to select their own plantings"
on "public"."plantings"
as permissive
for select
to public
using (((EXISTS ( SELECT 1
   FROM garden_beds gb
  WHERE ((gb.id = plantings.garden_bed_id) AND (gb.user_id = auth.uid())))) AND (user_id = auth.uid())));


create policy "Allow users to update their own plantings"
on "public"."plantings"
as permissive
for update
to public
using (((EXISTS ( SELECT 1
   FROM garden_beds gb
  WHERE ((gb.id = plantings.garden_bed_id) AND (gb.user_id = auth.uid())))) AND (user_id = auth.uid())))
with check (((EXISTS ( SELECT 1
   FROM garden_beds gb
  WHERE ((gb.id = plantings.garden_bed_id) AND (gb.user_id = auth.uid())))) AND (user_id = auth.uid())));


create policy "Allow individual read access"
on "public"."profiles"
as permissive
for select
to public
using ((auth.uid() = id));


create policy "Allow individual update access"
on "public"."profiles"
as permissive
for update
to public
using ((auth.uid() = id));


create policy "Allow authenticated users to read their own temperature reading"
on "public"."temperature_readings"
as permissive
for select
to authenticated
using ((auth.uid() = user_id));


create policy "Allow authenticated users to update their own temperature readi"
on "public"."temperature_readings"
as permissive
for update
to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


create policy "Enable delete of temperature readings for authenticated users b"
on "public"."temperature_readings"
as permissive
for delete
to authenticated
using ((( SELECT auth.uid() AS uid) = user_id));


create policy "Enable insert temperature readings for authenticated users only"
on "public"."temperature_readings"
as permissive
for insert
to authenticated
with check ((auth.uid() = user_id));


create policy "Allow individual user DELETE access"
on "public"."xylo_chat_history"
as permissive
for delete
to public
using ((auth.uid() = user_id));


create policy "Allow individual user INSERT access"
on "public"."xylo_chat_history"
as permissive
for insert
to public
with check ((auth.uid() = user_id));


create policy "Allow individual user SELECT access"
on "public"."xylo_chat_history"
as permissive
for select
to public
using ((auth.uid() = user_id));


create policy "Allow individual user UPDATE access"
on "public"."xylo_chat_history"
as permissive
for update
to public
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));


CREATE TRIGGER update_garden_beds_updated_at BEFORE UPDATE ON public.garden_beds FOR EACH ROW EXECUTE FUNCTION update_garden_bed_updated_at_column();

CREATE TRIGGER on_pile_turns_updated BEFORE UPDATE ON public.pile_turns FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER update_plantings_updated_at BEFORE UPDATE ON public.plantings FOR EACH ROW EXECUTE FUNCTION update_planting_updated_at_column();

CREATE TRIGGER set_timestamp BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();


