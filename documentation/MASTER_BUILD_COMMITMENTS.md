# DeepSoilAI — Master Build Commitments & Technical Roadmap

**Owner:** James Alfred Schmidt — Micro Bio Grow LLC  
**Entity:** MicroBioGrow Ubuzima Ltd (Rwanda operating subsidiary)  
**Last Updated:** 2026-05-11  
**Document Ref:** MBG-DSAI-BUILD-001  
**Status:** Active — primary master todo for all technical and regulatory build obligations

---

## Purpose

This document is the single authoritative master list of every technical build commitment, regulatory obligation, and IP filing task that MBG/MBG Ubuzima has committed to — whether through the RICA Market Authorisation application, the Aqua-Matrix Partner Agreement, patent disclosures, or internal IP revenue architecture planning.

Cross-referenced sources:
- **RICA MA** → `documentation/DSAI_Africa_Ltd/plan-ricaMarketAuthorisation.prompt.md`
- **ONS §6** → `DSAI_backend/Operational_Next_Steps.md` §6.1–6.5
- **Platform Patent** → `DeepSoilAI/platform/patent/technical-description.md`
- **Feature Spec: Anaerobic** → `documentation/FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md`
- **Feature Spec: C:N** → `documentation/FEATURE_RECIPE_CN_SAFETY_VALIDATION.md`
- **IP Budget** → `DeepSoilAI/legal/ip-budget.md`
- **Partner Agreement** → `documentation/DSAI_Africa_Ltd/plan-ricaMarketAuthorisation.prompt.md` Annexure G

---

## Workstream Index

| # | Workstream | Priority | Hard Deadline |
|---|---|---|---|
| A | PII & Data Architecture | **CRITICAL — Hard Precondition** | Before any Rwandan farmer enrollment |
| B | Regulatory Alert Infrastructure | **HIGH — Farmer Enrollment Committed** | Before any Rwandan farmer enrollment |
| C | Platform Feature Engineering | **HIGH — Farmer Enrollment Committed** | Before any Rwandan farmer enrollment |
| D | IP-Protected Revenue Features | Medium | No fixed deadline — revenue-enabling |
| E | IP Filings | **HIGH** | P-1/P-2/P-3 tomorrow; TM/C ongoing |
| F | Partner & RICA Milestone Obligations | **HIGH — Contractual** | Ongoing from 2026-05-11 |
| G | Derivative Product Data Governance | HIGH | Before any derivative product release |

---

## Workstream A — PII / Data Architecture

**Governance:** Rwanda Law No. 058/2021 on the Protection of Personal Data and Privacy  
**MBG Ubuzima role:** Data Controller for all personal data collected from Rwandan farmers  
**Commitment source:** RICA MA §7.2 (Data Governance and Localisation commitment)

These items are **hard preconditions**. We have explicitly stated to RICA that we will not enroll a single Rwandan farmer until both are operational. They cannot be deferred.

### A.1 Layer 2 Pseudonymization Pipeline

> **Status:** Design complete — implementation in progress  
> **Commit:** Hard precondition before any Rwandan farmer enrollment (RICA MA §4.0, §7.2)  
> **Also required by:** ONS §6.2 — enforced as API-gateway precondition before any record enters Living Soil Map aggregation  
> **Platform patent ref:** §5.16

- [ ] Complete implementation of identifier-stripping pipeline (farmer name, National ID, mobile number stripped before any cross-border processing occurs)
- [ ] Enforce pipeline as API-gateway precondition — no record may enter the aggregation layer without passing through the pseudonymization step
- [ ] GPS coordinate coarsening/perturbation layer — applied to all outputs distributed to third parties (see also Workstream G)
- [ ] Write and validate audit log entry for each pseudonymization event
- [ ] Integration-test: confirm no direct identifiers pass the API gateway under any error or bypass condition
- [ ] Write Annexure C technical documentation describing the pseudonymization pipeline architecture (for RICA/RAB on-request delivery — see §F.1)

### A.2 Rwanda-Resident Production Hosting for Personal Data

