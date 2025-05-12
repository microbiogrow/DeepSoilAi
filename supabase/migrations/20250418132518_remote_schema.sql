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






DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pile_material_category' AND typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
        CREATE TYPE "public"."pile_material_category" AS ENUM (
            'Hi-Nitrogen',
            'Greens',
            'Woody'
        );
    END IF;
END$$;


ALTER TYPE "public"."pile_material_category" OWNER TO "postgres";


COMMENT ON TYPE "public"."pile_material_category" IS 'Pile Ingredient Category';



CREATE OR REPLACE FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") RETURNS TABLE("recipe_id" "uuid", "pile_id" "uuid", "user_id" "uuid", "measurement_unit" "text", "recipe_notes" "text", "target_cn_ratio" numeric, "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "ingredient_id" "uuid", "ing_material_name" "text", "ing_material_category" "public"."pile_material_category", "ing_amount" numeric, "ing_created_at" timestamp with time zone, "ing_updated_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_recipe_id UUID;
    ingredient RECORD;
BEGIN
    PERFORM id FROM public.piles WHERE id = p_pile_id AND piles.user_id = v_user_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pile not found or access denied for pile_id %', p_pile_id;
    END IF;

    INSERT INTO public.pile_recipes (pile_id, measurement_unit, recipe_notes)
    VALUES (p_pile_id, p_measurement_unit, p_recipe_notes)
    ON CONFLICT (pile_id)
    DO UPDATE SET
        measurement_unit = EXCLUDED.measurement_unit,
        recipe_notes     = EXCLUDED.recipe_notes,
        updated_at       = now()
    RETURNING id INTO v_recipe_id;

    DELETE FROM public.pile_recipe_ingredients WHERE recipe_id = v_recipe_id;

    FOR ingredient IN SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
        "materialName" TEXT,
        "materialCategory" pile_material_category,
        "amount" NUMERIC
    )
    LOOP
        INSERT INTO public.pile_recipe_ingredients (recipe_id, material_name, material_category, amount)
        VALUES (v_recipe_id, ingredient."materialName", ingredient."materialCategory", ingredient.amount);
    END LOOP;

    RETURN QUERY
    SELECT
        pr.id                 AS recipe_id,
        pr.pile_id            AS pile_id,
        pr.user_id            AS user_id,
        pr.measurement_unit   AS measurement_unit,
        pr.recipe_notes       AS recipe_notes,
        pr.target_cn_ratio    AS target_cn_ratio,
        pr.created_at         AS created_at,
        pr.updated_at         AS updated_at,
        pri.id                AS ingredient_id,
        pri.material_name     AS ing_material_name,
        pri.material_category AS ing_material_category,
        pri.amount            AS ing_amount,
        pri.created_at        AS ing_created_at,
        pri.updated_at        AS ing_updated_at
    FROM public.pile_recipes pr
    LEFT JOIN public.pile_recipe_ingredients pri ON pr.id = pri.recipe_id
    WHERE pr.id = v_recipe_id;

END;
$$;


ALTER FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") RETURNS TABLE("recipe_id" "uuid", "pile_id" "uuid", "user_id" "uuid", "measurement_unit" "text", "recipe_notes" "text", "target_cn_ratio" numeric, "created_at" timestamp with time zone, "updated_at" timestamp with time zone, "ingredient_id" "uuid", "ing_material_name" "text", "ing_material_category" "public"."pile_material_category", "ing_amount" numeric, "ing_created_at" timestamp with time zone, "ing_updated_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_recipe_id UUID;
    ingredient RECORD;
BEGIN
    PERFORM id FROM public.piles WHERE id = p_pile_id AND piles.user_id = p_user_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pile not found or access denied for pile_id % and user_id %', p_pile_id, p_user_id;
    END IF;

    INSERT INTO public.pile_recipes (pile_id, user_id, measurement_unit, recipe_notes)
    VALUES (p_pile_id, p_user_id, p_measurement_unit, p_recipe_notes)
    ON CONFLICT ON CONSTRAINT pile_recipes_pile_id_key
    DO UPDATE SET
        measurement_unit = EXCLUDED.measurement_unit,
        recipe_notes     = EXCLUDED.recipe_notes,
        updated_at       = now()
    RETURNING id INTO v_recipe_id;

    DELETE FROM public.pile_recipe_ingredients
    WHERE public.pile_recipe_ingredients.recipe_id = v_recipe_id;

    FOR ingredient IN SELECT * FROM jsonb_to_recordset(p_ingredients) AS x(
        "materialName" TEXT,
        "materialCategory" pile_material_category,
        "amount" NUMERIC
    )
    LOOP
        INSERT INTO public.pile_recipe_ingredients (recipe_id, user_id, material_name, material_category, amount)
        VALUES (v_recipe_id, p_user_id, ingredient."materialName", ingredient."materialCategory", ingredient.amount);
    END LOOP;

    RETURN QUERY
    SELECT
        pr.id                 AS recipe_id,
        pr.pile_id            AS pile_id,
        pr.user_id            AS user_id,
        pr.measurement_unit   AS measurement_unit,
        pr.recipe_notes       AS recipe_notes,
        pr.target_cn_ratio    AS target_cn_ratio,
        pr.created_at         AS created_at,
        pr.updated_at         AS updated_at,
        pri.id                AS ingredient_id,
        pri.material_name     AS ing_material_name,
        pri.material_category AS ing_material_category,
        pri.amount            AS ing_amount,
        pri.created_at        AS ing_created_at,
        pri.updated_at        AS ing_updated_at
    FROM public.pile_recipes pr
    LEFT JOIN public.pile_recipe_ingredients pri ON pr.id = pri.recipe_id
    WHERE pr.id = v_recipe_id;

