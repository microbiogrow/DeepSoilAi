# Data Architecture & PII Compliance Specification

**Module:** Platform — Data Governance and Privacy  
**Status:** Design complete — implementation in progress  
**Priority:** CRITICAL — Hard precondition before any Rwandan farmer enrollment  
**Owner:** Platform / Backend / Infrastructure  
**Commitment source:** RICA MA §7.2 (Data Governance and Localisation)  
**Rwanda law:** Law No. 058/2021 on the Protection of Personal Data and Privacy  
**Entity as Data Controller:** MicroBioGrow Ubuzima Ltd (RDB Reg. No. REG-2026-559208)  
**Upstream entity (AI/processing):** Micro Bio Grow LLC (US entity)  
**Last updated:** 2026-05-11

---

## Background and Regulatory Context

MBG Ubuzima Ltd made the following binding commitment to RICA in the Market Authorisation application (§7.2):

> *"Personal data collected from Rwandan farmers through the platform — including names, national identification numbers, contact details, and location information — is stored exclusively on servers located within Rwanda's jurisdiction. Non-personal soil science data, AI analysis outputs, and biological intelligence records are processed and stored on secure cloud infrastructure in the United States of America, consistent with applicable cross-border data transfer standards and MBG Ubuzima's obligations as Data Controller under Rwandan law."*

Additionally, in the §4.0 Platform Maturity Status table, MBG committed that:
- The **Layer 2 pseudonymization pipeline** is a **hard precondition** — not a nice-to-have — that we will not cross before enrolling any Rwandan farmer.
- **Rwanda-resident production hosting for personal data** is "In Procurement — Ready by Farmer Enrollment."

**This document specifies what must be built to honour both commitments.**

---

## Data Classification

All platform data must be classified into one of the following categories before any Rwandan farmer record is created:

| Category | Examples | Required Storage Location | Cross-Border Transfer |
|---|---|---|---|
| **PII — Direct Identifiers** | Farmer name, National ID, mobile number, email address | Rwanda-resident infrastructure only | ❌ NOT permitted |
| **PII — Indirect / Location** | GPS coordinates at farm-record level (linkable to individual) | Rwanda-resident infrastructure | Conditional — see §4 |
| **Pseudonymized Operational Data** | Sample records, pile records, temperature readings (identifier-stripped; internal UUID only) | US cloud infrastructure (existing) | ✅ Permitted with safeguards |
| **Non-personal Soil Science Data** | Biological observation logs, Xylo analysis outputs, biological profiles, aggregate zone indices | US cloud infrastructure (existing) | ✅ No restriction |
| **Derivative Mapping Products** | Living Soil Maps, zone health indices (may be linkable to farm at high resolution) | Computed in US; output distribution restricted — see RICA MA §7.2 and Master Build Commitments Workstream G | GPS coarsening required before any release |

---

## Required Architecture: Split-Storage Model

### Principle

Personal data fields (direct identifiers) must never leave Rwanda-resident infrastructure. All other data is processed on existing US cloud infrastructure (Supabase hosted in the US, or equivalent). The platform must maintain a clean architectural separation between these two environments.

### Conceptual Data Flow

```
RWANDAN FARMER → [Mobile/Web Client]
        │
        ▼
[API Gateway — Rwanda-resident edge]
        │
        ├─── PII fields (name, NID, mobile, email) ─────► [Rwanda-resident DB]
        │                                                          │
        └─── Pseudonymized payload (internal_farmer_uuid,         │
             sample data, pile data, temp readings,               │
             observation logs, GPS coords *) ──────────────► [US Cloud DB (existing)]
                                                                   │
                                                                   ▼
                                                       [Xylo AI processing (US)]
                                                       [Living Soil Map aggregation]
                                                       [Carbon Credit evidence assembly]
                                                       [Compliance certificate generation]
```

> `*` GPS coordinates: stored in US cloud as ecological context for Xylo training and spatial aggregation. At high resolution, these may be linkable to individual farms. GPS coordinates must be coarsened to sector/cell level (or coarser) for any output distributed to a third party, published, or commercialised. See Workstream G.

### Internal Farmer UUID

- Every Rwandan farmer record is assigned an **internal_farmer_uuid** at creation time (UUID v4, generated on Rwanda-resident infrastructure).
- This UUID is the only identifier passed to the US cloud with any farmer-associated data.
- The **mapping table** (internal_farmer_uuid ↔ direct identifiers) is held exclusively on Rwanda-resident infrastructure under strict access controls.
- No process running on US cloud infrastructure may query the mapping table directly.

---

## Workstream A.1: Layer 2 Pseudonymization Pipeline

### What "Layer 2" means

Layer 1 is the existing user authentication layer (auth tokens, session management). Layer 2 is a dedicated identifier-stripping step that intercepts every API write from a Rwandan farmer context and strips direct identifiers before any record enters the US cloud database.

### Implementation Requirements

