# DeepSoil Schema Consolidation & Migration Plan

Last updated: 2026-02-09
Owner: Backend Team

## Goals
- Establish a single source of truth for subscriptions, plans, and tokens.
- Normalize data models and statuses to align with Stripe + Supabase usage.
- Eliminate deprecated/duplicated columns and legacy flows.
- Provide a safe, observable migration with rollback options.

## Authoritative Data Model

### Profiles (authoritative per-user state)
- `id`: Supabase user UUID (PK)
- `email`: current user email (indexed)
- `plan_id`: app plan key (`free`, `beginner`, `gropro`, `pro`), reflects current effective plan
- `stripe_customer_id`: Stripe Customer ID if present (unique index)
- `updated_at`: timestamp

Notes
- `plan_id` is authoritative for UI entitlements (paired with `subscriptions` status).
- Remove/avoid any `profiles.stripe_subscription_id` column (deprecated).

### Subscriptions (authoritative billing state)
- `id`: UUID (PK)
- `user_id`: FK → `profiles.id` (indexed)
- `stripe_subscription_id`: Stripe subscription ID (unique index)
- `status`: enum (`active`, `trialing`, `past_due`, `unpaid`, `canceled`, `incomplete`, `incomplete_expired`)
- `plan_id`: app plan key (`beginner`, `gropro`, `pro`) — derived from Stripe `price_id`
- `price_id`: Stripe Price ID (indexed)
- `cycle`: enum (`monthly`, `annual`)
- `started_at`: timestamp
- `current_period_end`: timestamp
- `cancel_at_period_end`: boolean
- `canceled_at`: timestamp nullable
- `raw_payload`: JSONB (latest event payload snapshot for audit/debug)
- `updated_at`: timestamp

Constraints & Indexes
- Unique: `stripe_subscription_id`
- Indexes: (`user_id`), (`status`), (`plan_id`), (`price_id`)
- Optional constraint: one non-canceled active/trialing subscription per `user_id`.

### Tokens (authoritative balance)
- `user_id`: FK → `profiles.id` (PK)
- `balance`: integer (≥ 0)
- `updated_at`: timestamp

### Token Transactions (immutable ledger)
- `id`: UUID (PK)
- `user_id`: FK → `profiles.id` (indexed)
- `amount`: integer (+ credit, - debit)
- `type`: enum (`purchase`, `credit`, `debit`, `usage`, `adjustment`)
- `source`: enum (`stripe`, `admin`, `system`, `migration`)
- `stripe_invoice_id` / `stripe_charge_id`: text nullable
- `metadata`: JSONB
- `created_at`: timestamp

Notes
- Balance is the sum of transactions; `tokens.balance` is a cached authoritative snapshot kept in sync by services.

### Entitlements (service view)
- Served by backend endpoint aggregating `profiles.plan_id`, latest `subscriptions` (status), and `tokens.balance`.
- UI should depend solely on this endpoint for effective access + quota.

## Deprecations
- Remove legacy/duplicated columns:
  - `profiles.stripe_subscription_id` (if exists) — deprecated.
- Remove direct frontend Stripe calls; only proxy via backend.
- Remove any flows writing plan state outside `subscriptions` + `profiles.plan_id`.

## Price → Plan Mapping
- Source of truth: [deepsoilbackendv4/src/config/pricing.ts](../deepsoilbackendv4/src/config/pricing.ts)
- Maintain a mapping of Stripe `price_id` → `plan_id` + `cycle`.
- Prefer a code-based map; optionally mirror in DB as a reference table for SQL backfills.

## Migration Plan (Phased)

### Phase 0: Prechecks & Backups
1. Snapshot DB (logical backup). Confirm restore path.
2. Enable detailed logs in backend for webhook writes.
3. Prepare staging run with mirrored data.

### Phase 1: Schema Additions (non-breaking)
- Add/ensure columns and enums exist (no drops yet):
  - `subscriptions.plan_id` (text or enum), `subscriptions.cycle` (enum), `subscriptions.raw_payload` (JSONB), `subscriptions.cancel_at_period_end` (boolean).
  - Ensure indexes: (`user_id`), (`stripe_subscription_id`), (`plan_id`), (`price_id`).
- Ensure `profiles.stripe_customer_id` has a unique index.

