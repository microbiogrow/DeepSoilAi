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

---

## Certification Workflow Concept — Multi-Step Process Compliance Engine

### Background
The platform already has `compostTurnLogic.ts` with `ORGANIC_CERT.MIN_TURNS_FOR_BIOBALANCED = 3` and the compliance event infrastructure. What needs to be formalized and built is the **sequential step-gating logic** that ties process data inputs (turns, temperatures) to biology sample eligibility and ultimately to certification issuance.

### Core Concept
Certification is not just a check at the end — it is earned step-by-step through verified process compliance. A material batch cannot be submitted for biology sampling unless the platform has confirmed that the prior production steps were completed correctly.

### Step-by-Step Workflow (Compost / Windrow Example)

```
[Step 1] — User creates Compost Pile/Windrow record in platform
           ↓
[Step 2] — User logs temperature readings (min 3 readings per session)
           Platform tracks against BioBalanced temp thresholds:
           131°F for 72h (min) | 150°F for 48h | 160-170°F for 24h
           ↓
[Step 3] — User logs a qualifying Turn
           Platform validates: were temperature / time criteria met before this turn?
           If not → turn is recorded but does NOT count as a qualifying turn
           If yes → turn is marked as qualifying
           ↓
[Step 3 repeats] — Minimum 3 qualifying turns required (MIN_TURNS_FOR_BIOBALANCED = 3)
           Platform tracks turn count and cumulative temperature-time compliance
           ↓
[Step 4] — Once minimum qualifying turns AND cumulative temp/time thresholds are met:
           → Platform marks production run as "Process Compliant"
           → Batch/windrow is now ELIGIBLE for sample submission
           → User is notified they can now take and submit a sample
           ↓
[Step 5] — User collects biology sample from the compliant material
           Sample is submitted to lab; linked to the production run record
           ↓
[Step 6] — AI image analysis evaluates sample:
           Bacteria biomass, fungal presence, organism ratios
           Results compared against BioBalanced biology thresholds (built-in)
           Results also compared against any configured RAB / government thresholds
           ↓
[Step 7a] — If MBG BioBalanced thresholds met:
            → MBG BioBalanced Certification issued for this batch
            → Certificate record created with full production + sample audit trail
           ↓
[Step 7b] — If RAB-configured thresholds also met:
            → RAB National Certification issued for this batch
            → Certificate is exportable for government program enrollment,
              subsidy eligibility, and market access documentation
```

### Key Rules to Enforce in Code
- A sample submission linked to a production run should be **blocked or flagged** if the run has not yet reached "Process Compliant" status
- A "qualifying turn" requires: (a) the turn was logged, AND (b) the temperature log immediately preceding the turn shows the required temp was held for the required duration
- The production run status should auto-update when qualifying turn count reaches the minimum threshold — this triggers the "eligible for sampling" notification
- Both certification types (BioBalanced and RAB) should be stored as separate records but share the same underlying production + sample evidence
- All status transitions (process compliant, sample submitted, certified, failed) should generate compliance events via the existing `complianceService.ts`

### Certification Types to Support

| Certification | Issued By | Threshold Source | Who Controls Thresholds |
|---|---|---|---|
| MBG BioBalanced | MBG / DeepSoilAI | Built into platform | MBG — not configurable by clients |
| RAB National | Rwanda Agricultural Board | Configured in platform by RAB admin | RAB enterprise admin |
| East African Organic (EAOS) | EAC body | Configurable | Enterprise admin — future tier |
| GlobalG.A.P. | FoodPlus GmbH | Configurable | Enterprise admin — future tier |
| Carbon/Climate (Verra VCS) | Verra | Configurable | Enterprise admin — future tier |

### Recommended Additional Certifications (Future Roadmap)
- **East African Organic Standard (EAOS)** — official EAC-recognized organic standard; aligns with Rwanda's Vision 2050 agricultural modernization goals and opens EAC export market access
- **GlobalG.A.P.** — internationally recognized Good Agricultural Practices standard; required by many export buyers (EU supermarkets, food processors); significant for Rwandan export agriculture
- **Verra VCS / Gold Standard (Carbon)** — soil carbon sequestration verification; Rwanda is actively pursuing carbon market participation; DeepSoilAI biology data could directly feed carbon baseline and monitoring verification
- **Regenerative Organic Certified (ROC)** — premium market tier above USDA Organic; growing global demand; positions Rwanda produce for premium international buyers
- **ISO 11269 / ISO 10381** — international soil quality and sampling standards; relevant for lab credibility when enterprise clients need internationally recognized methodology validation
