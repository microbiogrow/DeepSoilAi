# Backend Billing Full Overhaul

Comprehensive backend upgrade addressing critical bugs (token balance drift, auto-recharge dead code), missing feature tagging, new analytics endpoints, real-time balance push, email notifications, payment failure tracking, pricing consolidation, and test coverage. Frontend-first work is complete — this plan makes the backend match that quality.

---

## Phase 0 — Critical Bug Fixes (ship first, blocks everything)

### Step 1. Fix `add_banked_tokens` RPC — wrong table target

The RPC created in `supabase/migrations/20250613183400_fix_token_purchase_balance_updates.sql` updates `profiles.ai_tokens_banked`, but `getTokenBalance()` in `deepsoilbackendv4/src/services/tokenService.ts` reads `tokens.banked_tokens`. Every purchase via `addTokens()` (tokenService.ts L459-L478) silently updates the wrong table.

- New migration: `CREATE OR REPLACE FUNCTION public.add_banked_tokens(...)` targeting `tokens.banked_tokens` instead of `profiles.ai_tokens_banked`
- Run a one-time reconciliation (same pattern as `20260209000400_reconcile_tokens_balance.sql`) to sync any current drift
- Alternatively, bypass the RPC entirely: change `addTokens()` to do a direct `UPDATE tokens SET banked_tokens = banked_tokens + $1 WHERE user_id = $2` like `deductTokens()` already does — this is simpler and consistent

### Step 2. Fix `disableAutoRecharge()` table inconsistency

`autoRechargeService.ts` L470-L508 updates `profiles` table, but all reads (settings, trigger logic) use `tokens` table. Change the disable function to update `tokens.auto_recharge_enabled = false` instead of `profiles`.

### Step 3. Add auth to unprotected Stripe endpoints

`stripeRoutes.ts` `/create-payment-intent` and `/create-customer-portal-session` accept `userId` from the request body with no authentication. Add `authenticateToken` middleware and use `req.user.id` instead of `req.body.userId`.

### Step 4. Expose `stripe_customer_id` in entitlements

The frontend's "Manage Billing & Invoices" button is always disabled because `stripe_customer_id` never makes it to the profile object. Add `stripe_customer_id` to the response of the entitlements/profile endpoint so the portal button works.

---

## Phase 1 — Schema Upgrades

### Step 5. Add `feature` column to `token_transactions`

New migration:

```sql
ALTER TABLE token_transactions ADD COLUMN feature VARCHAR(50);
CREATE INDEX idx_token_transactions_feature ON token_transactions(feature);
```

Values: `xylo_chat`, `microscopy_analysis`, `rag_report`, `rag_ingestion`, `soil_sample_analysis`, `context_query`, `mcp_tool`

### Step 6. Backfill `feature` from existing data

Migration with heuristic UPDATE statements:

```sql
-- Microscopy / analysis tier
UPDATE token_transactions
SET feature = 'microscopy_analysis'
WHERE feature IS NULL
  AND (provider = 'ai_analysis' OR model LIKE 'analysis_tier_%' OR metadata::text LIKE '%analysis_tier%');

-- RAG reports
UPDATE token_transactions
SET feature = 'rag_report'
WHERE feature IS NULL
  AND (description ILIKE '%rag%report%' OR metadata::text ILIKE '%rag%');

-- RAG ingestion
UPDATE token_transactions
SET feature = 'rag_ingestion'
WHERE feature IS NULL
  AND (description ILIKE '%ingest%' OR metadata::text ILIKE '%ingest%');

-- Soil sample analysis
UPDATE token_transactions
SET feature = 'soil_sample_analysis'
WHERE feature IS NULL
  AND (description ILIKE '%soil%sample%' OR metadata::text ILIKE '%soil%');

-- Default chat for known LLM providers
UPDATE token_transactions
SET feature = 'xylo_chat'
WHERE feature IS NULL
  AND transaction_type = 'deduction'
  AND provider IN ('openai', 'anthropic', 'google');

-- Everything else deductions
UPDATE token_transactions
SET feature = 'unknown'
WHERE feature IS NULL
  AND transaction_type = 'deduction';
```

### Step 7. Update all 9 deduction call sites to pass `feature`

Each caller of `checkAndDeductTokens()` or `deductTokens()` needs to pass the feature tag:

