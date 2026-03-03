# Enterprise Compliance Plan — DeepSoil AI

## What's Done ✅

**Phase 1 — Enterprise Marketing & Pricing**
- Repositioned Enterprise tier copy across `frontendv4/src/lib/stripePlanConfig.ts`, `frontendv4/src/config/pricing.ts`, `deepsoilbackendv4/src/config/pricing.ts`
- Rebuilt pricing page: 3-card standard tiers + full-width Enterprise compliance card with contact form
- Added enterprise feature flag stubs in `frontendv4/src/lib/subscription-limits.ts`
- Fixed boolean limit regression in `deepsoilbackendv4/src/middleware/enforceLimits.ts`

**Phase 2 — Sales + Enterprise Navigation Scaffolding**
- Contact-sales backend endpoint + `sales_leads` DB migration
- `EnterpriseGuard` component, enterprise app section (`/enterprise`, `/enterprise/compliance`, `/enterprise/labs`, `/enterprise/users`)
- Enterprise sidebar nav entry, lab page quick-link

**Phase 3 — Compliance Backend + Dashboard**
- Compliance domain schema migration (4 tables: events, alert subscriptions, device tokens, deliveries)
- `requireEnterprise` middleware
- `complianceService.ts` — rule evaluation (sample gaps, temp gaps, aerobic risk), event create/dedupe/resolve
- `complianceNotificationPipeline.ts` — Resend email, Twilio SMS, push webhook, delivery audit
- Full compliance REST API mounted at `/api/enterprise/compliance`
- Interactive compliance dashboard at `/enterprise/compliance`

**Phase 4 — Auto-Trigger on Direct Writes**
- `complianceAutoTriggerService.ts` — throttled, enterprise-only, fire-and-forget
- Wired into `deepsoilbackendv4/src/routes/soilSamples.ts` POST create
- Wired into `deepsoilbackendv4/src/routes/temperatureRoutes.ts` POST create

**Phase 4.1 — Auto-Trigger on Sync Ingestion**
- Wired into `deepsoilbackendv4/src/routes/sync.ts`: sample create/update via `/sync/changes`, `/sync/claim-sample`, `/sync/link-sample`

---

## What's Left 📋

**Environment / Infrastructure**
- [ ] Run the 2 new Supabase migrations in each environment (staging + prod)
- [ ] Set `TWILIO_*` env vars in production for SMS channel to activate
- [ ] Set push webhook URL env var if push notifications are needed

**Deployment**
- [ ] CI/CD currently only deploys on `docker-compose.prod.yml` changes (per `.github/workflows/deploy-compose.yml`) — may want a workflow that also triggers on backend/frontend image rebuilds
- [ ] Confirm GHCR images are rebuilt with the new compliance code

**Product completeness (optional backlog)**
- [ ] Enterprise user management page (`/enterprise/users`) — currently scaffolded but not fully built out
- [ ] Enterprise labs management page (`/enterprise/labs`) — scaffold only
- [ ] Compliance alert preference UI (backend routes exist, frontend not yet wired)
- [ ] Push device token registration UI (backend routes exist, no frontend yet)
- [ ] Stripe Enterprise checkout flow / custom quote workflow (currently ends at contact form)