#### A.1.1 — Identifier Classification Enforcement
- [ ] Enumerate every database table and column that currently stores or could store direct-identifier data
- [ ] Classify each column: PII-Direct / PII-Indirect / Pseudonymized / Non-personal
- [ ] Confirm no PII-Direct column currently exists in the US cloud DB schema; if any do, migrate them to Rwanda-resident infrastructure before enrollment

#### A.1.2 — Rwanda-Resident Farmer Identity Table
- [ ] Create `farmer_identity` table on Rwanda-resident infrastructure:
  - `internal_farmer_uuid` (UUID v4, PK, generated on Rwanda infra)
  - `full_name` (encrypted at rest)
  - `national_id` (encrypted at rest)
  - `mobile_number` (encrypted at rest)
  - `email` (encrypted at rest)
  - `created_at`, `updated_at`
  - `consent_record_id` (FK to consent log — see A.1.5)
- [ ] Encryption key held on Rwanda-resident KMS (not shared with US infrastructure)

#### A.1.3 — API Gateway Pseudonymization Interceptor
- [ ] Implement an interceptor middleware at the API gateway level (not in application business logic)
- [ ] Interceptor fires on any write from a Rwandan-context session
- [ ] Interceptor:
  1. Extracts direct identifiers from the incoming payload
  2. Looks up or creates a `farmer_identity` record on Rwanda-resident DB → returns `internal_farmer_uuid`
  3. Strips direct identifiers from the payload and substitutes `internal_farmer_uuid`
  4. Writes pseudonymized payload to US cloud DB
  5. Logs a pseudonymization event (timestamp, operation type, internal UUID — no identifiers in log)
- [ ] Confirm: the interceptor cannot be bypassed by any API route without an explicit architectural exception (documented and reviewed)

#### A.1.4 — GPS Coordinate Handling
- [ ] GPS coordinates collected from GPS-tagged samples and field records are stored in the US cloud DB as ecological context
- [ ] For **platform-internal use** (Xylo training, spatial aggregation): full-resolution GPS permitted
- [ ] For any **output released externally** (Living Soil Map, Derivative Mapping Product, any report sent to a third party): GPS coarsened to sector/cell level minimum — implement coarsening function and apply at export layer

#### A.1.5 — Farmer Consent Record
- [ ] Every Rwandan farmer must provide informed consent before enrollment, including explicit disclosure of:
  - Categories of data collected (name, NID, mobile, GPS-tagged samples, biological observations)
  - Storage locations (Rwanda for PII; US cloud for soil science data and AI processing)
  - Cross-border processing purposes (Xylo AI analysis, Living Soil Map aggregation)
  - MBG Ubuzima's identity as Data Controller
  - Rights under Law 058/2021 (access, correction, erasure, portability)
- [ ] Consent must be logged with: timestamp, farmer UUID, consent version, channel (mobile/web/paper)
- [ ] Consent log held on Rwanda-resident infrastructure

#### A.1.6 — Integration Testing
- [ ] Integration test: confirm zero direct identifiers reach US cloud DB under any normal operation path
- [ ] Integration test: confirm pseudonymization interceptor fires on all Rwandan-context write paths
- [ ] Adversarial test: attempt to bypass interceptor via direct API calls — confirm blocked
- [ ] Load test: confirm pseudonymization step does not introduce unacceptable latency on mobile (target: < 200ms added overhead)

---

## Workstream A.2: Rwanda-Resident Production Hosting

### Provider Selection Criteria

| Criterion | Requirement |
|---|---|
| Physical location | Must be within Rwanda's jurisdiction per Law 058/2021. If Rwanda has no qualifying data centre, confirm whether East African Community-zone hosting satisfies Law 058/2021 requirements. Obtain legal confirmation before selecting. |
| Data sovereignty | Provider must confirm data does not leave the selected jurisdiction without MBG Ubuzima's explicit authorisation |
| Availability SLA | ≥ 99.5% uptime (Rwanda-resident infra holds PII only; platform operations can continue if this layer is briefly unavailable with graceful degradation) |
| Encryption at rest | AES-256 minimum |
| Encryption in transit | TLS 1.2+ on all connections |
| Backup and recovery | Daily encrypted backup; recovery point objective ≤ 24 hours; recovery time objective ≤ 4 hours |
| Access controls | Role-based access; MFA required for administrative access; no shared credentials |

### Candidate Providers to Evaluate

- [ ] **Rwanda ICT Ministry / RICTA** — Rwanda Information Society Authority / Rwanda Internet Community and Technology Alliance
- [ ] **Liquid Telecom Rwanda** — has data centre in Kigali
- [ ] **MTN Rwanda Cloud** — local cloud offering
- [ ] **AWS af-south-1 (Cape Town)** — confirm whether South Africa-hosted qualifies under Law 058/2021 cross-border provisions (requires legal determination)
- [ ] Any other RURA-licensed data hosting provider in Rwanda

### Deployment Requirements