| File | Call sites | Feature value |
|------|-----------|---------------|
| `llmService.ts` | 4 sites | `xylo_chat` |
| `rag.ts` | 2 sites | `rag_report` / `rag_ingestion` |
| `contextService.ts` | 2 sites | `context_query` |
| `soilSamples.ts` | 1 site | `soil_sample_analysis` |

Update `deductTokens()` and `logTokenTransaction()` signatures to accept and store `feature`.

### Step 8. Create `payment_failures` table

New migration:

```sql
CREATE TABLE payment_failures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  failure_type VARCHAR(30) NOT NULL, -- 'auto_recharge', 'checkout', 'subscription_renewal'
  stripe_error_code VARCHAR(100),
  stripe_error_message TEXT,
  amount_cents INTEGER,
  currency VARCHAR(3) DEFAULT 'usd',
  payment_method_id VARCHAR(100),
  retry_count INTEGER DEFAULT 0,
  resolved_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payment_failures_user ON payment_failures(user_id, created_at);
ALTER TABLE payment_failures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own failures" ON payment_failures FOR SELECT USING (auth.uid() = user_id);
```

### Step 9. Drop legacy `user_credits` table

```sql
DROP TABLE IF EXISTS user_credits;
```

Not referenced by any backend code — superseded by `tokens` table since July 2025.

---

## Phase 2 — Wire Auto-Recharge + Failure Tracking

### Step 10. Wire `triggerAutoRecharge()` into deduction flow

In `checkAndDeductTokens()` (tokenService.ts ~L580), after successful deduction:

```typescript
// Fire-and-forget: check auto-recharge threshold
const tokenRow = await getTokenSettings(userId);
if (tokenRow.auto_recharge_enabled && newBalance < tokenRow.auto_recharge_threshold) {
  void triggerAutoRecharge(userId, newBalance).catch((err) => {
    logger.error('Auto-recharge fire-and-forget failed', { userId, error: err.message });
  });
}
```

Non-blocking — does not delay the AI response. Failures are logged to `payment_failures` table (Step 11).

### Step 11. Add failure logging to auto-recharge

Update `triggerAutoRecharge()` in `autoRechargeService.ts` to write to `payment_failures` table on Stripe PaymentIntent failure:

```typescript
// On PaymentIntent failure:
await supabase.from('payment_failures').insert({
  user_id: userId,
  failure_type: 'auto_recharge',
  stripe_error_code: error.code,
  stripe_error_message: error.message,
  amount_cents: bundleConfig.priceInCents,
  payment_method_id: paymentMethodId,
  metadata: { bundle_id: bundleId, balance_at_trigger: currentBalance }
});
```

---

## Phase 3 — New Analytics Endpoints

### Step 12. `GET /tokens/spend-delta`

Server-side equivalent of the frontend's `computeWeeklySpendDelta()`.

```sql
SELECT DATE(created_at) AS day, SUM(ABS(amount)) AS tokens
FROM token_transactions
WHERE user_id = $1
  AND transaction_type = 'deduction'
  AND created_at > NOW() - INTERVAL '14 days'
GROUP BY DATE(created_at)
```

Response: `{ this_week_tokens, this_week_usd, last_week_tokens, last_week_usd, delta_pct, trend: 'up'|'down'|'flat' }`

### Step 13. `GET /tokens/cost-drivers`

Server-side equivalent of `computeTopCostDrivers()`. Two SQL aggregations:

```sql
-- By model/provider
SELECT provider, model, SUM(ABS(amount)) AS tokens, COUNT(*) AS calls
FROM token_transactions
WHERE user_id = $1 AND transaction_type = 'deduction' AND created_at > NOW() - INTERVAL $2
GROUP BY provider, model
ORDER BY tokens DESC LIMIT 5;

-- By feature
SELECT feature, SUM(ABS(amount)) AS tokens, COUNT(*) AS calls
FROM token_transactions
WHERE user_id = $1 AND transaction_type = 'deduction' AND created_at > NOW() - INTERVAL $2
GROUP BY feature
ORDER BY tokens DESC LIMIT 5;
```

Accept `?days=30` query param. Response: `{ by_model: [...], by_feature: [...], period_days }`

### Step 14. `GET /tokens/transactions-grouped`

Server-categorized transactions with subtotals. Uses the new `feature` column to group instead of client-side string matching. Supports filters via `?category=analysis,ai_usage`. Returns pre-grouped data matching the frontend's `GroupedTransactions` structure.

### Step 15. `GET /tokens/billing-period-summary`

New endpoint aligned to subscription billing periods:

