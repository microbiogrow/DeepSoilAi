# DSAI Open-Source Conversion: Audit, Strategy & Roadmap

> **Date:** 2026-07-25
> **Status:** Phase 0 — Pre-Flight
> **Recommendation:** DO NOT open-source yet. Adopt "Open Core" targeting Q1-Q2 2027.

---

## Executive Summary

DSAI is not ready for open source. The codebase contains live production secrets, founder PII, and proprietary algorithms that form the core competitive moat. A phased "Open Core" strategy — following the GitLab/Supabase/Sentry model — is the optimal path to revenue.

**Key recommendation:** Get to paying customers ($1K+ MRR) first, lock down IP, sanitize the codebase, then open the platform framework while keeping the monetization layer proprietary.

---

## 1. Codebase Inventory

| Component | Path | Role |
| --- | --- | --- |
| **Backend API** | `DSAI_backend/src/` | Express API (port 8000), Stripe, tokens, auth — 55 route modules + 43 services |
| **Frontend Web** | `DSAI_frontend/src/` | Next.js App Router (port 3000), shadcn/ui, Xylo chat proxy |
| **Xylo AI Service** | `MBG_xylo/src/` | Express (port 8100), LLM streaming, RAG, MCP tools — ~1,400 lines |
| **Desktop App** | `DeepSoilAI/desktop/` | Electron + Vite, camera, device fingerprint, cloud sync — ~2,700 lines |
| **Mobile App** | `DeepSoilAI/mobile/` | Expo Router / React Native |
| **UI Library** | `DeepSoilAI/packages/ui/` | Shared design tokens, Button, Input, Modal, ThemeProvider |
| **Database** | `DeepSoilAI/supabase/migrations/` | 115+ migration files — complete schema + RLS policies |
| **CI/CD** | `.github/workflows/` | GHCR builds, SSH deploys, smoke tests |
| **Docs** | `DeepSoilAI/documentation/` | ~45 docs — architecture, deployment, audit reports |

---

## 2. Critical Blockers: What Must Be Sanitized

### 🔴 SEVERITY 1 — Live Production Secrets in Source Code

| Issue | Files | Count |
| --- | --- | --- |
| **Live Stripe Price IDs** | `DSAI_backend/src/config/pricing.ts`, `MBG_xylo/src/config/pricing.ts`, `DSAI_frontend/src/config/bundle-packages.ts`, test files | 10+ IDs |
| **GHCR image paths** | `docker-compose.prod.yml`, `docker-compose.staging.yml`, CI workflows | All services |
| **Supabase project URLs** | `supabaseClient.ts` (backend + xylo), docs, test files | ~10 files |
| **INTERNAL_SERVICE_KEY** | `MBG_xylo/src/lib/tokenClient.ts` | Shared secret |

**Fix:** Move ALL to `.env.example` templates. ~2-3 days across ~15 files.

### 🔴 SEVERITY 1 — Founder PII in Source

| Data | Locations |
| --- | --- |
| "James Alfred Schmidt" | 52+ files (legal/, patent/, trademarks/, docs, .github) |
| "5 Timber Drive, Caldwell, NJ 07006" | filing-day-checklist, patent docs |
| "201.247.5058" | filing-day-checklist, ip-documentation agent |
| `code@mbgai.io` | ~20 files (legal, trademarks, docs, agents) |

**Fix:** Redact from non-legal files. `.gitignore` legal/, trademarks/, patent/ from public repos.

### 🟠 SEVERITY 2 — Infrastructure Exposure

| What's Exposed | Risk |
| --- | --- |
| Docker internal topology (service names, ports, network aliases) | Attack surface mapping |
| CI/CD SSH deployment references | Infrastructure targeting |
| All Supabase RLS policies (115 migration files) | Attacker knows exact auth model |
| Watchtower auto-update labels | Deployment automation visible |

---

## 3. Proprietary Core IP — The "Crown Jewels"

### 🏆 Tier 1: Compost Turn Logic

**File:** `DSAI_backend/src/lib/compostTurnLogic.ts` (~300+ lines)