> **Status:** In Procurement — provider not yet selected  
> **Commit:** Hard precondition before any Rwandan farmer enrollment (RICA MA §4.0, §7.2)

- [ ] Evaluate Rwanda-resident cloud/data-centre providers (AWS af-south-1 Johannesburg is closest; confirm whether "Rwanda-resident" per Law 058/2021 requires in-country or EAC-zone hosting; obtain legal confirmation)
- [ ] Select provider and stand up Rwanda-resident environment for personal data fields (farmer names, National IDs, contact details, location PII)
- [ ] Architect split-storage model: PII fields on Rwanda-resident infrastructure; soil science data, AI analysis outputs, biological records on US cloud infrastructure
- [ ] Document data flow architecture showing the split clearly (this becomes Annexure C)
- [ ] Deploy and validate Rwanda-resident environment before first Rwandan farmer is created in the platform

### A.3 MBG Ubuzima Data Controller Designation

> **Status:** Entity registered — platform-level implementation pending  
> **Commit:** RICA MA §7.2; Rwanda Law No. 058/2021

- [ ] Confirm MBG Ubuzima Ltd (RDB Reg. No. REG-2026-559208) is the designated Data Controller in the platform's privacy policy and data processing agreements
- [ ] Draft or confirm Data Processing Agreement between MBG Ubuzima Ltd and Micro Bio Grow LLC (US entity performing AI processing) — governs cross-border transfer of de-identified data
- [ ] Draft Rwanda Law 058/2021 Data Protection Compliance Statement (becomes Annexure D — available on RICA request)
- [ ] Confirm user-facing privacy notice for Rwandan farmers discloses: Data Controller identity, data categories collected, storage locations, cross-border processing purposes, and rights under Law 058/2021

---

## Workstream B — Regulatory Alert Infrastructure

**Commitment source:** RICA MA §4.0 (Ready by Farmer Enrollment items)  
**These are firm engineering commitments made to RICA in writing.** Failure to deliver before farmer enrollment means we are in breach of the RICA application representations (RICA MA Formal Attestation clause 6).

### B.1 Threshold Alerts → Enterprise / Regulator Compliance Dashboards

> **Status:** User-level alerts complete — enterprise/regulator routing in progress  
> **Commit:** RICA MA §4.0

- [ ] Wire threshold breach events to enterprise-tier compliance dashboard notification feed
- [ ] Wire threshold breach events to regulator-facing dashboard notification feed (separate routing from operator/producer)
- [ ] Confirm alert payload includes: pile/sample/field ID, threshold value, measured value, timestamp, GPS reference, responsible operator, recommended action
- [ ] Test regulator alert routing end-to-end under simulated breach conditions

### B.2 SMS and Mobile Push Notifications

> **Status:** Code present — channel wiring in progress (shown as "coming soon" in UI)  
> **Commit:** RICA MA §4.0