```sql
SELECT current_period_start, current_period_end
FROM subscriptions
WHERE user_id = $1 AND status = 'active'
ORDER BY created_at DESC LIMIT 1;
```

Then aggregate token_transactions within that window. Response:

```json
{
  "period_start": "2026-02-01T00:00:00Z",
  "period_end": "2026-03-01T00:00:00Z",
  "total_spent_tokens": 12450,
  "total_spent_usd": 6.23,
  "days_remaining": 1,
  "daily_average_tokens": 445,
  "projected_period_total_usd": 6.45,
  "top_feature": "xylo_chat",
  "transaction_count": 87
}
```

---

## Phase 4 — Real-Time Balance (SSE)

### Step 16. Add SSE endpoint `GET /tokens/balance/stream`

```typescript
router.get('/balance/stream', authenticateToken, (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  const userId = req.user.id;
  const onBalance = (data: { banked_tokens: number }) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  balanceEventBus.on(`balance:${userId}`, onBalance);

  // Heartbeat
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 30_000);

  // Send current balance immediately
  getTokenBalance(userId).then((b) => onBalance({ banked_tokens: b.banked_tokens }));

  req.on('close', () => {
    balanceEventBus.off(`balance:${userId}`, onBalance);
    clearInterval(heartbeat);
  });
});
```

### Step 17. Emit balance events from token operations

Add a `balanceEventBus` (Node.js EventEmitter) to `tokenService.ts`:

```typescript
import { EventEmitter } from 'events';
export const balanceEventBus = new EventEmitter();
balanceEventBus.setMaxListeners(1000); // support many concurrent users
```

After `deductTokens()` and `addTokens()`:

```typescript
balanceEventBus.emit(`balance:${userId}`, { banked_tokens: newBalance, timestamp: Date.now() });
```

Frontend subscribes via `EventSource` on the billing page — replaces manual "Refresh Summary" button with live updates.

---

## Phase 5 — Email Notifications

### Step 18. Set up notification service

Create `src/services/notificationService.ts`:

- Use Resend SDK (simple, modern, generous free tier: 3k emails/month)
- Template-based emails:
  - `low_balance_warning` — balance below 20% of last purchase
  - `auto_recharge_success` — tokens replenished automatically
  - `auto_recharge_failed` — payment failed, action needed
  - `purchase_receipt` — manual token purchase confirmed
  - `subscription_change` — plan upgraded/downgraded/canceled
- Each template maps to a function: `sendLowBalanceEmail(userId, balance, threshold)` etc.
- Cooldown tracking: max 1 `low_balance_warning` per 24h per user (use `metadata` JSONB on a `notification_log` table or in-memory cache)

### Step 19. Wire notification triggers

| Trigger point | Email template | Condition |
|--------------|---------------|-----------|
| After `triggerAutoRecharge()` succeeds | `auto_recharge_success` | Always |
| After `triggerAutoRecharge()` fails | `auto_recharge_failed` | Always |
| After `addTokens()` from webhook | `purchase_receipt` | `transaction_type = 'purchase' \| 'bundle_purchase'` |
| After `deductTokens()` | `low_balance_warning` | Balance < 20% of last purchase size, max 1/24h |
| After subscription webhook events | `subscription_change` | Status change to canceled, upgraded, or downgraded |

---

## Phase 6 — Pricing Consolidation

### Step 20. Single source of truth for package→price mappings

Three redundant locations exist:

1. `TOKEN_PACKAGES` in `config/pricing.ts`
2. `PLAN_CONFIG` in `tokenRoutes.ts` L87-L107
3. `packageMapping` in `tokenRoutes.ts` L134-L143

**Action:** Remove `PLAN_CONFIG` and `packageMapping` from `tokenRoutes.ts`. Import from `config/pricing.ts` and derive mappings programmatically:

```typescript
import { TOKEN_PACKAGES } from '../config/pricing';

const packageMapping = Object.fromEntries(
  TOKEN_PACKAGES.map((pkg) => [pkg.id, pkg.stripePriceId])
);
```

### Step 21. Move `FALLBACK_PRICING` to `ai_model_pricing` seed

The hardcoded fallback in `dynamicPricingService.ts` should be a database seed migration ensuring `ai_model_pricing` always has baseline data. The in-memory fallback can stay as a safety net but the DB should be the canonical source.

