-- Migration: Add compost calendar event types & enterprise org members table
-- Purpose: Supports auto-scheduled calendar events from the compost lifecycle
--          and multi-tier notification routing for enterprise compliance.

BEGIN;

-- ── 1. Extend calendar_event_type enum ─────────────────────────────────────
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_TURN_DUE';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_MATURATION_MILESTONE';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_SAMPLING_DUE';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_OVERHEAT_EVENT';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_BUILDOUT_COMPLETED';
ALTER TYPE "public"."calendar_event_type" ADD VALUE IF NOT EXISTS 'COMPOST_STAGE_ADVANCED';

-- ── 2. Create enterprise_org_members table ─────────────────────────────────
-- Supports multi-tier notification routing (admins, operators, regional
-- partners, government extension officers) for compliance alert chains.

DO $$ BEGIN
    CREATE TYPE "public"."enterprise_org_role" AS ENUM (
        'admin',
        'operator',
        'regional_partner',
        'gov_extension_officer'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."enterprise_org_members" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    "enterprise_org_id" UUID NOT NULL,  -- FK to be added once org table exists
    "role" "public"."enterprise_org_role" NOT NULL DEFAULT 'operator',
    "region" TEXT,
    "assigned_pile_ids" UUID[] DEFAULT '{}',
    "assigned_facility_ids" UUID[] DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_enterprise_org_members_user_org
    ON "public"."enterprise_org_members"(user_id, enterprise_org_id);

CREATE INDEX IF NOT EXISTS idx_enterprise_org_members_org_role
    ON "public"."enterprise_org_members"(enterprise_org_id, role);

ALTER TABLE "public"."enterprise_org_members" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access enterprise org members" ON "public"."enterprise_org_members";
CREATE POLICY "Service role full access enterprise org members"
    ON "public"."enterprise_org_members"
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view own org memberships" ON "public"."enterprise_org_members";
CREATE POLICY "Users can view own org memberships"
    ON "public"."enterprise_org_members"
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

DROP TRIGGER IF EXISTS set_enterprise_org_members_updated_at ON "public"."enterprise_org_members";
CREATE TRIGGER set_enterprise_org_members_updated_at
    BEFORE UPDATE ON "public"."enterprise_org_members"
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

COMMIT;
