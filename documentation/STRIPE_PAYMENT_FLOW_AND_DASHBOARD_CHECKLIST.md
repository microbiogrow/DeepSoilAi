# DeepSoilAI Payments: Flow + Stripe Dashboard Checklist

This doc summarizes the payment flow and the exact, non-technical steps to verify Stripe is set up correctly.

## Payment Flow (High Level)
- Frontend initiates purchases via internal backend only.
  - Subscriptions and token packs call backend `POST /api/stripe/customer` → `POST /api/stripe/checkout/session`.
- Stripe Checkout redirects back to app on success/cancel.
- Backend webhook processes events to update Supabase (profiles, subscriptions, tokens).
- Frontend success pages read from Supabase for balances and status (no direct webhook processing on frontend).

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
