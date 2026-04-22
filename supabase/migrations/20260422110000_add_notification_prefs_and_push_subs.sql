-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: user_notification_prefs + push_subscriptions
-- Created: 2026-04-22
-- Purpose: P4 — Notifications for compost turn coach alerts
-- ─────────────────────────────────────────────────────────────────────────────

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. user_notification_prefs
--    One row per user; stores email/push toggle preferences.
--    Safety alerts (overheat-warning, overheat-danger) always send regardless
--    of these toggles — safety cannot be silenced.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_notification_prefs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Email toggles
    email_on_due      BOOLEAN NOT NULL DEFAULT TRUE,   -- turn-due alerts
    email_on_overdue  BOOLEAN NOT NULL DEFAULT TRUE,   -- turn-overdue alerts
    email_on_safety   BOOLEAN NOT NULL DEFAULT TRUE,   -- overheat-warning + overheat-danger (advisory only; safety alerts always send)
    -- Push toggles (future — controlled by web-push subscription presence)
    push_on_due       BOOLEAN NOT NULL DEFAULT TRUE,
    push_on_overdue   BOOLEAN NOT NULL DEFAULT TRUE,
    push_on_safety    BOOLEAN NOT NULL DEFAULT TRUE,
    -- Metadata
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_notification_prefs UNIQUE (user_id)
);

-- Auto-update updated_at on change
CREATE OR REPLACE FUNCTION public.set_notification_prefs_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notification_prefs_updated_at
    BEFORE UPDATE ON public.user_notification_prefs
    FOR EACH ROW EXECUTE FUNCTION public.set_notification_prefs_updated_at();

-- RLS
ALTER TABLE public.user_notification_prefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notification prefs"
    ON public.user_notification_prefs FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notification prefs"
    ON public.user_notification_prefs FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notification prefs"
    ON public.user_notification_prefs FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. push_subscriptions
--    Stores browser PushSubscription objects per user+device.
--    Multiple subscriptions per user are allowed (desktop + mobile + PWA).
--    Unique on (user_id, endpoint) — endpoint is the canonical device identifier.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint    TEXT NOT NULL,  -- Browser push endpoint URL
    p256dh      TEXT NOT NULL,  -- ECDH public key (base64url)
    auth        TEXT NOT NULL,  -- Authentication secret (base64url)
    user_agent  TEXT,           -- Optional: browser/OS for display in settings
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_push_subscription UNIQUE (user_id, endpoint)
);

CREATE INDEX idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);

-- RLS
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own push subscriptions"
    ON public.push_subscriptions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own push subscriptions"
    ON public.push_subscriptions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own push subscriptions"
    ON public.push_subscriptions FOR DELETE
    USING (auth.uid() = user_id);

-- Service role full access for server-side push dispatch
CREATE POLICY "Service role full access to push subscriptions"
    ON public.push_subscriptions FOR ALL
    USING (auth.role() = 'service_role');
