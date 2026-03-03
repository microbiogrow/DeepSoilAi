CREATE TABLE IF NOT EXISTS public.compliance_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'open',
  title TEXT NOT NULL,
  description TEXT,
  monitored_entity_type TEXT NOT NULL,
  monitored_entity_id TEXT NOT NULL,
  producer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolution_notes TEXT,
  last_evaluated_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT compliance_events_severity_check CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  CONSTRAINT compliance_events_status_check CHECK (status IN ('open', 'acknowledged', 'resolved', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS idx_compliance_events_status_created ON public.compliance_events(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_compliance_events_entity ON public.compliance_events(monitored_entity_type, monitored_entity_id);
CREATE INDEX IF NOT EXISTS idx_compliance_events_event_type ON public.compliance_events(event_type);

ALTER TABLE public.compliance_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access compliance events" ON public.compliance_events;
CREATE POLICY "Service role full access compliance events"
  ON public.compliance_events
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP TRIGGER IF EXISTS set_compliance_events_updated_at ON public.compliance_events;
CREATE TRIGGER set_compliance_events_updated_at
  BEFORE UPDATE ON public.compliance_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.compliance_alert_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  enable_email BOOLEAN NOT NULL DEFAULT true,
  enable_sms BOOLEAN NOT NULL DEFAULT false,
  enable_push BOOLEAN NOT NULL DEFAULT false,
  email_address TEXT,
  phone_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_compliance_alert_subscriptions_unique
  ON public.compliance_alert_subscriptions(user_id, COALESCE(event_type, '*'));

ALTER TABLE public.compliance_alert_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access compliance subscriptions" ON public.compliance_alert_subscriptions;
CREATE POLICY "Service role full access compliance subscriptions"
  ON public.compliance_alert_subscriptions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP TRIGGER IF EXISTS set_compliance_alert_subscriptions_updated_at ON public.compliance_alert_subscriptions;
CREATE TRIGGER set_compliance_alert_subscriptions_updated_at
  BEFORE UPDATE ON public.compliance_alert_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.compliance_device_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  device_token TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_compliance_device_tokens_unique
  ON public.compliance_device_tokens(user_id, device_token);

ALTER TABLE public.compliance_device_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access compliance device tokens" ON public.compliance_device_tokens;
CREATE POLICY "Service role full access compliance device tokens"
  ON public.compliance_device_tokens
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP TRIGGER IF EXISTS set_compliance_device_tokens_updated_at ON public.compliance_device_tokens;
CREATE TRIGGER set_compliance_device_tokens_updated_at
  BEFORE UPDATE ON public.compliance_device_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.compliance_notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  compliance_event_id UUID NOT NULL REFERENCES public.compliance_events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  channel TEXT NOT NULL,
  destination TEXT,
  delivery_status TEXT NOT NULL,
  provider_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT compliance_notification_channel_check CHECK (channel IN ('email', 'sms', 'push')),
  CONSTRAINT compliance_notification_status_check CHECK (delivery_status IN ('queued', 'sent', 'failed', 'skipped'))
);

CREATE INDEX IF NOT EXISTS idx_compliance_notification_deliveries_event
  ON public.compliance_notification_deliveries(compliance_event_id, created_at DESC);

ALTER TABLE public.compliance_notification_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access compliance notification deliveries" ON public.compliance_notification_deliveries;
CREATE POLICY "Service role full access compliance notification deliveries"
  ON public.compliance_notification_deliveries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