Example (Postgres):
```sql
-- enums (if using text, skip)
DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM (
    'active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE billing_cycle AS ENUM ('monthly','annual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- columns
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS status subscription_status,
  ADD COLUMN IF NOT EXISTS plan_id text,
  ADD COLUMN IF NOT EXISTS price_id text,
  ADD COLUMN IF NOT EXISTS cycle billing_cycle,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean,
  ADD COLUMN IF NOT EXISTS raw_payload jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subs_stripe_sub_id
  ON subscriptions (stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subs_user_id ON subscriptions (user_id);
CREATE INDEX IF NOT EXISTS idx_subs_plan_id ON subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS idx_subs_price_id ON subscriptions (price_id);

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS plan_id text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_stripe_cust
  ON profiles (stripe_customer_id);
```

### Phase 2: Backfill Plan & Cycle from Price IDs
- Build a temporary mapping table or execute CASE mapping using current `PLANS`.

Example:
```sql
-- temp map table (optional)
CREATE TEMP TABLE price_plan_map (
  price_id text PRIMARY KEY,
  plan_id text NOT NULL,
  cycle billing_cycle NOT NULL
);

-- insert known mappings (use live IDs)
INSERT INTO price_plan_map (price_id, plan_id, cycle) VALUES
  ('price_live_beginner_monthly','beginner','monthly'),
  ('price_live_beginner_annual','beginner','annual'),
  ('price_live_gropro_monthly','gropro','monthly'),
  ('price_live_gropro_annual','gropro','annual');

-- backfill subscriptions
UPDATE subscriptions s
SET plan_id = m.plan_id,
    cycle = m.cycle
FROM price_plan_map m
WHERE s.price_id = m.price_id
  AND (s.plan_id IS NULL OR s.cycle IS NULL);
```

### Phase 3: Normalize Profiles.plan_id
- Set `profiles.plan_id` based on latest non-canceled `subscriptions` status (`active`/`trialing`).
- Fallback to `free` if no active subscription.

Example:
```sql
WITH latest AS (
  SELECT DISTINCT ON (user_id)
    user_id, status, plan_id, updated_at
  FROM subscriptions
  ORDER BY user_id, updated_at DESC
)
UPDATE profiles p
SET plan_id = COALESCE(
  CASE WHEN l.status IN ('active','trialing') THEN l.plan_id END,
  'free'
)
FROM latest l
WHERE p.id = l.user_id;
```

### Phase 4: Tokens Consistency
- Recompute balances from `token_transactions` and reconcile `tokens.balance`.

Example:
```sql
WITH sums AS (
  SELECT user_id, COALESCE(SUM(amount),0) AS total
  FROM token_transactions
  GROUP BY user_id
)
UPDATE tokens t
SET balance = s.total
FROM sums s
WHERE t.user_id = s.user_id;
```

### Phase 5: Runtime Alignment & Webhooks
- Ensure backend webhook handlers write to `subscriptions` and adjust `profiles.plan_id` on state changes.
- Confirm endpoint: `/api/stripe/webhook` handles `invoice.payment_succeeded`, `customer.subscription.updated/deleted` reliably.
- Frontend reads entitlements only from backend endpoint.

### Phase 6: Deprecations & Cleanup (post-validation)
- Remove deprecated columns (e.g., `profiles.stripe_subscription_id`).
- Remove legacy codepaths using direct `price_id` on the frontend.
- Keep drops for last, after staging + prod validations.

Example:
```sql
ALTER TABLE profiles
  DROP COLUMN IF EXISTS stripe_subscription_id;
```

## Validation & Observability
- Stripe Dashboard → Webhooks delivery logs against prod endpoint.
- DB spot checks:
  - Every paid customer has `subscriptions` row with correct `plan_id` and `status`.
  - `profiles.plan_id` matches effective access.
  - Token balances match transactions.
- Backend logs: success paths + error handling for webhook writes.

## Rollback Plan
- Keep backups; reversible steps first (adds/indexes, backfills without drops).
- Gate drops behind manual approval.
- If inconsistencies detected, restore snapshot and retry with corrected mapping.

## Acceptance Criteria
- All paid users reflect correct `plan_id` and active/trialing status.
- Frontend entitlements match backend endpoint outputs.
- No references to deprecated columns/flows remain in code.
- Webhook events consistently maintain `subscriptions` + `profiles`.

## Next Work
- Implement Admin Cancel API: `/api/admin/subscriptions/cancel` (by `user_id`/email).
- Add entitlements verification script/test.
- Update runbooks: checklist for webhooks, secrets, and recovery.
