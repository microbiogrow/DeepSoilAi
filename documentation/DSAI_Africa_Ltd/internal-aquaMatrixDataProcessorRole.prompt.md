# Aqua-Matrix Ltd — Data Processor Role Definition
### Internal Reference | Micro Bio Grow LLC | April 2026
### NOT FOR EXTERNAL DISTRIBUTION

---

## 1. The Core Distinction: Controller vs. Processor

Under Rwanda Law No. 058/2021 (modeled on GDPR), these two roles are legally distinct:

| Role | Who holds it | What it means |
|---|---|---|
| **Data Controller** | MicroBioGrow Ubuzima Ltd | Decides *why* farmer data is collected, how long it is kept, who can access it, and what happens when a farmer requests erasure. Owns the Layer 1 database. Accountable to RICA. |
| **Data Processor** | Aqua-Matrix Ltd | Processes farmer data *on behalf of* the Controller, *for the Controller's stated purpose only*, under the Controller's documented instructions. Has no independent right to use the data. |

**The critical implication:** Aqua-Matrix cannot do anything with farmer data that MBG Ubuzima has not explicitly authorized in the Data Processing Agreement (DPA). They are an agent executing a specific, bounded task — not a co-owner of the data or the system.

---

## 2. What Aqua-Matrix Actually Does (Operationally)

Aqua-Matrix field agents use **MBG's DeepSoilAI app** to onboard farmers and other user roles onto the platform — helping each user install the app on their own device, create their own account, and complete enrollment under the agent's guidance. Use of any other app or system for enrollment is not permitted — all enrollment must go through MBG's platform so that PII is written to Layer 1 via MBG's API and nowhere else.

**Critical clarification on the operating model.** After onboarding, the user is the user. Farmers log their own compost temperature readings on the BioBalanced schedule; cooperative producers track their own batches; lab technicians upload their own microscope imagery; RAB extension workers and regulators review the platform themselves. Aqua-Matrix is *not* the perpetual data-entry agent for ongoing programme data — Aqua-Matrix's role from Day 2 onward is supervision, Tier 1 support, and threshold-alert field response (with the supervising regulator looped in on the platform throughout dispatched interventions). See `plan-aquaMatrixFieldOpsGuide.prompt.md` Part 2 for the full operating model.

Operationally, the Data Processor activities Aqua-Matrix actually performs are:

### 2.1 Farmer Onboarding (the moment of Personal Data submission)
- Field agent meets the farmer at the farm, obtains consent, helps the farmer install DeepSoilAI on the farmer's own device, helps the farmer enter their own PII (name, national ID, phone, GPS) under the agent's guidance
- The app calls `POST /v1/enroll` on MBG's Layer 1 API with that PII
- Layer 1 API writes PII to Layer 1 Postgres (Rwanda) and returns `{farmer_uuid, location_uuid}`
- The farmer's device retains the account login; the agent's device retains nothing about the farmer except the farmer reference code
- Before the agent leaves, the farmer demonstrates that they can log a reading on their own (the Field Ops Guide treats this as the test of whether onboarding actually worked)

### 2.2 Adding Farm Locations
- For existing enrolled farmers, agent can call `POST /v1/location` to register additional farm plots
- Returns a new `location_uuid` for that plot

### 2.3 Triggering Erasure Requests
- If a farmer requests deletion of their data, Aqua-Matrix agent (or MBG Ubuzima) calls `DELETE /v1/farmer/:farmer_uuid`
- Layer 1 API nulls all PII fields and sets `deleted_at` timestamp
- Aqua-Matrix does not delete the record directly — they call the API, which enforces the correct soft-delete pattern

### 2.4 Liveness Check
- `GET /health` — available for Aqua-Matrix's own monitoring if needed

---

## 3. What Aqua-Matrix Cannot Do

| Action | Why they cannot |
|---|---|
| Query the Layer 1 database directly | They hold no Postgres connection string or DB credentials — only an API bearer token |
| Read back stored farmer PII | No `GET /v1/farmer` endpoint exists for bulk retrieval; the API does not expose a farmer lookup to callers |
| Access Layer 2 (soil data, AI outputs, program metrics) | Layer 2 is MBG's US Supabase — Aqua-Matrix has no credentials, no account, no access |
| Rotate or revoke their own API key | MBG Ubuzima controls all key issuance and revocation |
| Issue API keys to sub-contractors or third parties | Not permitted under the DPA; doing so would be a breach of the Partner Agreement |
| See another client's data | API key is scoped; all records written with a given API key are logically partitioned |
| Access data after contract termination | MBG revokes the bearer token; all Layer 1 access immediately ceases |

---

## 4. How MBG Retains Control

Aqua-Matrix's access is entirely dependent on a bearer token that MBG issues and controls:

```
MBG Ubuzima generates API key → issues to Aqua-Matrix
                              → Aqua-Matrix stores in their app
                              → Aqua-Matrix app presents key on every API call
                              → Layer 1 API validates key before any operation

MBG Ubuzima revokes API key   → all Aqua-Matrix calls return 401 Unauthorized
                              → Aqua-Matrix has zero access to any Layer 1 data
                              → no data is lost; the database is intact
```

**MBG can revoke access in under a minute.** No legal process, no notice period, no Aqua-Matrix involvement required. The Partner Agreement governs when revocation is permitted; the technical capability exists independently of the commercial agreement.