This is the single most valuable algorithm. It encodes BioBalanced™ certification rules:
- Temperature threshold curves ($131°F$–$180°F$ ranges)
- Continuous duration-at-temperature with turn-event-aware backtracking
- 6 action decisions (`TURN_NOW`, `PUNCH_CHIMNEYS`, `WAIT`, `CONSIDER_RECOMPOSTING`, `MONITOR_CLOSELY`)
- Organic certification parameters ($\geq 5$ turns in 15 days)

**Decision: KEEP CLOSED** — This IS the competitive moat. Better protected as a trade secret than a patent.

### 🏆 Tier 2: Pricing & Monetization Engine

- `DSAI_backend/src/config/pricing.ts` — Plans, limits, Stripe IDs, token packages
- `DSAI_frontend/src/config/bundle-packages.ts` — Bundle math and discount structures
- `DSAI_backend/src/services/dynamicPricingService.ts` — LLM cost computation
- `DSAI_backend/src/services/autoRechargeService.ts` — Auto-recharge logic
- `DSAI_backend/src/routes/stripe/checkoutRoutes.ts` — Checkout with anti-abuse

**Decision: KEEP CLOSED** — Exposes entire monetization strategy and fraud vectors.

### 🏆 Tier 3: Xylo Evolution System

**File:** `DSAI_backend/src/config/evolution.ts`

Gamification level progression (Nascent Orb → Insight Engine, 6 levels). Low risk, brand-defining.

**Decision: CAN OPEN** — Gamification is common; specific names build brand recognition.

### 🏆 Tier 4: Device Fingerprinting

**File:** `DeepSoilAI/desktop/src/main/device-fingerprint.ts`

SHA-256 hash of hardware characteristics for anti-trial-abuse.

**Decision: KEEP CLOSED** — Public algorithm enables bypass.

---

## 4. Patent & Legal Landscape

| Asset | Status | Open Source Risk |
| --- | --- | --- |
| **4 Provisional Patents** (StagePilot, Compostobot, XyloDrone, Platform) | Filed — priority dates established | ✅ Low. Public disclosure after filing is protected under AIA (1-year grace). |
| **5 Trademark Applications** | Prepared, filing in progress | ✅ Low. Trademarks protect branding regardless of license. |
| **Copyright Registrations** | Prepared | ✅ Not affected. |
| **BioBalanced™** | Trademark in application | Brand protected. Algorithm behind it = trade secret concern. |

**Key decision:** Compost turn logic & BioBalanced™ algorithm are better as **trade secrets** (never expire, no disclosure) than patents (20-year term, full public disclosure required).

---

## 5. Security Vulnerabilities Exposed If Open Sourced

| Vulnerability | Severity | Impact |
| --- | --- | --- |
| INTERNAL_SERVICE_KEY — if weak/default, inter-service auth breaks | HIGH | Anyone can call internal endpoints |
| RLS policies visible (115 migrations) — attacker studies for gaps | MEDIUM | Probing surface exposed |
| Stripe webhook endpoint + signature verification logic visible | MEDIUM | Easier webhook forgery |
| Token deduction logic — exact cost computation exposed | LOW | Gaming theoretically possible |
| Desktop auto-updater — update server and verification visible | MEDIUM | Supply chain attack vector |

---

## 6. Revenue Strategy Comparison

### Full Open Source (MIT/Apache 2.0)

- ✅ Maximum community trust and contributions
- ❌ Competitors host their own instance, strip paywalls
- ❌ Token system becomes trivially bypassable
- ❌ BioBalanced™ algorithm enters public domain
- ❌ Revenue limited to hosting/managed services only

### Closed Source (Current)

- ✅ Full monetization control
- ✅ BioBalanced™ stays secret
- ❌ Slower community growth
- ❌ No community contributions
- ❌ Harder to build trust in ag-tech (transparency matters)

### Open Core (Hybrid) — ✅ RECOMMENDED

- ✅ Core platform open → trust, community, contributions
- ✅ Proprietary modules closed → monetization protected
- ✅ Follows GitLab ($14B), Supabase ($2B), Sentry ($3B) model
- ❌ More complex repo management (public/private split)
- ❌ Need clear boundary definition between open/closed

---

## 7. Phased Implementation Roadmap

### Phase 0: Pre-Flight (NOW — Q3 2026)

