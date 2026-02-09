# DeepSoilAI Payments: Flow + Stripe Dashboard Checklist

This doc summarizes the payment flow and the exact, non-technical steps to verify Stripe is set up correctly.

## Payment Flow (High Level)
- Frontend initiates purchases via internal backend only.
  - Subscriptions and token packs call backend `POST /api/stripe/customer` → `POST /api/stripe/checkout/session`.
- Stripe Checkout redirects back to app on success/cancel.
- Backend webhook processes events to update Supabase (profiles, subscriptions, tokens).
- Frontend success pages read from Supabase for balances and status (no direct webhook processing on frontend).

## Architecture Notes (Operational)
- Backend-only Stripe: All Stripe SDK calls run on the backend. Frontend APIs proxy to backend and never call Stripe directly.
- Admin cancel endpoint: `POST /api/admin/subscriptions/cancel` supports `userId`, `email`, or `stripeSubscriptionId` with `behavior` = `immediate | period_end` and optional `forceDowngrade`.
- Migrations applied: Supabase schema migrations added to `supabase/migrations` for columns/indexes, backfills, profile normalization, token reconciliation, and deprecated column drop.
  - Apply order: 0001 → 0002 → 0003 → 0004; run 0006 (drop deprecated `profiles.stripe_subscription_id`) after code cleanup.
- Known cleanup item: Frontend route `src/app/api/tokens/purchase-success-details/route.ts` still uses Stripe SDK; proxy this to backend or compute from DB (tokens ledger + session metadata) to fully remove frontend Stripe usage.
- Success criteria: Stripe webhook deliveries show 2xx; Supabase reflects correct `profiles.plan_id`, `subscriptions.status`, and token balances; admin cancel updates state consistently.

## Required Environment
- Backend:
  - `STRIPE_SECRET_KEY`: Your live or test secret key.
  - `STRIPE_WEBHOOK_SECRET`: Secret from the Stripe webhook endpoint.
- Frontend:
  - `INTERNAL_BACKEND_API_URL`: Internal URL that points to backend (e.g., http://backend:3001 or http://localhost:3001).
  - `NEXT_PUBLIC_BASE_URL` or `NEXT_PUBLIC_SITE_URL`: Base URL for redirects (e.g., https://deepsoil.ai).

## Stripe Dashboard Setup (Easy Steps)
1. Create Products + Prices
   - Ensure subscription and token pack price IDs match code:
     - Subscription `monthlyPriceId` / `annualPriceId` in STRIPE_PLAN_CONFIG.
     - Token packs in `TOKEN_PACKAGES` with `priceId`.
   - If a price changes, update its ID in code and redeploy.

2. Webhook
   - Navigate: Developers → Webhooks → Add endpoint.
   - Endpoint URL: `https://<backend-domain>/api/stripe/webhook`.
   - Events to send:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - (Optional) `invoice.payment_succeeded` for subscription invoicing.
   - Copy `Signing secret` → set `STRIPE_WEBHOOK_SECRET` on backend.

### Standard vs Restricted API Key (Live)
- Recommendation: Use a new Live **Standard Secret Key** for the backend. Our server touches multiple Stripe resources (Customers, Checkout Sessions, Subscriptions, Invoices, Billing Portal), and restricted keys often cause 403s unless carefully scoped.
- If you must use a **Restricted Key**, grant at minimum:
  - Customers: Read + Write
  - Checkout Sessions: Read + Write
  - Subscriptions: Read (Write not typically required)
  - Invoices: Read
  - Billing Portal Sessions: Write
  - Prices & Products: Read (if any retrieval is needed)
  - Payment Intents: Read (events reference intents; some flows inspect them)
- Webhook signing secret is separate and not tied to the API key type.
- Key rotation steps:
  1) Create the new key in Stripe (Live).
  2) Update backend secrets: `STRIPE_SECRET_KEY` (GitHub repo secrets + production `.env`).
  3) Redeploy backend and verify `/api/health` then a real or test checkout.
  4) Revoke the old key only after confirming end‑to‑end.