- [ ] Provision: managed PostgreSQL instance (or compatible) for `farmer_identity` table and consent records
- [ ] Provision: KMS or equivalent for encryption key management
- [ ] Provision: VPN or private link connecting Rwanda-resident DB to API gateway (if gateway is US-side) — or co-locate API gateway Rwanda-side
- [ ] Configure: automated encrypted backups to a Rwanda-resident backup location
- [ ] Document: network diagram showing Rwanda-resident ↔ US cloud connection and data flows — this becomes the basis for Annexure C

---

## Workstream A.3: Data Controller Designation and Agreements

### A.3.1 — Internal Data Processing Agreement (MBG Ubuzima ↔ Micro Bio Grow LLC)

A Data Processing Agreement between MBG Ubuzima Ltd (Data Controller) and Micro Bio Grow LLC (Data Processor for AI analysis) must be in place before any Rwandan farmer data is processed in the US.

The DPA must cover:
- [ ] Subject matter: Xylo AI biological analysis processing of pseudonymized sample data
- [ ] Categories of data: pseudonymized sample records, GPS coordinates (ecological context), biological observation data
- [ ] Purpose: AI biological analysis; Living Soil Map aggregation; model training
- [ ] Technical and organisational security measures (encryption, access controls, audit logging)
- [ ] Sub-processor notification and approval requirements
- [ ] Data subject rights fulfilment (requests must be routed back through MBG Ubuzima as Data Controller)
- [ ] Breach notification timeline: MBG Ubuzima notified within 72 hours of any personal data breach
- [ ] Termination and data deletion obligations
- [ ] Governing law: Rwanda Law 058/2021 controls; US law secondary for MBG LLC's internal obligations

### A.3.2 — Privacy Notice for Rwandan Farmers

- [ ] Draft bilingual privacy notice (English + Kinyarwanda)
- [ ] Must be presented to farmers before enrollment — not buried in terms
- [ ] Must comply with Law 058/2021 disclosure requirements (see A.1.5 for content list)
- [ ] Reviewed before first farmer enrollment; version-controlled thereafter

### A.3.3 — Rwanda Law 058/2021 Compliance Statement (Annexure D)

This is a document committed to RICA on request. It must:
- [ ] Name MBG Ubuzima Ltd as Data Controller and James Alfred Schmidt as authorised officer
- [ ] Describe each category of personal data collected and its legal basis under Law 058/2021
- [ ] Describe storage locations and cross-border transfer arrangements
- [ ] Describe technical and organisational measures (encryption, pseudonymization, access controls)
- [ ] Describe data subject rights and the mechanism to exercise them
- [ ] Describe the retention policy for each data category
- [ ] Confirm registration with (or notification to) Rwanda's competent data protection supervisory authority if required under Law 058/2021

---

## Annexure C: Data Architecture Documentation Template

When complete, the data architecture documentation delivered to RICA on request must include:

1. **System overview diagram** — Rwanda-resident infrastructure, US cloud infrastructure, and data flows between them
2. **Data classification table** — each data category, storage location, and cross-border transfer basis
3. **Pseudonymization pipeline description** — how Layer 2 identifier stripping works, what fires it, what is logged
4. **GPS coordinate handling** — full-resolution internal use; coarsening for external outputs
5. **Encryption standards** — at rest and in transit, for both Rwanda-resident and US cloud environments
6. **Access control summary** — who can access PII (Rwanda-resident DB), who can access pseudonymized operational data (US cloud), and what controls apply
7. **Data breach response procedure** — detection, notification timeline (RICA/RAB within 72 hours of a breach affecting Rwandan farmer PII)
8. **Retention and deletion schedule** — per data category

---

## Implementation Sequence (Recommended Order)

```
1. Complete pseudonymization pipeline design review with engineering team
2. Enumerate and classify all DB columns (A.1.1)
3. Select Rwanda-resident hosting provider (A.2)
4. Provision Rwanda-resident infrastructure (A.2 deployment)
5. Implement farmer_identity table + KMS (A.1.2)
6. Implement API gateway pseudonymization interceptor (A.1.3)
7. Implement GPS coarsening function at export layer (A.1.4)
8. Implement consent record logging (A.1.5)
9. Execute DPA between MBG Ubuzima ↔ MBG LLC (A.3.1)
10. Draft and review farmer privacy notice (A.3.2)
11. Draft Annexure D compliance statement (A.3.3)
12. Run full integration + adversarial test suite (A.1.6)
13. Document completed architecture → Annexure C
14. Only after all 13 steps: first Rwandan farmer record may be created
```

---

## References

- RICA MA §7.2: `documentation/DSAI_Africa_Ltd/plan-ricaMarketAuthorisation.prompt.md` line 747
- RICA MA §4.0 pseudonymization row: same file, line 283
- Platform patent §5.16 (pseudonymization): `DeepSoilAI/platform/patent/technical-description.md`
- Master Build Commitments Workstream A: `documentation/MASTER_BUILD_COMMITMENTS.md`
- Rwanda Law No. 058/2021 on the Protection of Personal Data and Privacy
