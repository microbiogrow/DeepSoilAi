# Copyright Registration Package — DeepSoilAI Integrated Platform

**Document Type:** Copyright Registration Preparation
**Assignee / Claimant:** Micro Bio Grow LLC
**Author / Creator:** James Alfred Schmidt
**Date of Preparation:** March 12, 2026
**Confidential — Attorney-Client Privileged — Work Product**

---

## Section 1 — Registration Strategy Overview

The DeepSoilAI platform is a multi-component software system with substantial original authorship. This package organizes the platform's copyrightable works for group registration with the US Copyright Office.

**Recommended Filing Form:** eCO Group Registration (Literary Works) — "Computer Programs" category
**Recommended Group Strategy:** Register works in 2–3 groups to maintain statutory damages eligibility per work
**Estimated Filing Fee:** $65 per group registration (online eCO filing)

**Priority:** Register BEFORE public launch or any public software distribution to preserve statutory damages eligibility under 17 U.S.C. § 412.

**Note on Component vs. Platform Registration:**
- The companion copyright packages for Compostobot (`Compostobot/legal/copyright-registration-package.md`) and XyloDrone (`XyloDrone/legal/copyright-registration-package.md`) cover their respective component firmware and hardware design documentation.
- The StagePilot copyright package (`StagePilot/legal/copyright-registration-package.md`) covers the StagePilot desktop module and hardware design files.
- **This package covers the platform-level source code** shared across the entire system: backend API, frontend web application, database schema, mobile application, and AI orchestration modules not specific to any single component.

---

## Section 2 — Author and Claimant Information

**Author:** James Alfred Schmidt
5 Timber Drive, Caldwell, NJ 07006
USA

**Claimant (Transferee):**
Micro Bio Grow LLC
5 Timber Drive, Caldwell, NJ 07006
New Jersey Limited Liability Company

**Transfer Statement:** The author is the owner of all exclusive rights. Micro Bio Grow LLC is the assignee by written agreement with sole member / author James Alfred Schmidt.

**Nature of Authorship:** Computer programs, text, database schema, and documentation.

**Year of Creation:** 2024–2026

**Publication Status:** Unpublished (registration before publication recommended)

---

## Section 3 — Works Included: Group A — Backend Platform Services

| # | Work Title | File Path (Representative) | Nature of Work |
|---|-----------|---------------------------|----------------|
| 1 | DeepSoilAI Backend API — Express Server and Route Configuration | `DSAI_backend/src/app.ts`, `index.ts` | Computer program — Node.js/Express server with all route registration |
| 2 | Xylo AI Agent Orchestration Module | `DSAI_backend/src/routes/xylo.ts`, `DSAI_backend/src/services/xyloService.ts` | Computer program — Xylo agent routing, evolution system, token cap enforcement, MCP integration |
| 3 | BioBalanced Compliance Rule Engine | `DSAI_backend/src/lib/compostTurnLogic.ts` | Computer program — Compliance state machine, temperature/turn thresholds, recommendation logic |
| 4 | Compost Pile Management Service | `DSAI_backend/src/routes/compost*.ts`, `DSAI_backend/src/services/compost*.ts` | Computer program — End-to-end pile record management |
| 5 | Enterprise Compliance Service and Routes | `DSAI_backend/src/services/complianceService.ts`, `DSAI_backend/src/routes/enterpriseComplianceRoutes.ts` | Computer program — Compliance event tracking, alert subscription, multi-producer oversight |
| 6 | Sample Analysis and B:F Ratio Service | `DSAI_backend/src/services/analysisDataService.ts` | Computer program — Organism count aggregation, B:F ratio classification logic |
| 7 | Plant Successional Qualification Engine | `DSAI_backend/src/services/qualificationService.ts` (or equivalent) | Computer program — B:F to successional stage mapping, qualification determination logic |
| 8 | Authentication and Session Management | `DSAI_backend/src/middleware/auth*.ts` | Computer program — JWT auth, session handling, Supabase auth integration |
| 9 | Stripe Billing and Token System | `DSAI_backend/src/routes/billing*.ts`, `DSAI_backend/src/services/billing*.ts` | Computer program — Stripe subscription management, token allocation, auto-recharge |

---

## Section 4 — Works Included: Group B — Frontend and Mobile Applications

| # | Work Title | File Path (Representative) | Nature of Work |
|---|-----------|---------------------------|----------------|
| 1 | DeepSoilAI Web Application (Next.js) | `DSAI_Frontend/src/app/**`, `DSAI_Frontend/src/components/**` | Computer program — Complete Next.js web application including all pages, components, and client-side logic |
| 2 | Enterprise Compliance Dashboard | `DSAI_Frontend/src/app/enterprise/compliance/page.tsx` and related components | Computer program — Multi-producer compliance monitoring UI |
| 3 | Stripe Billing Integration and Plan Configuration | `DSAI_Frontend/src/lib/stripePlanConfig.ts`, `DSAI_Frontend/src/lib/api/tokens.ts` | Computer program — Tier definitions, token balance API client, subscription management UI |
| 4 | B:F Ratio Display and Qualification UI | `DSAI_Frontend/src/**` (analysis result components) | Computer program — B:F ratio visualization, successional qualification display |
| 5 | Xylo Chat Interface | `DSAI_Frontend/src/app/xylo/**` or equivalent | Computer program — Xylo AI agent chat UI with image upload and response rendering |
| 6 | DeepSoilAI Mobile Application (React Native) | `DeepSoilAI/mobile/` or `DeepSoilAI/mobile-v2/` | Computer program — iOS and Android mobile app: compost monitoring, notifications, Xylo chat, field access |
| 7 | Sample Type System and Type Definitions | `DSAI_Frontend/src/lib/types.ts` (SampleType, SAMPLE_TYPE_DISPLAY_MAP) | Computer program — Shared platform type definitions including liquid amendment sample types |

