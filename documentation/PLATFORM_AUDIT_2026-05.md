# DeepSoil AI — Platform Audit & Product Overview

**Audit date:** May 28, 2026
**Scope:** All repos under `/opt/dev/repos/DSAI` — `DSAI_backend`, `DSAI_Frontend`, `DSAI_desktop`, `DeepSoilAI/` (product umbrella), `MBG_xylo/`.
**Purpose:** A single source-of-truth describing what we have actually built, so we can market it, document it, and plan from a clear baseline.

---

## 1. Executive Summary

DeepSoil AI (operating under **Micro Bio Grow LLC / MBG**) is a multi-product **agricultural intelligence platform** built around four pillars:

1. **Compost management** — the flagship domain: recipes, piles, turn logging, C:N safety, anaerobic detection, sampling, and lab analysis.
2. **Garden & soil management** — beds, plantings, plant species, biosystems/guilds, and soil samples.
3. **Xylo AI assistant** — a context-aware conversational agent (Anthropic + MCP + RAG) that grounds answers in the user's own farm/compost data and a curated knowledge base.
4. **Token-based monetization** — Stripe-driven subscriptions, banked tokens, auto-recharge, and per-feature metering.

The platform ships across **web (Next.js)**, **mobile (React Native / Expo)**, and **desktop (Electron + USB microscope)** — all backed by a shared **Express + Supabase** API gateway and a Dockerized deployment stack (dev / staging / prod).

In parallel, the company maintains a set of **hardware/IP product lines** (Compostobot, StagePilot, XyloDrone) that currently exist as legal/patent design containers, ready for build-out.

---

## 2. Brand & Product Map

| Brand / Product       | Type             | Status                  | Where it lives                              |
| --------------------- | ---------------- | ----------------------- | ------------------------------------------- |
| **DeepSoil AI**       | Web SaaS         | Production              | `DSAI_Frontend/` + `DSAI_backend/`          |
| **Xylo**              | AI assistant     | Production (streaming, MCP, RAG live) | `DSAI_backend/src/services/xylo*`, `MBG_xylo/` |
| **DeepSoil Mobile**   | iOS / Android    | ~95% complete           | `DeepSoilAI/mobile/`                        |
| **DeepSoil Mobile v2**| iOS / Android    | Early scaffold          | `DeepSoilAI/mobile-v2/`                     |
| **DeepSoil Lab (Desktop)** | Electron + USB microscope | Phases 1–3 complete, Phase 4 in progress | `DSAI_desktop/`                |
| **Compostobot**       | Hardware product | IP / design stage       | `DeepSoilAI/Compostobot/`                   |
| **StagePilot**        | Hardware product | IP / design stage       | `DeepSoilAI/StagePilot/`                    |
| **XyloDrone**         | Hardware product | IP / design stage       | `DeepSoilAI/XyloDrone/`                     |
| **DSAI Africa Ltd**   | Regional entity  | Documentation only      | `DeepSoilAI/documentation/DSAI_Africa_Ltd/` |
| **MBG (parent LLC)**  | Umbrella brand   | Active                  | Cross-cutting (legal, trademarks, IP)       |

---

## 3. DeepSoil AI Web Platform

### 3.1 Backend — [`DSAI_backend`](DSAI_backend/)

**Role:** Centralized API Gateway. All clients (web, mobile, desktop) route through this service; no direct DB access from clients.

**Stack:** Node.js 20 · Express · TypeScript · Supabase (Postgres + RLS) · Stripe · Anthropic SDK · Zod · Multer · Sharp · `jose`.

**Route surface (45+ route modules, 33+ services):**

| Domain                | Routes / Services                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| Auth & users          | `authenticateToken`, `refreshTokenMiddleware`, `userRoutes`, `userActivitiesRoutes`, `userEventsRoutes` |
| Compost piles         | `pileRoutes`, `recipeRoutes`, `cookbookRoutes`, `compostTurnPolicyService`, `compostSweepScheduler`, `pileSamplingService` |
| Sensors               | `temperatureRoutes`, `moistureRoutes`, `goveeRoutes` (IoT)                                         |
| Plants & garden       | `plantSetRoutes`, `plantingRoutes`, `plantSpeciesRoutes`, `gardenBedRoutes`                        |
| Soil & lab            | `soilSamplesRoutes`, `soilCompactionRoutes`, `analysisRoutes`                                      |
| Tokens & billing      | `tokenRoutes`, `stripeRoutes`, `bundleRoutes`, `tokenService`, `autoRechargeService`, `dynamicPricingService` |
| Xylo AI               | `xyloRoutes`, `xyloSettingsRoutes`, `xyloReportsRoutes`, `mcp.ts`, `xyloContextService`, `xyloRetrievalService`, `xyloKnowledgeTool` |
| RAG knowledge base    | `rag.ts` — PDF / DOCX / CSV ingestion + semantic search                                            |
| LLM / web             | `llmRoutes`, `webSearchRoutes`                                                                     |
| Admin & compliance    | `adminRoutes`, `adminSubscriptionsRoutes`, `adminEquipmentRoutes`, `enterpriseComplianceRoutes`, `complianceNotificationPipeline` |
| Media & storage       | `mediaRoutes`, `media.ts`, `storage.ts`, `mediaUsageService`                                       |
| Calendar / slides     | `calendarRoutes`, `slidesRoutes`, `framesRoutes`                                                   |
| Sync & integrations   | `sync.ts`, `monitor.ts`, `cflp.ts`                                                                 |