MBG can also:
- Issue separate keys to different Aqua-Matrix teams (e.g., separate keys per province) and revoke selectively
- Issue a separate key to a replacement field partner to continue enrollments without any data migration
- Issue a key to MBG's own US backend for any direct enrollment operations (both can call the same API simultaneously)

---

## 5. What Being a "Data Processor" Means for Aqua-Matrix's Legal Obligations

Under the DPA (to be drafted between MicroBioGrow Ubuzima Ltd and Aqua-Matrix Ltd):

| Obligation | What it requires of Aqua-Matrix |
|---|---|
| **Purpose limitation** | May only use Layer 1 API access to (i) onboard farmers and other authorised users in the RAB programme, (ii) register additional farm locations for already-enrolled farmers, and (iii) trigger Data Subject erasure workflows. Cannot use it for any other purpose. Threshold-alert dispatch notes and Tier 1 support activity are recorded by Aqua-Matrix staff via authenticated platform sessions, not via the Layer 1 API directly. |
| **Confidentiality** | Field agents who handle PII at the point of collection are bound to confidentiality. Aqua-Matrix must ensure its staff understand this. |
| **Security** | Must keep the API bearer token secure. If compromised, must notify MBG Ubuzima immediately. |
| **Sub-processor restriction** | Cannot engage a sub-processor (e.g., pass the API key to another company) without prior written consent from MBG Ubuzima. |
| **Data subject rights** | Must be able to identify a farmer UUID from their field records and relay erasure requests to MBG Ubuzima via the API. |
| **Audit rights** | MBG Ubuzima (and RICA) has the right to audit Aqua-Matrix's compliance with the DPA. |
| **Return / deletion on termination** | On contract end, Aqua-Matrix must destroy any farmer PII retained in their own systems (e.g., paper forms, offline device storage) and confirm in writing. |

**The DPA does not give Aqua-Matrix any rights they don't already have under the Partner Agreement.** It formalizes the data-handling conditions that apply to those rights.

---

## 6. The Replacement Scenario (Why This Architecture Protects MBG)

If Aqua-Matrix underperforms, exits Rwanda, or the commercial relationship ends:

1. MBG Ubuzima revokes Aqua-Matrix's API key
2. MBG issues a new API key to Replacement Partner Ltd
3. Replacement Partner enrolls farmers using the same API endpoints
4. All existing enrolled farmer records in Layer 1 Postgres are intact and available to the replacement partner via the API
5. No data migration, no database handover, no Aqua-Matrix involvement required
6. Layer 2 (US Supabase) is completely unaffected — soil data continues processing normally

**The enrolled farmer data belongs to MBG Ubuzima (the Controller), not to Aqua-Matrix.** Aqua-Matrix's departure takes their API key with them — nothing else.

This is the correct answer to the question "does Aqua-Matrix control us?" — they do not. They are a replaceable field operations partner with temporary, revocable API access.

---

## 7. The Operational Dependencies MBG Has on Aqua-Matrix

Aqua-Matrix's API access being revoked does not interrupt platform use by already-onboarded farmers, cooperatives, labs, or extension workers — those users continue using the platform themselves on their own devices. But Aqua-Matrix is currently the only in-country mechanism for:

- **Onboarding new users onto the platform** — getting out to farms and cooperative sites, helping farmers and producers set up DeepSoilAI on their own devices, completing the first-pile walkthrough, confirming the user can use the platform independently
- **Threshold-alert field response** — dispatching field staff when the platform flags a failing pile, biology collapse, or compliance breach on a specific farm (with the supervising regulator looped in on the platform throughout)
- **Tier 1 in-country user support** — first-line support in Kinyarwanda for farmers, cooperative producers, lab technicians, and extension workers
- **Sample-intake logistics where Aqua-Matrix runs an intake lab** — labelling, cold chain, courier, lab submission

If Aqua-Matrix stops operating, the **platform stays live and existing users keep using it**, but the onboarding funnel and the field-response arm of the regulatory chain stop. No new farms get onboarded; threshold alerts have no in-country dispatch institution. This is a field operations dependency, not a technical/data control dependency.

**Mitigation:** The Partner Agreement's exclusivity clause is time-limited and territory-scoped. MBG can engage a second field partner in any territory where Aqua-Matrix is not performing. The architecture supports multiple concurrent field partners — each with their own API key.

---

## 8. DPA Document Status

| Document | Status |
|---|---|
| Partner Agreement (Aqua-Matrix / MBG Ubuzima) | Draft — clean, ready for Larry. Governs commercial relationship. |
| Data Processing Agreement (Aqua-Matrix / MBG Ubuzima) | **DRAFTED** — see `plan-aquaMatrixDPA.prompt.md`. Must be signed before any farmer PII is processed. Rwandan counsel review required before execution. |
| IP Licensing Agreement (MBG LLC / MBG Ubuzima) | Not yet drafted — required before first enterprise contract. |

The DPA between MBG Ubuzima and Aqua-Matrix is a separate document from the Partner Agreement. The Partner Agreement governs fees, exclusivity, and performance obligations. The DPA governs data handling. Both must be signed before farmer enrollment begins.

---

*Internal reference — Micro Bio Grow LLC / MicroBioGrow Ubuzima Ltd — April 2026*
*Confidential. Not for distribution to Aqua-Matrix or any third party without MBG authorization.*
