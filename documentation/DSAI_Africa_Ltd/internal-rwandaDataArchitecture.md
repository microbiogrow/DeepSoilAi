> ⚠️ **SUPERSEDED** — This document has been superseded by [`plan-rwandaLayer1Build.prompt.md`](./plan-rwandaLayer1Build.prompt.md) (April 2026). Two architectural decisions in this document are incorrect: (1) Supabase `af-south-1` (Cape Town) does not satisfy Rwanda Law No. 058/2021 — different jurisdiction; (2) Aqua-Matrix does not hold Layer 1 DB credentials — they call the Layer 1 API. Refer to the new plan document for the current architecture.

---

# Rwanda Deployment — Data Architecture Requirement
### Internal Engineering Spec | Micro Bio Grow LLC | April 2026
### NOT FOR EXTERNAL DISTRIBUTION

---

## Why This Document Exists

We have committed to Paul (Aqua-Matrix Ltd) and to the Rwanda regulatory process that the Rwanda deployment of DeepSoilAI will use a segregated data architecture that keeps farmer PII in Rwanda and only transmits pseudonymized scientific data to MBG's systems. This commitment is written into the commercial letter sent to Paul and will be the basis of the RICA dossier Aqua-Matrix files with Rwanda's data protection authority.

This document defines what needs to be built, why, and what the architecture looks like. It is an engineering requirement, not aspirational.

---

## Current State (Honest Assessment)

Right now, all user accounts — regardless of region — are created against MBG's primary Supabase production instance (US-hosted). This means:

- A Rwandan farmer who signs up has their email, name, and account data written to MBG's US Supabase
- That is a cross-border personal data transfer under Rwanda Law No. 058/2021
- RICA would identify this as a compliance gap if audited
- The commercial letter's data compliance language is a forward commitment, not a description of current state

**We need to build the segregated architecture before the Rwanda program goes live with enrolled users.** The RICA application process (which Paul is managing) gives us a window — approximately the regulatory review period — to have this in place before we onboard Rwandan users at program scale.

---

## What Needs to Be Built

### Layer 1 — Rwanda Identity Store (PII, stays in Rwanda)

A separate, Rwanda-hosted database instance containing all personally identifiable information for Rwandan program users:

| Field | Description |
|---|---|
| `farmer_uuid` | Randomly generated UUID, the only link to Layer 2 |
| `full_name` | Farmer's legal name |
| `email` | Account credential |
| `phone` | Contact number |
| `national_id` | Rwanda national ID (if collected for government program) |
| `location` | GPS coordinates, district, sector |
| `program_enrollment` | Which RAB contracts they are enrolled under |
| `created_at` | Account creation timestamp |

**Hosting:** Separate Supabase project scoped to an African region (currently `af-south-1` via AWS Cape Town is available on Supabase; watch for Rwanda/EAC region availability). Alternatively, a locally-hosted Postgres instance if RAB/RICA mandates in-country servers.

**Custodian:** Aqua-Matrix Ltd is the designated data custodian for this layer. Access controls must reflect this — Aqua-Matrix has read/write; MBG has no direct access. MBG can query aggregate program metrics only (counts, not records).

**Backup and access policy:** Must be documented for the RICA dossier. Aqua-Matrix should be able to respond to any Subject Access Request, erasure request, or audit from RICA without routing through MBG.

---

### Layer 2 — MBG Scientific Data Store (pseudonymized, flows to US)

All soil science data, AI analysis results, and program metrics flow to MBG's existing Supabase production instance — but **with no PII attached**. The only link to a real person is the `farmer_uuid`, which is meaningless without the Rwanda identity store.

| Field | Description |
|---|---|
| `farmer_uuid` | Anonymous identifier — matches Layer 1 UUID but cannot be reversed without Layer 1 access |
| `sample_id` | Unique soil sample identifier |
| `submitted_at` | Timestamp |
| `location_region` | District/sector level only — not GPS coordinates |
| `soil_data` | Raw sample results |
| `analysis_results` | AI output — organism profiles, health scores, recommendations |
| `input_guidance` | Compost/biological input recommendations generated |
| `program_id` | Which RAB contract/program this sample belongs to |

**What MBG can do with this data:**
- Train and improve AI models on East African soil biology
- Generate aggregate program reports for RAB (site counts, compliance rates, regional patterns)
- Track milestone thresholds for partner payments (farm site counts are UUIDs, not identities)
- Build carbon project datasets (pseudonymized by design — meets Verra/Gold Standard requirements)