END;
$$;


ALTER FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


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



CREATE TABLE IF NOT EXISTS "public"."piles" (
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text",
    "location" "text",
    "description" "text",
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL
);


ALTER TABLE "public"."piles" OWNER TO "postgres";


COMMENT ON TABLE "public"."piles" IS 'Compost Piles';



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


COMMENT ON TABLE "public"."temperature_readings" IS 'Compost Pile Temperature Readings';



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


COMMENT ON TABLE "public"."xylo_chat_history" IS 'History of user interactions with Xylo AI assistant';


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipe_ingredients_pkey' AND conrelid = '"public"."pile_recipe_ingredients"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipe_ingredients"
            ADD CONSTRAINT "pile_recipe_ingredients_pkey" PRIMARY KEY ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipes_pile_id_key' AND conrelid = '"public"."pile_recipes"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipes"
            ADD CONSTRAINT "pile_recipes_pile_id_key" UNIQUE ("pile_id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipes_pkey' AND conrelid = '"public"."pile_recipes"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipes"
            ADD CONSTRAINT "pile_recipes_pkey" PRIMARY KEY ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'piles_id_key' AND conrelid = '"public"."piles"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."piles"
            ADD CONSTRAINT "piles_id_key" UNIQUE ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'piles_pkey' AND conrelid = '"public"."piles"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."piles"
            ADD CONSTRAINT "piles_pkey" PRIMARY KEY ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'temperature_readings_id_key' AND conrelid = '"public"."temperature_readings"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."temperature_readings"
            ADD CONSTRAINT "temperature_readings_id_key" UNIQUE ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'temperature_readings_pkey' AND conrelid = 'public.temperature_readings'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."temperature_readings"
            ADD CONSTRAINT "temperature_readings_pkey" PRIMARY KEY ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'xylo_chat_history_pkey' AND conrelid = '"public"."xylo_chat_history"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."xylo_chat_history"
            ADD CONSTRAINT "xylo_chat_history_pkey" PRIMARY KEY ("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipe_ingredients_recipe_id_fkey' AND conrelid = '"public"."pile_recipe_ingredients"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipe_ingredients"
            ADD CONSTRAINT "pile_recipe_ingredients_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "public"."pile_recipes"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipe_ingredients_user_id_fkey' AND conrelid = '"public"."pile_recipe_ingredients"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipe_ingredients"
            ADD CONSTRAINT "pile_recipe_ingredients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipes_pile_id_fkey' AND conrelid = '"public"."pile_recipes"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipes"
            ADD CONSTRAINT "pile_recipes_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pile_recipes_user_id_fkey' AND conrelid = '"public"."pile_recipes"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."pile_recipes"
            ADD CONSTRAINT "pile_recipes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'piles_user_id_fkey' AND conrelid = '"public"."piles"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."piles"
            ADD CONSTRAINT "piles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'temperature_readings_pile_id_fkey' AND conrelid = '"public"."temperature_readings"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."temperature_readings"
            ADD CONSTRAINT "temperature_readings_pile_id_fkey" FOREIGN KEY ("pile_id") REFERENCES "public"."piles"("id");
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'temperature_readings_user_id_fkey' AND conrelid = '"public"."temperature_readings"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."temperature_readings"
            ADD CONSTRAINT "temperature_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'xylo_chat_history_user_id_fkey' AND conrelid = '"public"."xylo_chat_history"'::regclass
    ) THEN
        ALTER TABLE ONLY "public"."xylo_chat_history"
            ADD CONSTRAINT "xylo_chat_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow Authenticated users to read their own recipes' AND polrelid = '"public"."pile_recipes"'::regclass
    ) THEN
        CREATE POLICY "Allow Authenticated users to read their own recipes" ON "public"."pile_recipes" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow authenticated users to insert their own piles' AND polrelid = '"public"."piles"'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to insert their own piles" ON "public"."piles" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow authenticated users to read their own pile recipe ingredi' AND polrelid = '"public"."pile_recipe_ingredients"'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to read their own pile recipe ingredi" ON "public"."pile_recipe_ingredients" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow authenticated users to read their own piles ' AND polrelid = 'public.piles'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to read their own piles " ON "public"."piles" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy 
        WHERE polname = 'Allow authenticated users to read their own temperature reading' AND polrelid = 'public.temperature_readings'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to read their own temperature reading" ON "public"."temperature_readings" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Allow authenticated users to update ingredients for their recip' AND polrelid = 'public.pile_recipe_ingredients'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to update ingredients for their recip" ON "public"."pile_recipe_ingredients" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
           FROM "public"."pile_recipes"
          WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id")))) WITH CHECK (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
           FROM "public"."pile_recipes"
          WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id"))));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Allow authenticated users to update their own piles' AND polrelid = 'public.piles'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to update their own piles" ON "public"."piles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Allow authenticated users to update their own temperature readi' AND polrelid = 'public.temperature_readings'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to update their own temperature readi" ON "public"."temperature_readings" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Allow authenticated users to update their pile recipes' AND polrelid = 'public.pile_recipes'::regclass
    ) THEN
        CREATE POLICY "Allow authenticated users to update their pile recipes" ON "public"."pile_recipes" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable authenticated users to delete their own piles' AND polrelid = 'public.piles'::regclass
    ) THEN
        CREATE POLICY "Enable authenticated users to delete their own piles" ON "public"."piles" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable delete of pile recipe ingredients for authenticated user' AND polrelid = 'public.pile_recipe_ingredients'::regclass
    ) THEN
        CREATE POLICY "Enable delete of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR DELETE TO "authenticated" USING (("auth"."uid"() = ( SELECT "pile_recipes"."user_id"
           FROM "public"."pile_recipes"
          WHERE ("pile_recipes"."id" = "pile_recipe_ingredients"."recipe_id"))));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable delete of pile recipes for authenticated users based on ' AND polrelid = 'public.pile_recipes'::regclass
    ) THEN
        CREATE POLICY "Enable delete of pile recipes for authenticated users based on " ON "public"."pile_recipes" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable delete of temperature readings for authenticated users b' AND polrelid = 'public.temperature_readings'::regclass
    ) THEN
        CREATE POLICY "Enable delete of temperature readings for authenticated users b" ON "public"."temperature_readings" FOR DELETE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable insert of pile recipe ingredients for authenticated user' AND polrelid = 'public.pile_recipe_ingredients'::regclass
    ) THEN
        CREATE POLICY "Enable insert of pile recipe ingredients for authenticated user" ON "public"."pile_recipe_ingredients" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable insert of pile recipes for authenticated users only' AND polrelid = 'public.pile_recipes'::regclass
    ) THEN
        CREATE POLICY "Enable insert of pile recipes for authenticated users only" ON "public"."pile_recipes" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policy WHERE polname = 'Enable insert temperature readings for authenticated users only' AND polrelid = 'public.temperature_readings'::regclass
    ) THEN
        CREATE POLICY "Enable insert temperature readings for authenticated users only" ON "public"."temperature_readings" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));
    END IF;
END$$;


ALTER TABLE "public"."pile_recipe_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pile_recipes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."piles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."temperature_readings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."xylo_chat_history" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";


GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "service_role";


GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_pile_recipe_with_ingredients"("p_user_id" "uuid", "p_pile_id" "uuid", "p_measurement_unit" "text", "p_recipe_notes" "text", "p_ingredients" "jsonb") TO "service_role";


GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "anon";
GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_recipe_ingredients" TO "service_role";


GRANT ALL ON TABLE "public"."pile_recipes" TO "anon";
GRANT ALL ON TABLE "public"."pile_recipes" TO "authenticated";
GRANT ALL ON TABLE "public"."pile_recipes" TO "service_role";


GRANT ALL ON TABLE "public"."piles" TO "anon";
GRANT ALL ON TABLE "public"."piles" TO "authenticated";
GRANT ALL ON TABLE "public"."piles" TO "service_role";


GRANT ALL ON TABLE "public"."temperature_readings" TO "anon";
GRANT ALL ON TABLE "public"."temperature_readings" TO "authenticated";
GRANT ALL ON TABLE "public"."temperature_readings" TO "service_role";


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