## Repo Secrets Map (Who holds what)
- DeepSoilAi (monorepo): Actions secrets for CI/CD and smoke
  - `STRIPE_SECRET_KEY` (Live or Test) — backend smoke and deploy workflows
  - `STRIPE_WEBHOOK_SECRET` (optional for workflows; production runtime uses server `.env`)
- deepsoilbackendv4 (polyrepo, if workflows are used there): same as above
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (only if you run backend workflows in this repo)
- frontendv4: frontend-only public key
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — used by frontend client; not needed in backend/parent repos
- Production runtime: set in server `.env` via docker-compose
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — drive real payments and webhook verification

## Webhook Delivery: Quick Debug Checklist
1) Endpoint is correct
   - In Stripe → Developers → Webhooks, endpoint must be `https://<prod-domain>/api/stripe/webhook`.
   - Events: ensure at least
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_succeeded` (subscription renewals)
     - `invoice.paid` (optional, if used)
2) Delivery logs
   - Open the endpoint in Stripe and review “Recent event deliveries”; look for 2xx.
   - If 4xx/5xx: click through to the response body; note any `Webhook Error:` message.
3) Server-side signature verification
   - Our backend uses raw body before JSON parse (see server mount order) and verifies `stripe-signature` using the endpoint’s signing secret.
   - If you see `Webhook signature verification failed`, confirm the exact signing secret in server `.env` matches Stripe.
4) Network reachability
   - From a terminal, verify the endpoint responds (headers only):
     ```bash
     curl -I https://<prod-domain>/api/stripe/webhook
     ```
     You should get a reachable status (typically 200/405 for HEAD). 401/403 indicates a proxy or auth issue.
5) Container logs during delivery
   - Tail logs while sending a test event from Stripe:
     ```bash
     ssh deepsoil-prod
     sudo /usr/libexec/docker/cli-plugins/docker-compose logs -f backend-prod
     ```
   - Look for `[Stripe]` or `Webhook Error` lines.
6) Test event
   - In Stripe → Webhooks → endpoint → “Send test event”; confirm a 2xx and that the event appears in logs.

## Live Subscription Price IDs
- Update production price IDs in [deepsoilbackendv4/src/config/pricing.ts](deepsoilbackendv4/src/config/pricing.ts) for:
  - `beginner.stripePriceIds.monthly/yearly`
  - `gropro.stripePriceIds.monthly/yearly` (and `pro` alias)
- Ensure these match Stripe Live prices exactly before enabling real sales.

3. Test Mode Validation
   - Toggle Stripe into Test mode.
   - Use a test user account in the app.
   - Purchase a subscription:
     - Confirm redirect works and session completes.
     - Check Supabase:
       - `profiles`: `stripe_customer_id` present.
       - `subscriptions`: row created/updated correctly.
   - Purchase a token pack:
     - Confirm redirect and session completion.
     - Check Supabase:
       - Token balance increased appropriately (banked/total_available).
     - Confirm any token transaction logs (if enabled).

4. Remove Frontend Webhooks
   - Ensure no webhook handler exists on frontend.
   - Only backend webhook processes events.

5. Billing Portal (Optional)
   - If using Stripe Billing Portal, configure in Dashboard: Settings → Billing → Portal.
   - Link creation should be via backend endpoint or proxied frontend API that calls backend.

## Troubleshooting
- Redirect URL issues:
  - Backend uses unified base URL fallbacks. Verify `NEXT_PUBLIC_BASE_URL`/`NEXT_PUBLIC_SITE_URL` is correctly set.
- Duplicate processing:
  - Confirm only one webhook endpoint exists and points to backend.
- Price ID mismatches:
  - Verify price IDs in code match Stripe Dashboard (test vs live).
- Auth errors when creating sessions:
  - Frontend must forward the Supabase JWT to backend (our middleware and server utils handle this).

## What You Need To Do (Non-Tech)
- In Stripe: Add products/prices → add webhook to backend → set live/test keys as appropriate.
- If anything fails, verify the 4 items: price IDs, webhook secret, base URL envs, and that only the backend webhook is active.