---

## Section 5 — Works Included: Group C — Database Schema and Platform Documentation

| # | Work Title | File Path | Nature of Work |
|---|-----------|-----------|----------------|
| 1 | DeepSoilAI Platform Database Schema — Baseline Migration | `DeepSoilAI/supabase/migrations/20250612102800_baseline.sql` | Computer program / literary work — Full relational schema defining all platform entities |
| 2 | Generic Samples Schema Migration (Liquid Amendment Types) | `DeepSoilAI/supabase/migrations/20250613180136_expand_soil_samples_to_generic_samples.sql` | Computer program — Introduces compost_tea_brew and compost_extract sample types |
| 3 | Enterprise Compliance Tables Migration | `DeepSoilAI/supabase/migrations/202603020002_create_enterprise_compliance_tables.sql` | Computer program — compliance_events, alert_subscriptions, device_tokens, notification_deliveries |
| 4 | Equipment Catalog Migration (Compost Tea category) | `DeepSoilAI/supabase/migrations/20260301120200_seed_equipment_catalog.sql` | Computer program — Catalogs compost tea and extract equipment with brewers/pumps subcategory |
| 5 | Compost Production Guidelines — Bacterial Food vs. Fungal Food | `DSAI_backend/docs/features/CompostProductionGuidelines.md` | Literary work — Proprietary C:N ratio classification and biological categorization guide |
| 6 | Xylo and MCP Architecture Documentation | `DSAI_backend/docs/features/AboutMCP.md` | Literary work — Technical documentation of MCP orchestration architecture |
| 7 | DeepSoilAI Platform Provisional Patent Application Package | `DeepSoilAI/platform/patent/technical-description.md`, `invention-disclosure-statement.md`, `figures-descriptions.md`, `prior-art-summary.md` | Literary work — Technical disclosure documents (already protected under attorney-client privilege; copyright registration adds additional layer) |

---

## Section 6 — Recommended Registration Groups and Fees

| Group | Works Included | Form | Fee | Priority |
|-------|---------------|------|-----|----------|
| A | Backend platform services (items 1–9 in Section 3) | eCO Literary Works — Group | $65 | HIGHEST — core proprietary engine |
| B | Frontend and mobile applications (items 1–7 in Section 4) | eCO Literary Works — Group | $65 | HIGH — user-facing platform |
| C | Database schema and documentation (items 1–7 in Section 5) | eCO Literary Works — Group | $65 | MEDIUM — schema is protectable; documentation adds breadth |
| **Total** | **23 works across 3 groups** | | **$195** | |

**Budget Note:** If total budget is constrained, Groups A and B together provide the most meaningful protection (proprietary business logic, AI orchestration engine, compliance services). Group C can be filed at a later date; database schemas receive broad copyright protection but are less likely to be the subject of direct infringement disputes.

---

## Section 7 — Deposit Requirements

**For Group A and Group B (Computer Programs):**
The Copyright Office accepts code deposits in the following formats:
- First 25 pages + last 25 pages of source code per work (standard deposit for unpublished works);
- OR complete source code files on physical media or via uploaded ZIP;
- The deposit does not need to include the entire codebase — "identifying portions" per 37 C.F.R. § 202.20.

**Recommended Deposit Preparation:**
1. Export a ZIP archive of the representative source files listed above;
2. Remove any API keys, database credentials, or secrets from the deposit copy (common practice);
3. Label each file with the corresponding work title from Sections 3–5.

**For Group C (Database Schema and Documentation):**
Submit the .sql files and .md files as-is. These are text files and do not require special preparation.

---

## Section 8 — Open Questions for Attorney Review

1. **AI-Assisted Authorship:** Portions of the platform codebase may have been developed with AI coding assistance (GitHub Copilot, Claude, etc.). The Copyright Office's March 2023 guidance requires disclosure of AI-generated content and limits protection to human-authored portions. Please advise on disclosure requirements and documentation strategy.

2. **Database Schema Copyright:** Confirm whether the SQL migration files asserting original selection and arrangement of field names, constraints, and relationships are protectable as literary works or computer programs under current Copyright Office practice.

3. **Group Registration Timing vs. Patent Filing:** Recommend whether copyright group registration should precede, follow simultaneously with, or follow the provisional patent filing.

4. **Foreign Registration Equivalents:** Note that Rwanda (DSAI Africa Ltd subsidiary jurisdiction) is a member of the Berne Convention, so US copyright registration provides international protection automatically. No separate Rwandan registration is required. Please confirm.

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — March 12, 2026*