**Key subsystems:**

- **Token / billing engine** — banked vs monthly allowance, monthly reset, auto-recharge, spend caps, per-feature metering.
- **Compost domain logic** — stage transitions, turn policy (with free-tier lock), C:N safety validation, anaerobic detection / recompost trigger, sampling lifecycle.
- **Xylo context engine** — builds a per-user farm context, dispatches MCP tools (web search, knowledge search, compost recommendations), streams Anthropic responses.
- **Compliance pipeline** — enterprise auto-triggers, audit logging, web push notifications.
- **Multi-tenant context** — `tenantContextService` for workspace isolation.

**Deployment:** Multi-stage Dockerfile (Alpine Node 20 + `vips-dev` for Sharp), `docker-compose.{yml,staging.yml,prod.yml}`, failproof start mode (`npm run start:failproof`).

### 3.2 Frontend — [`DSAI_Frontend`](DSAI_Frontend/)

**Stack:** Next.js 14.2 (App Router) · TypeScript · Tailwind · Radix / shadcn · TanStack Table · React Hook Form + Zod · Recharts · Leaflet · Supabase SSR · Stripe.js.

**Page surface:**

| Route                | What it does                                                       |
| -------------------- | ------------------------------------------------------------------ |
| `/`                  | Marketing homepage                                                 |
| `/login`, `/signup`  | Supabase-backed auth                                               |
| `/dashboard`         | Main user dashboard                                                |
| `/compost`           | Pile management — temp/moisture charts, turn history, C:N, stages |
| `/recipes`           | Compost recipe editor with ingredient balancing                    |
| `/garden`, `/beds`   | Garden beds (dimensions, soil type, plantings) with map view       |
| `/plants`            | Plant species & variety database                                   |
| `/plantings`         | Planting records (qty, dates, performance)                         |
| `/samples`           | Lab samples & analysis records                                     |
| `/biosystems`        | Ecosystem / guild management                                       |
| `/billing`, `/pricing` | Stripe checkout, subscriptions, token credits                    |
| `/account-overview`  | User account & settings                                            |
| `/xylo`              | Context-aware AI chat (knows current pile / bed / plant / planting)|
| `/knowledge`         | RAG knowledge base browser                                         |
| `/reports`           | Analytics & reporting                                              |
| `/consultant`        | Consultant features                                                |
| `/admin`             | Admin panel                                                        |

**API proxy:** Local Next.js routes (`/api/auth`, `/api/xylo`, `/api/stripe`, `/api/rag`, `/api/tokens`, `/api/secure`) selectively forward to `INTERNAL_BACKEND_API_URL` via `makeSecureApiRequest` / `constructApiUrl`.

**Deployment:** Docker (Node 20-alpine, multi-stage), port 3000.

---

## 4. Mobile

### 4.1 [`DeepSoilAI/mobile`](DeepSoilAI/mobile/) — production app

React Native + Expo SDK 53. **~95% complete, production-ready.** Full feature parity with web for the core flows: AI soil analysis, compost management, Xylo assistant, plantings, samples, offline mode, iOS + Android.

### 4.2 [`DeepSoilAI/mobile-v2`](DeepSoilAI/mobile-v2/) — next-gen rewrite

Bare Expo project, early scaffolding. Intended as the next-generation mobile client.

---

## 5. Desktop — DeepSoil Lab

[`DSAI_desktop`](DSAI_desktop/) — Electron 26 + React 18 + TypeScript + Tailwind + SQLite (local) + Vite + electron-builder.

**Hardware integration:** Native C++ addon wrapping the **ToupCam SDK** for an **OMAX USB 3.0 microscope** — live preview at **3328×2548 (8.5 MP) / 10 FPS / sub-100 ms latency**.

**Feature set (Phases 1–3 complete, Phase 4 in progress):**

- Live camera streaming with optimized 800×600 preview downscale.
- Sample creation with GPS coordinates.
- **Slide / Frame model** — up to 25 frames per slide; alphanumeric grid navigation (A1–E5) with multi-depth focal imaging.
- Automatic file-naming convention, configurable secondary storage location.
- Cloud sync architecture (see `SLIDE_MEDIA_CLOUD_SYNC_ARCHITECTURE.md`, `CLOUD_DESKTOP_LAB_SYNC_REPORT.md`).