- [ ] Complete push notification channel wiring for mobile (iOS + Android)
- [ ] Complete SMS channel integration (select provider — Twilio or Africa's Talking for EAC coverage)
- [ ] Define notification taxonomy: which events trigger push vs. SMS vs. email vs. regulator dashboard
- [ ] Test end-to-end: threshold breach → producer push notification + regulator dashboard alert
- [ ] Remove "coming soon" UI indicator when channel is live

### B.3 Regulator Dashboard

> **Status:** Functional draft in place — refinement to RICA/RAB requirements pending  
> **Commit:** RICA MA §4.0  
> **Process:** Refinement is part of Phase 1 / Phase 2 dialogue with RICA

- [ ] Document current functional draft state and open gaps
- [ ] Prepare demo-ready version for Phase 1 dialogue with RICA reviewers
- [ ] Capture RICA/RAB feedback on required views, data fields, and alert types (during Phase 2 evaluation)
- [ ] Implement RICA/RAB-specified refinements
- [ ] Validate: regulator can see all enrolled farms' compliance status, threshold breach history, and active pile restriction flags in their jurisdiction

### B.4 Regulator-Configurable Threshold UI

> **Status:** In active development — compost pile rules prioritised first  
> **Commit:** RICA MA §4.0

- [ ] Build regulator configuration UI: custom metric name, pass/fail values, remediation window (days), breach actions (alert / restrict / notify field team), notification routing
- [ ] **Phase 1 scope:** compost pile thresholds only
- [ ] **Phase 2 scope:** soil-sample and field-level threshold configuration
- [ ] Ensure thresholds are configurable without a code deploy (admin-adjustable at runtime)
- [ ] Note: C:N ratio WARN/BLOCK boundaries (see Workstream C, item C.1) must also be admin-configurable per this commitment

### B.5 Structured Compliance Report Templates

> **Status:** Templates being defined — full generation to be shipped before farmer enrollment  
> **Commit:** RICA MA §4.0

- [ ] Define template structure for: export verification report, subsidy disbursement eligibility report, donor M&E report (WFP / IFAD / USAID format), PSTA 5 progress reporting
- [ ] Implement report generation engine (query builder + PDF export + structured data export)
- [ ] Test report outputs against a sample Rwanda farmer dataset (synthetic data acceptable for pre-enrollment testing)
- [ ] Confirm report formats with RICA/RAB during Phase 1 dialogue so final output matches regulatory expectations

---

## Workstream C — Platform Feature Engineering (Farmer Enrollment Committed)

All items below are **"Ready by Farmer Enrollment"** commitments made in the RICA MA §4.0 maturity table. Each commitment was attested under RICA MA Formal Attestation clause 6. Detailed feature specifications exist for the items marked [SPEC EXISTS].

### C.1 Recipe Builder C:N Safety Validation Gate

> **Spec:** `documentation/FEATURE_RECIPE_CN_SAFETY_VALIDATION.md`  
> **Commit:** RICA MA §4.0, §4.1

- [ ] See full task list in `FEATURE_RECIPE_CN_SAFETY_VALIDATION.md`
- [ ] **Key engineering note:** thresholds must be admin-configurable (RICA/RAB may set regulatory values in Phase 2)
- [ ] James to confirm exact WARN/BLOCK boundaries before shipping

### C.2 Sample Pull Readiness Trigger

> **Spec:** `documentation/FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` Feature 1  
> **Commit:** RICA MA §4.0, §4.1

- [ ] See full task list in `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md`

### C.3 Soil Food Web Trophic Level Classification + Anaerobic Detection

> **Spec:** `documentation/FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` Feature 2  
> **Commit:** RICA MA §4.0

- [ ] See full task list in `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md`

### C.4 Pile Biological Restriction Status + Formal Clearance Workflow

> **Spec:** `documentation/FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` Feature 3  
> **Commit:** RICA MA §4.0

- [ ] See full task list in `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md`

### C.5 Recomposting Workflow (Restricted Material as New-Pile Feedstock)

> **Spec:** `documentation/FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` Feature 4  
> **Commit:** RICA MA §4.0

- [ ] See full task list in `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md`

### C.6 Compost Biological Succession Profile and Use-Case Matching

> **Status:** Organism-level data capture live — succession classification in active development  
> **Commit:** RICA MA §4.0

- [ ] Define succession spectrum schema: early successional (bacterially dominant) → late successional (fungally dominant) — with intermediate classifications
- [ ] Implement succession classification logic from existing organism observation data (fungi biomass + type, bacterial balance, protozoan indicators)
- [ ] Implement biological maturity flag on compost batch record
- [ ] Implement use-case matching: batch succession profile → recommended application type (vegetable/annual crops, perennial systems, orchard, forest-edge restoration)
- [ ] Surface succession profile and use-case recommendation in producer dashboard and lab report view

### C.7 Field-Area Biological Condition Geo-Tagging + Longitudinal History

> **Status:** GPS-tagged sampling and QR-tagged location records live — persistent condition flag in development  
> **Commit:** RICA MA §4.0

- [ ] Implement persistent biological condition flag on GPS-tagged field area record (triggered by: anaerobic finding, biologically depleted classification, or other threshold-defined condition)
- [ ] Flag persists across all subsequent samples pulled from the same QR-tagged location
- [ ] Build longitudinal biological history view: timeline of all samples + findings for a specific GPS-tagged area
- [ ] Confirm flag taxonomy with RICA/RAB during Phase 2 (what conditions trigger a flag; what evidence clears it)

### C.8 Field Remediation Plan Documentation

> **Status:** In active development  
> **Commit:** RICA MA §4.0

- [ ] Build structured remediation record: recommended actions (organic matter application, compost tea, compost incorporation, reseeding), attached to area record
- [ ] Track: what was recommended, what was applied, when, by whom
- [ ] Sequence follow-up sampling prompts against the remediation timeline
- [ ] Link remediation plan to the originating biological condition flag (closes the loop on clearance)

### C.9 Supplemental Field Data Collection (Compaction, Moisture, pH, Erosion)

> **Status:** In active development  
> **Commit:** RICA MA §4.0

- [ ] Implement data collection forms for: soil compaction readings, moisture assessments, pH, erosion observations
- [ ] All observations attached to the same GPS-tagged area record alongside biological sample results
- [ ] **Confirm with RICA/RAB during Phase 2** which specific physical measurement types to prioritise for their regulatory assessment purposes
- [ ] Ensure measurement fields are configurable (to accommodate RICA-specified additions)

### C.10 Above-Ground Plant Health and Pest Pressure Assessment

> **Status:** In active development  
> **Commit:** RICA MA §4.0

- [ ] Build structured above-ground observation form: crop stress indicators, visible disease signs, pest species and pressure level, drainage and structural land condition notes
- [ ] Link to the same GPS-tagged area record as the below-ground biological finding (unified area record presenting both layers)
- [ ] Surface both layers together in regulator review view
- [ ] Coordinate: when a below-ground anaerobic finding is triggered (C.4), automatically prompt above-ground assessment flag on the same area record

### C.11 In-Platform Educational Content

> **Status:** Content development underway  
> **Commit:** RICA MA §4.0

- [ ] Define content taxonomy: video guides, reference materials, production-context learning resources
- [ ] Develop content for BioBalanced core workflow (thermophilic cycle, C:N balance, biological verification, recomposting)
- [ ] Implement in-platform content delivery at point-of-decision (contextual — appears when producer is at the relevant step)
- [ ] Rwanda-specific content adaptations: local feedstock materials, agro-ecological context, language localisation requirements (Kinyarwanda)

### C.12 Community and Communications Layer

> **Status:** User infrastructure substantially in place  
> **Commit:** RICA MA §4.0

- [ ] Implement member-to-member messaging
- [ ] Implement working recipe sharing
- [ ] Implement implementation technique exchange across producer/cooperative network
- [ ] Define moderation and content governance rules
- [ ] Confirm channel-appropriate communication norms with Aqua-Matrix (field team uses this too)

### C.13 Integrated Video Consultation

> **Status:** Being configured as core AM field response channel  
> **Commit:** RICA MA §4.0

- [ ] Select and integrate video calling provider (in-platform, authenticated)
- [ ] Configure as primary Aqua-Matrix field agent → producer remote-support channel
- [ ] Define protocol: when video is appropriate vs. physical site visit (physical reserved for situations requiring on-ground assessment)
- [ ] Train Aqua-Matrix field team on the video consultation workflow

### C.14 Native Mobile Applications (iOS + Android)

> **Status:** iOS submitted to App Store — beta testing starting; Android to follow  
> **Commit:** RICA MA §4.0 (will be Live before farmer enrollment)

- [ ] Complete iOS App Store review and beta testing
- [ ] Build and submit Android app
- [ ] Validate: GPS-tagged sample collection workflow fully functional on mobile
- [ ] Validate: push notification receipt on both platforms (links to B.2)

### C.15 Multi-Laboratory Software (Beta → Live)

> **Status:** MVP Live — beta testing to begin alongside iOS review  
> **Commit:** RICA MA §4.0

- [ ] Complete beta testing of multi-lab sample intake, lab workflow, and chain-of-custody module
- [ ] Address beta findings and promote to Live status before farmer enrollment

---

## Workstream D — IP-Protected Revenue Features

**Source:** `DSAI_backend/Operational_Next_Steps.md` §6.1–6.5  
**Platform patent ref:** `DeepSoilAI/platform/patent/technical-description.md` §5.28–§5.31

These are not enrollment-blocking but are core to the commercial revenue architecture and must be tracked.

### D.1 Cryptographically Verifiable Compliance Certificate + Public Verification Endpoint

> **Patent ref:** Platform provisional §5.28, System Claim 11, FIG. 12  
> **Revenue model:** Premium certificate tier; institutional/export-market differentiation

- [ ] Design certificate signing key infrastructure (key generation, storage, rotation policy)
- [ ] Add hash/signature columns to compliance certificate table
- [ ] Implement deterministic hash computation over certificate fields
- [ ] Build public `/verify/cert/:certificate_id` endpoint (unauthenticated; returns verification result only)
- [ ] Generate QR code on certificate linking to `/verify/cert/:certificate_id`
- [ ] Publish signing public key for independent signature verification
- [ ] **Note:** Signing key infrastructure also serves §6.4 Carbon Credit Evidence Package attestation (D.4)

### D.2 Living Soil Map Pipeline (Aggregate Biological Health Mapping)

> **Patent ref:** Platform provisional §5.29, System Claim 12, FIG. 13  
> **Revenue model:** Annual data subscription $5K–$50K/year per government authority / donor / research institution  
> **Dependency:** Workstream A.1 (pseudonymization pipeline) must be complete first — this is an API-gateway precondition

- [ ] Complete and enforce §5.16 pseudonymization pipeline (Workstream A.1) as gateway precondition
- [ ] Design zone-level biological index schema (district/sector/watershed) with temporal time series
- [ ] Implement spatial aggregation service: observation → zone assignment → kriging/IDW interpolation → zone health index
- [ ] Implement temporal trend classification (RECOVERING / STABLE / DEGRADING)
- [ ] Build GeoJSON and GeoTIFF export pipeline for zone health index layers
- [ ] Build choropleth map renderer for web-based subscriber view
- [ ] Design Living Soil Map subscription entitlement model (separate from per-producer SaaS billing)
- [ ] Define minimum producer density threshold for zone index publication (privacy + data quality gate)
- [ ] Target first data partnership: Rwanda Agriculture Board (RICA context already established)

### D.3 Amendment Provenance Transfer Protocol

> **Patent ref:** Platform provisional §5.30, Method Claim 10  
> **Revenue model:** Transaction fee per provenance record; "DeepSoilAI Certified" market designation premium; enterprise buyer API subscription

- [ ] Define Amendment Provenance Record schema (batch_id, certificate_id + hash, biological summary, compliance summary, chain-of-custody, production date, amendment type, volume)
- [ ] Implement Provenance Record generation event on batch-sale status transition
- [ ] Build public-read `/provenance/:batch_id` endpoint (no auth; scoped to provenance summary)
- [ ] Build PDF Provenance Record rendition for physical delivery with amendment product
- [ ] Build `/api/provenance/:batch_id` REST endpoint (structured JSON for enterprise buyer ingestion)
- [ ] Implement batch-sale event in platform workflow (sale status, buyer reference, sale date)
- [ ] Design "DeepSoilAI Certified" market designation program (usage guidelines, display standards, verification link requirements)
- [ ] Determine transaction fee structure and implement Stripe billing event

### D.4 Soil Carbon Credit Evidence Package Export

> **Patent ref:** Platform provisional §5.31, Method Claim 11  
> **Revenue model:** Per-export fee ($250–$2,500); percentage of credits issued; annual registry infrastructure subscription  
> **⚠️ Action required:** Confirm with James Schmidt: (a) MBG as enrolled project developer receiving credits directly, or (b) MBG as evidence infrastructure provider charging per-export fee while producers/programmes receive credits

- [ ] **First:** Confirm carbon revenue model (direct participation vs. per-export fee) — do not build billing implementation until resolved
- [ ] Research registry submission field requirements: Verra VCS VM0042, Gold Standard, Nori Cropland Carbon Protocol, Regen Network
- [ ] Build methodology alignment library: Platform fields → each registry's submission fields
- [ ] Implement claim period + geographic scope query builder
- [ ] Build evidence assembly pipeline (production certs + application events + bio samples + compaction + chain-of-custody)
- [ ] Implement Platform attestation signature on assembled evidence package (uses D.1 signing key infrastructure)
- [ ] Build evidence package export (PDF + structured JSON per methodology)
- [ ] Design pricing model and Stripe billing event

### D.5 Hardware Sensor Provisional

> **Patent ref:** Platform provisional §5.17 (software integration already filed — do not add hardware to platform provisional)  
> **⚠️ Action required:** Separate provisional required when engineer has circuit design; hardware must not be publicly disclosed before filing

- [ ] Engage hardware engineer for native WiFi compost temperature/humidity sensor
- [ ] Define hardware target spec (WiFi 802.11 b/g/n; temp 0–180°F; humidity 0–100% RH; battery ≥6 months; waterproof probe)
- [ ] Define Platform integration spec (device registration, API key, telemetry ingestion endpoint, auto-assignment to pile record)
- [ ] **Once engineer has circuit schematic:** file separate hardware provisional (James Schmidt + engineer as co-inventors if engineer contributes)
- [ ] File hardware provisional **before any public disclosure of device design**

---

## Workstream E — IP Filings

**Source:** `DeepSoilAI/legal/ip-budget.md` — master filing tracker  
**All fees at micro-entity rate: $160/provisional via Patent Center**

### E.1 Remaining Provisional Patent Filings

> **File tomorrow via Patent Center — same flow as P-4**

- [ ] **P-1 StagePilot provisional** — 4 PDFs from `DeepSoilAI/StagePilot/patent/` — $160 micro-entity — update ip-budget.md after filing
- [ ] **P-2 Compostobot provisional** — 4 PDFs from `DeepSoilAI/Compostobot/patent/` — $160 micro-entity — update ip-budget.md after filing
- [ ] **P-3 XyloDrone provisional** — 4 PDFs from `DeepSoilAI/XyloDrone/patent/` — $160 micro-entity — update ip-budget.md after filing

> **12-month deadline for P-4 (Platform):** Non-provisional must be filed by **2027-05-11** (hard deadline). Begin attorney engagement by **2027-03-11**.

### E.2 Trademark Applications (TM-1 through TM-4)

> **Source:** `DeepSoilAI/trademarks/`  
> **Fee:** $250/class TEAS Plus  

- [ ] TM-1 StagePilot — file TEAS Plus — `trademarks/stagepilot-trademark-application.md`
- [ ] TM-2 Compostobot — file TEAS Plus — `trademarks/compostobot-trademark-application.md`
- [ ] TM-3 XyloDrone — file TEAS Plus — `trademarks/xylodrone-trademark-application.md`
- [ ] TM-4 DeepSoilAI / Xylo platform — file TEAS Plus — `trademarks/xylo-trademark-application.md`
- [ ] Update ip-budget.md after each filing

### E.3 Copyright Registrations (C-1 through C-4)

> **Fee:** $65/group registration (USCO eCO)  

- [ ] C-1 StagePilot — `DeepSoilAI/StagePilot/legal/`
- [ ] C-2 Compostobot — `DeepSoilAI/Compostobot/legal/`
- [ ] C-3 XyloDrone — `DeepSoilAI/XyloDrone/legal/`
- [ ] C-4 Platform — `DeepSoilAI/platform/legal/`
- [ ] Update ip-budget.md after each filing

### E.4 Patent Assignment Documents

- [ ] Draft inventor-to-LLC assignment for each provisional (P-1 through P-4)
- [ ] Execute assignments (James Schmidt → Micro Bio Grow LLC)
- [ ] Record with USPTO Assignment Division ($0 fee)
- [ ] Update ip-budget.md

---

## Workstream F — Partner & RICA Ongoing Obligations

**Commitment source:** RICA MA §7.2, §4.0 commitment block, Formal Attestation clause 6  
**Partner Agreement:** MBG Ubuzima ↔ Aqua-Matrix Ltd, executed 2026-05-06 (Annexure G)

### F.1 Annexure Readiness (Available on Request)

These must be ready to deliver to RICA/RAB promptly on any written request. They do not yet exist as finalised documents.

- [ ] **Annexure C** — Platform Data Architecture Overview: personal data flows, storage locations, pseudonymization pipeline description → *Create when A.1 and A.2 are complete*
- [ ] **Annexure D** — Rwanda Law 058/2021 Data Protection Compliance Statement (MBG Ubuzima Ltd as Data Controller) → *Draft document at `documentation/DSAI_Africa_Ltd/`*
- [ ] **Annexure E** — BioBalanced Production Methodology Overview (training programme structure, production standards, thermophilic cycle parameters) → *Confirm with James: existing content or new document needed*
- [ ] **Annexure F** — Xylo AI Biological Analysis Technical Summary (organism identification methodology, current API implementation, custom model development status) → *Create at `documentation/DSAI_Africa_Ltd/`*
- [ ] **Annexure G** — Platform Licence and Data Processing Agreement (MBG Ubuzima ↔ Aqua-Matrix) → *James holds executed copy; confirm it is filed and accessible*

### F.2 RICA Status Update Obligations (Active from 2026-05-11)

> These obligations are not conditional on pace of RICA review — they run from submission date.

- [ ] **Quarterly status table refresh (Phase 1 and Phase 2 periods):** Next due: **2026-08-11** — refresh §4.0 table and send to RICA
- [ ] **Transition notifications:** Each time any capability moves up a status tier (e.g., Ready by Farmer Enrollment → Live), notify RICA in writing **within 30 days** — create a simple transition notice template
- [ ] **On-request update:** Provide updated status table **within 14 days** of any written RICA request
- [ ] **Deterioration disclosure:** If any capability regresses (unexpected engineering setback), disclose proactively in the same update cycle — do not wait for RICA to discover

### F.3 Annual Reporting to RICA and MINAGRI

- [ ] Deliver annual performance and impact report to RICA and MINAGRI — first report due 12 months from licence issuance (date TBD — trigger on licence)
- [ ] Define report structure: platform deployment statistics, biological outcomes data, compliance event summary, farmer enrollment figures, agronomic impact indicators

### F.4 Partner Milestone Payments (Aqua-Matrix / Art 7.4)

- [ ] **Art 7.4 — $1,000 payment:** Triggered when Larry Ssebagala submits signed RICA application to RICA and sends James confirmation of submission. **Awaiting Larry's co-signature and submission confirmation.**
- [ ] Additional milestone payments: refer to Partner Agreement (Annexure G) for full schedule — confirm milestone list with James

---

## Workstream G — Derivative Product Data Governance

**Commitment source:** RICA MA §7.2 (Disclosure of Derivative Geospatial Products)  
**These commitments apply before any Derivative Mapping Product is released for commercial use in Rwanda.**

Covered derivative product categories (as disclosed to RICA):
- (i) Above-ground plant growth and vegetation maps
- (ii) Below-ground soil biology and microbial community maps ("living soil biological maps")
- (iii) Pest pressure intelligence and forecasting layers
- (iv) Disease outbreak detection and early-warning maps
- (v) Related landscape-scale agricultural intelligence products

### G.1 Identifier Handling Controls

- [ ] Direct identifiers (name, National ID, mobile) stripped before any derivative processing occurs (see A.1)
- [ ] GPS coordinates coarsened, perturbed, or aggregated to administrative units (sector/cell or coarser) for any Derivative Mapping Product released to a third party, published, or commercialised
- [ ] Confirm GPS coarsening threshold: what resolution is safe under Law 058/2021 at the sector/cell level?

### G.2 Cross-Border Transfer Compliance for Derivative Products

- [ ] Identify which Derivative Mapping Products, at what resolution, could reasonably be linked to a specific farm or farmer
- [ ] For any such product: confirm applicable cross-border transfer mechanism under Law 058/2021 and any conditions set by Rwanda's competent supervisory authority
- [ ] Document transfer mechanism for each product category in Annexure C or a supplemental data protection impact assessment

### G.3 Pre-Commercial Technical Documentation (Per Product)

Per §7.2 commitment: before each Derivative Mapping Product is released for commercial use, MBG Ubuzima must provide RICA, RAB, and Rwanda's data protection supervisory authority with:

- [ ] Data inputs used to produce the product
- [ ] Resolution of the output
- [ ] Identifier-handling controls applied
- [ ] Intended distribution channels

Create a documentation template for this pre-release disclosure; file one instance per product as each approaches commercial readiness.

### G.4 Model Training Data Disclosure (Xylo AI)

> **Source:** RICA MA §7.2 (Platform Learning and Model Calibration disclosure — already disclosed to RICA)

- [ ] Confirm GPS coordinate handling in Xylo training dataset: coordinates are ecological context labels only — not published, commercialised, or attributed to individual farms in any released model or external product
- [ ] Confirm training dataset is proprietary to MBG Ubuzima Ltd and not shared with third parties
- [ ] Annexure F (Xylo AI Technical Summary) must describe training pipeline including this data use — see F.1

---

## Immediate Action Summary (Next 72 Hours)

| Priority | Item | Workstream |
|---|---|---|
| 🔴 CRITICAL | File P-1, P-2, P-3 provisionals | E.1 |
| 🔴 CRITICAL | Await Larry co-signature + RICA submission confirmation | F.4 |
| 🟠 HIGH | Continue Layer 2 pseudonymization pipeline implementation | A.1 |
| 🟠 HIGH | Begin Rwanda-resident hosting provider evaluation | A.2 |
| 🟠 HIGH | Confirm C:N gate WARN/BLOCK boundaries with James and ship | C.1 |
| 🟠 HIGH | Draft Annexure D (Law 058/2021 Compliance Statement) | F.1 |
| 🟡 MEDIUM | Draft transition notice template for RICA capability updates | F.2 |
| 🟡 MEDIUM | Confirm carbon credit model (direct vs. infrastructure fee) | D.4 |

---

## Document-Level Cross-Reference Map

| Commitment | Source Section | Spec / Build Doc |
|---|---|---|
| Layer 2 pseudonymization | RICA MA §7.2, §4.0 | A.1 above; ONS §6.2 |
| Rwanda-resident hosting | RICA MA §7.2, §4.0 | A.2 above |
| C:N safety validation gate | RICA MA §4.0, §4.1 | `FEATURE_RECIPE_CN_SAFETY_VALIDATION.md` |
| Sample pull readiness trigger | RICA MA §4.0, §4.1 | `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` |
| Trophic level classification + anaerobic detection | RICA MA §4.0 | `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` |
| Pile restriction + recomposting workflow | RICA MA §4.0, §4.1 | `FEATURE_ANAEROBIC_DETECTION_RESTRICTION_RECOMPOST.md` |
| Regulator dashboard | RICA MA §4.0 | B.3 above |
| Regulator-configurable thresholds | RICA MA §4.0 | B.4 above |
| Compliance report templates | RICA MA §4.0 | B.5 above |
| Living Soil Map pipeline | ONS §6.2; Platform patent §5.29 | D.2 above |
| Amendment Provenance Protocol | ONS §6.3; Platform patent §5.30 | D.3 above |
| Carbon Credit Evidence Export | ONS §6.4; Platform patent §5.31 | D.4 above |
| Cryptographic compliance certificate | ONS §6.1; Platform patent §5.28 | D.1 above |
| Hardware sensor provisional | ONS §6.5; Platform patent §5.17 | D.5 above |
| Derivative product governance | RICA MA §7.2 | Workstream G |
| Quarterly RICA status updates | RICA MA §4.0 commitment block | F.2 above |
| IP filings | ip-budget.md | Workstream E |