**What MBG cannot do:**
- Identify any individual farmer
- Contact any farmer directly
- Combine Layer 2 data with Layer 1 without Aqua-Matrix involvement and proper legal basis

---

### Layer 3 — Pseudonymization Middleware

The bridge between Layer 1 and Layer 2. This is the critical engineering component.

**Function:** When a Rwandan user submits a soil sample or interacts with the platform:

1. App authenticates against Layer 1 (Rwanda identity store) — confirms the user is who they say they are
2. App strips all PII fields before transmitting to Layer 2
3. Only `farmer_uuid` + scientific payload crosses to MBG's Supabase
4. Layer 1 never transmits to Layer 2 directly — the app is the only bridge, and it enforces the separation

**Implementation options:**
- A lightweight middleware service deployed in Rwanda (or at the app layer) that intercepts all Supabase writes and routes PII vs. scientific data to the correct instance
- Row-level security (RLS) policies on Supabase preventing cross-instance data reads
- Audit logging on all cross-instance data flows for RICA compliance reporting

**The farmer_uuid must be generated in Layer 1 and treated as non-reversible from MBG's perspective.** MBG should not hold any key or lookup table that maps UUID back to identity. That mapping exists only in Layer 1, under Aqua-Matrix custody.

---

## What This Enables Commercially

1. **RICA compliance:** Aqua-Matrix can file a RICA dossier that describes a genuine architecture, not a policy position. RICA can audit Layer 1 in Rwanda without touching MBG systems.

2. **RAB negotiating position:** If RAB requires in-country data residency, Layer 1 is already in-country (or can be confirmed in-country without architectural changes to Layer 2). The cost conversation becomes about Layer 1 infrastructure, not the entire platform stack.

3. **AI development continuity:** MBG retains clean access to the scientific data it needs to improve DeepSoilAI. Rwanda's soil biology dataset feeds the models. This is the legitimate commercial interest that makes the milestone payments rational — Paul is building a dataset MBG needs, and the architecture is what makes that legal.

4. **Carbon and EAC expansion:** Pseudonymized site-level data meets Verra and Gold Standard project requirements. Cross-border EAC expansion uses the same architecture pattern — each country gets a Layer 1 instance, Layer 2 aggregates scientifically across the region.

5. **Aqua-Matrix as real custodian:** The Local Data Processing Agent designation in the Partner Agreement is not cosmetic. Aqua-Matrix actually holds and controls the keys to farmer identity in Rwanda. This is genuinely defensible in a government audit.

---

## Timeline and Priority

| Milestone | Required by | Owner |
|---|---|---|
| Separate Rwanda Supabase project provisioned | Before first Rwandan user account created at program scale | Backend team |
| Pseudonymization middleware spec finalized | Before pilot deployment | Backend team + architect |
| Middleware built and tested | Before pilot goes live | Backend team |
| RICA dossier data architecture section drafted | When Paul files RICA application | MBG + Paul jointly |
| Aqua-Matrix access roles configured on Layer 1 | Before Partner Agreement executes | Backend team |
| Audit log policy documented | Before RICA filing | MBG |

**Priority:** This is a pre-condition for the Rwanda program going live, not a post-launch item. The RICA filing is the trigger — we need to have an implementable architecture documented before Paul submits, and the working system before users enroll.

---

## What to Tell Paul (Summary)

Paul does not need to understand the technical architecture in detail to use it with RAB and RICA. What he needs to be able to say:

- "MBG has designed the Rwanda deployment so that farmer identity data stays in Rwanda under Aqua-Matrix custody"
- "Only anonymized scientific data — with no names, contact details, or identifiers — is transmitted to MBG's systems"
- "The personal data that could identify a Rwandan farmer never leaves Rwanda and is fully subject to Law No. 058/2021 as a locally-custodied dataset"
- "MBG's technical team can provide a data flow diagram and architecture description for the RICA dossier"

That is what the commercial letter gives him. The dossier support — the actual data flow diagram, the written architecture description for RICA's review — is MBG's deliverable when the RICA filing begins.

---

*Internal document — Micro Bio Grow LLC engineering and legal use only. Not for distribution to partners, clients, or regulatory bodies in this form.*