**Platforms:** macOS (production-ready, x64 + arm64 DMG). Windows (NSIS .exe) and Linux (AppImage) build pipelines ready.

---

## 6. Xylo AI

Xylo is the connective tissue across all clients.

- **Model:** Anthropic (with Ollama fallback / self-hosted path — see `DEPLOY_OLLAMA_PRODUCTION_RUNBOOK.md`, `OLLAMA_SETUP_AND_MODEL_SELECTION.md`).
- **Transport:** SSE streaming with non-stream fallback.
- **Grounding:**
  - **RAG** — pgvector over ingested PDFs, DOCX, CSVs in [DSAI_backend/src/routes/rag.ts](DSAI_backend/src/routes/rag.ts).
  - **MCP tools** — web search, knowledge search, compost recommendations.
  - **Farm context** — per-user state (active pile, bed, planting, sampling) injected into every turn.
- **Gamification** — knowledge points, avatar progression, level-up (`xyloService.ts`).
- **Container:** [`MBG_xylo/`](MBG_xylo/) — standalone Dockerized Xylo service used in production.

---

## 7. Hardware / IP Product Lines (Pre-Build)

These currently live as **patent / trademark / design containers** under [`DeepSoilAI/`](DeepSoilAI/). No production code yet.

| Product         | Concept                                                   |
| --------------- | --------------------------------------------------------- |
| **Compostobot** | Automated composting IoT device (turning, sensing, dosing). |
| **StagePilot**  | Agricultural staging / field management hardware tool.    |
| **XyloDrone**   | Drone-based field & canopy monitoring platform.           |

IP filings, trademark work, and budgets for these are tracked under the `IP_TM_Patents` workstream and [`DeepSoilAI/legal/`](DeepSoilAI/legal/) + [`DeepSoilAI/trademarks/`](DeepSoilAI/trademarks/).

---

## 8. Shared Infrastructure

- **Database:** Supabase (Postgres + RLS + pgvector). Schemas, migrations, and policies in [`DeepSoilAI/supabase/`](DeepSoilAI/supabase/). Runbook: [SUPABASE_MIGRATIONS_RUNBOOK.md](DeepSoilAI/documentation/SUPABASE_MIGRATIONS_RUNBOOK.md).
- **Payments:** Stripe — checkout, subscriptions, webhooks, auto-recharge. Reference: [STRIPE_PAYMENT_FLOW_AND_DASHBOARD_CHECKLIST.md](DeepSoilAI/documentation/STRIPE_PAYMENT_FLOW_AND_DASHBOARD_CHECKLIST.md).
- **CI/CD:** GitHub Actions, multi-environment Docker Compose (dev / staging / prod). See [DEPLOYMENT_CICD.md](DeepSoilAI/documentation/DEPLOYMENT_CICD.md), [STAGING_ENVIRONMENT_CHECKLIST.md](DeepSoilAI/documentation/STAGING_ENVIRONMENT_CHECKLIST.md).
- **Shared UI package:** [`DeepSoilAI/packages/ui`](DeepSoilAI/packages/) — components reused across clients.
- **Documentation hub:** [`DeepSoilAI/documentation/`](DeepSoilAI/documentation/) — 40+ runbooks, status reports, and feature specs.

---

## 9. What We Offer — Plain-Language Summary

> **DeepSoil AI is a complete operating system for regenerative growers and composters.** It combines a web app, mobile apps, and a microscope-equipped desktop lab into one Supabase-backed platform — all wrapped around **Xylo**, an AI assistant that actually knows your farm.
>
> Growers use it to design and run compost recipes (with built-in C:N and anaerobic safety checks), log turns and sensor readings, manage garden beds and plantings, take and analyze soil samples (including microscope imaging), and ask Xylo grounded questions about their own operation. Enterprise users get compliance workflows, admin tooling, and tenant isolation. Everything runs on a metered **token economy** with Stripe-backed subscriptions and auto-recharge.
>
> Around the software, the company holds an IP portfolio for three hardware product lines (**Compostobot**, **StagePilot**, **XyloDrone**) that extend the platform into automated composting, field staging, and aerial monitoring.

---

## 10. Gaps & Recommended Next Documentation

1. **Public product one-pagers** per client (Web, Mobile, Lab, Xylo) for marketing / sales.
2. **Pricing & token economics doc** consolidating `Pricing_Models.md` + Stripe checklist into a single customer-facing page.
3. **Hardware roadmap doc** for Compostobot / StagePilot / XyloDrone summarizing IP status and build dependencies.
4. **Architecture diagram** showing API Gateway → Supabase / Stripe / Anthropic / MCP / Govee.
5. **Mobile-v2 scope doc** — what changes vs. v1 and migration plan.