- [ ] File 4 non-provisional patents (deadline: ~March 2027)
- [ ] Decide patent vs. trade secret for compost turn logic → **recommend trade secret**
- [ ] Patent hardware/device inventions (StagePilot microscope controller, XyloDrone)
- [ ] Register all 5 trademarks
- [ ] Establish revenue baseline: target $1K MRR minimum
- [ ] Choose open-source license → **AGPLv3 recommended** (prevents SaaS strip-mining)

### Phase 1: Sanitization (4-6 weeks)

- [ ] Strip ALL secrets from source → `.env.example` templates
- [ ] Move Stripe price IDs, GHCR paths, Supabase URLs to env vars
- [ ] Add pre-commit hooks to scan for secrets (e.g., `detect-secrets` or `gitleaks`)
- [ ] Redact founder PII from all non-legal files
- [ ] Add to `.gitignore`: `legal/`, `trademarks/`, `*/patent/`, `Gemini/`
- [ ] Create public-facing Docker Compose (no internal hostnames)
- [ ] Split config files: extract proprietary pricing into private package

### Phase 2: Repo Architecture (2-3 weeks)

Restructure into clean monorepo:

```
dsai-platform/                    ← PUBLIC repo (AGPLv3)
├── packages/
│   ├── ui/                       ← OPEN: shared components
│   ├── core/                     ← OPEN: platform framework
│   └── xylo-core/                ← OPEN: Xylo chat framework
├── apps/
│   ├── web/                      ← OPEN: frontend (without payment pages)
│   └── mobile/                   ← OPEN: React Native app
├── docs/                         ← OPEN: public documentation
└── LICENSE                       ← AGPLv3

dsai-enterprise/                  ← PRIVATE repo (commercial license)
├── packages/
│   ├── pricing-engine/           ← CLOSED: Stripe, plans, tokens
│   ├── compost-engine/           ← CLOSED: compostTurnLogic, BioBalanced™
│   ├── compliance/               ← CLOSED: enterprise compliance
│   └── desktop/                  ← CLOSED: Electron app
└── LICENSE                       ← Commercial
```

### Phase 3: Open Source Launch (Q1-Q2 2027)

- [ ] Launch with: README, CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md
- [ ] Publish with clean git history (squash to remove leaked secrets)
- [ ] Announce on: Hacker News, ag-tech communities, Reddit (r/composting, r/Soil)
- [ ] Set up GitHub Discussions for community
- [ ] Create public roadmap / issue tracker

### Phase 4: Monetization (Ongoing)

| Revenue Stream | Open or Closed? |
| --- | --- |
| SaaS subscriptions (Beginner, GroPro, Enterprise) | Closed — standard SaaS |
| Token packs / pay-per-use AI | Closed — Stripe integration |
| BioBalanced™ certification API | Closed — trade secret moat |
| Enterprise compliance dashboard | Closed — premium feature |
| White-label hosting | Closed — managed service |
| Desktop app (Electron) | Open core, closed build/distribution |
| Mobile app | Open source |
| Community support / training | Open — builds trust |

---

## 8. Readiness Scorecard

| Criterion | Score | Notes |
| --- | --- | --- |
| **Codebase readiness** | 3/10 | Live secrets in source, PII scattered, no license file |
| **IP protection** | 6/10 | Patents filed (provisional), trademarks in progress |
| **Revenue model** | 7/10 | Clear SaaS + tokens + enterprise model defined |
| **Competitive moat** | 8/10 | BioBalanced™ + compost turn logic = genuine domain expertise |
| **Community demand** | Unknown | No public presence to gauge demand yet |
| **Open source benefit** | 5/10 | Ag-tech transparency matters; core value is algorithm, not framework |

**Overall: 5.8/10 — NOT READY**

---

## 9. Quick Wins (Can Do Now, Low Risk)

These can be done immediately without any open-source decision:

1. **Add `.gitignore` entries** for `legal/`, `trademarks/`, `*/patent/`, `Gemini/` across all sub-projects
2. **Create `.env.example` templates** for all 4 projects (backend, frontend, xylo, desktop)
3. **Add `detect-secrets` or `gitleaks` pre-commit hook** to prevent future secret leaks
4. **Redact PII from documentation files** (replace with `[REDACTED]` or generic contact)
5. **Add a `SECURITY.md`** with responsible disclosure policy

---

> This document is a living plan. Update as each phase completes.