```sql
INSERT INTO ai_model_pricing (model_id, provider, model_name, text_tokens, image_tokens, is_active)
VALUES
  ('gpt-4o-mini', 'openai', 'GPT-4o Mini', 2, 4, true),
  ('gpt-4o', 'openai', 'GPT-4o', 5, 10, true),
  ('claude-3-5-haiku-latest', 'anthropic', 'Claude 3.5 Haiku', 3, 6, true),
  ('claude-sonnet-4-20250514', 'anthropic', 'Claude Sonnet 4', 8, 15, true),
  ('claude-opus-4-20250514', 'anthropic', 'Claude Opus 4', 15, 25, true)
ON CONFLICT (model_id) DO NOTHING;
```

---

## Phase 7 — Test Coverage

### Step 22. Unit tests for `tokenService.ts`

New file: `tests/unit/tokenService.test.ts`

- Mock Supabase client
- Test: `deductTokens()` correctly decrements `tokens.banked_tokens`
- Test: `addTokens()` correctly increments (after RPC fix)
- Test: `getTokenBalance()` returns correct totals
- Test: `reconcileCost()` refunds overcharge, ignores undercharge within tolerance
- Test: `checkAndDeductTokens()` fires auto-recharge when below threshold
- Test: `logTokenTransaction()` persists all fields including `feature`

### Step 23. Unit tests for `autoRechargeService.ts`

- Test: eligibility checks (no Stripe customer → ineligible, free plan → ineligible)
- Test: monthly limit enforcement
- Test: successful recharge creates PaymentIntent and adds tokens
- Test: failed recharge logs to `payment_failures`

### Step 24. Integration tests for Stripe webhook handler

New file: `tests/integration/stripeWebhook.test.ts`

- Mock Stripe signature verification
- Test: `checkout.session.completed` with bundle purchase → tokens added, bundle_analytics recorded
- Test: `customer.subscription.deleted` → profile downgraded to free
- Test: `invoice.paid` → subscription state refreshed
- Test: idempotency — duplicate webhook doesn't double-credit

### Step 25. Fix/update existing skipped tests

- Update `with_real_price.test.ts` — references deprecated `profiles.ai_credits_banked` column
- Convert manual tests to CI-runnable with mocks

---

## Verification Checklist

- [ ] **Migration safety**: Run all new migrations against a Supabase staging branch. Verify `add_banked_tokens` RPC now targets `tokens` table. Verify `feature` column exists and backfill is correct.
- [ ] **Balance integrity**: Purchase tokens via Stripe test mode → verify `tokens.banked_tokens` updates correctly → deduct → verify balance decrements → verify auto-recharge fires at threshold.
- [ ] **API endpoints**: `curl` each new endpoint with auth token, verify response shape matches frontend types.
- [ ] **SSE**: Open `/tokens/balance/stream` in browser, trigger a deduction from another tab, verify live update arrives.
- [ ] **Payment failures**: Simulate Stripe PaymentIntent failure (use `pm_card_declined` test card) → verify row in `payment_failures` table + email sent.
- [ ] **Test suite**: `npm test` passes with all new unit/integration tests.
- [ ] **Build**: `npm run build` on both frontend and backend succeeds.

---

## Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Auto-recharge trigger | Fire-and-forget after deduction | Non-blocking; user already passed balance check for current request; failures logged to `payment_failures` table |
| RPC vs direct update | Replace RPC with direct `UPDATE tokens` | Matches `deductTokens()` pattern; eliminates RPC as single point of failure |
| Email provider | Resend | Simple SDK, modern, 3k/month free tier |
| Real-time transport | SSE over WebSocket | Simpler, unidirectional, works through proxies, sufficient for balance updates |
| Legacy cleanup | Drop `user_credits` table; keep monthly allowance code commented | `user_credits` unused since July 2025; monthly allowance may be re-enabled for enterprise |

---

## Implementation Order

```
Phase 0 (Steps 1–4)  →  Critical bugs, ship immediately
Phase 1 (Steps 5–9)  →  Schema changes, feature column + backfill
Phase 2 (Steps 10–11) → Auto-recharge wiring + failure tracking
Phase 3 (Steps 12–15) → New analytics endpoints
Phase 4 (Steps 16–17) → SSE real-time balance
Phase 5 (Steps 18–19) → Email notifications
Phase 6 (Steps 20–21) → Pricing consolidation
Phase 7 (Steps 22–25) → Test coverage
```

Each phase is independently deployable. Phase 0 is urgent — ship before anything else.
