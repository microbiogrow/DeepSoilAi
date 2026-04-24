# Paul / Aqua-Matrix — Strategic Document Analysis
## MBG Internal Reference — Do Not Distribute

**Prepared:** April 2026  
**Status:** Living document — update as new information arrives  
**Purpose:** Consolidated intelligence from all materials submitted by Wasswa Larry Ssebagala ("Larry" / "Paul") prior to and during partnership negotiations. Includes regulatory roadmap, financial intelligence, risk register, and NDA redline analysis.

---

## Part I — Document Inventory

Six documents reviewed. Three PDFs, two DOCX files, one RDB certificate scan.

| # | Document | Format | Key Content |
|---|---|---|---|
| 1 | Business Plan | PDF | 5-year projections, $13.6M aggregate — aspirational, not operationally grounded |
| 2 | Execution Plan | PDF/DOCX | Month-by-month roadmap, realistic revenue timeline, stipend demands, risk register |
| 3 | RAB Engagement Strategy | PDF | Government engagement approach, procurement pathway, donor channel |
| 4 | RDB Certificate | PDF/scan | Aqua-Matrix registration facts, Larry's NID, registered address |
| 5 | Regulatory & Approval Procedures | PDF | RICA → RAB regulatory pathway, data localization analysis, cost estimates |
| 6 | Draft MOU | DOCX | Larry's proposed commercial structure — all-54-Africa territory, perpetual term, client ownership stays with Aqua-Matrix — superseded per Larry's verbal agreement to MBG's terms |

---

## Part II — RICA → RAB Regulatory Pathway

This is the controlling timeline for the entire Rwanda deployment. Everything gates on RICA certification before RAB will engage on a full enterprise basis. Source: Larry's Regulatory & Approval Procedures document.

### The Four-Phase Process

**Phase 1 — RICA Application (Months 1–15)**

- RAB facilitation: Larry makes introductions to RAB officials; joint presentations to show DeepSoilAI is aligned with MINAGRI priorities (soil health, food security, climate adaptation)
- RICA (Rwanda Information and Communication Authority) application submitted
- RICA reviews: platform architecture, data hosting, data flows, security controls, export restrictions
- Data localization review: personal/farmer data must be hosted on Rwanda-based infrastructure; analytical models and software do not need to be local — **Larry's own language: "only Rwanda is strict on that; other EAC countries are not"**
- RICA timeline: **9 to 15 months** from submission to certification — this is the longest single gate in the entire process
- Practical implication: MBG needs to stand up Rwanda-compliant data hosting (either AWS af-south-1 Johannesburg designated as EAC-compliant, or local partner hosting in Kigali) before RICA application can be submitted
- Cost at this phase: Larry's estimate is RWF 2,600,000 (~$2,000 USD) for RAB facilitation fees; no explicit RICA filing fee mentioned

**Phase 2 — RAB Pilot Trial (requires RICA approval first)**

- RAB will not run an enterprise pilot on a non-RICA-certified platform — RICA certification is a prerequisite
- Trial geography: Central Region (Kigali Province, Rwamagana area) and Eastern Province — specifically drought-affected zones that are MINAGRI priority
- Pilot structure: RAB assigns a cohort of smallholder farms; DeepSoilAI runs soil analysis; results benchmarked against RAB's existing lab methods
- James Schmidt on-site requirement: Larry's documents explicitly state that an MBG technical representative (James) must be present during pilot deployment
- MBG covers: equipment (sensors, sample kits), James's on-site travel and accommodation
- Pilot timeline: 3–6 months after RICA certification
- Donor channel: USAID Feed the Future and Mastercard Foundation Rwanda programs are actively funding agricultural tech pilots — Larry's contacts include procurement officers at both. These donors can co-fund the pilot costs.

**Phase 3 — RICA Certification Issued**

- RICA issues formal certification after successful application review (not after the pilot — the pilot is a RAB requirement that runs in parallel/after)
- Certification scope: covers the specific platform version submitted; any major architectural changes require amendment filing
- Certification enables: legal right to collect, process, and store Rwandan agricultural data; required for government procurement eligibility

**Phase 4 — RAB Enterprise License Executed**

- With RICA certification in hand, RAB can enter a formal enterprise software license
- RAB procurement threshold: **RWF 50,000,000 (~$38,000 USD)** — contracts above this value must go through competitive public tender (12–24 month additional process); contracts below this threshold are direct procurement
- **Strategic implication:** Structure the initial RAB license at below RWF 50M to avoid the tender process entirely. Larry's commercial letter range of $80K–$200K/year exceeds this threshold; a Phase 1 license at $25K–$35K/year avoids tender and gets us to revenue much faster. Expand to full pricing in Year 2 renewal via a competitive tender we are positioned to win.
- RAB enterprise license: annual renewable, covers all RAB district offices, includes support and training obligation on Aqua-Matrix
- After RAB execution: Aqua-Matrix manages implementation, training, and district-level rollout across all 47 districts

### Full Timeline Summary

| Milestone | Estimated Date from Go | Notes |
|---|---|---|
| RICA application submitted | Month 2–3 | Requires data hosting infrastructure ready |
| RAB pilot begins | Month 3–4 | Can run concurrently with RICA review if RAB agrees |
| RICA certification issued | Month 12–18 | Best case 9 months, typical 12–15 months |
| RAB enterprise license executed | Month 15–20 | Procurement paperwork 2–4 months after RICA |
| First RAB invoice | Month 18–24 | Per Larry's Execution Plan realism check |
| Full Rwanda deployment | Month 24–30 | All 47 districts, first renewal cycle |
| EAC expansion (Uganda/Kenya/Tanzania) | Month 30+ | After Rwanda proof-of-concept is established |

---

## Part III — RDB Certificate — Confirmed Facts

Source: Aqua-Matrix RDB registration certificate, submitted by Larry.

| Field | Value |
|---|---|
| Entity name | Aqua-Matrix Ltd |
| RDB Registration No. | 121341553 |
| Registration date | 29 March 2023 |
| Registered address | Remera, Gasabo, Umujyi wa Kigali, Rwanda |
| General Manager | Wasswa Larry Ssebagala |
| General Manager NID | 1199180204778146 |
| Activity code | A0161 — Support activities for crop production |
| Marlon Weir listed | **NO** — not on RDB certificate |

**Key implications:**

1. **Marlon Weir is not an officer or director of Aqua-Matrix.** The Partner Agreement requires both Named Principals to be active directors/officers. Before the Partner Agreement executes, either Marlon must be registered as a director at RDB, or we need to restructure his role explicitly as an authorized sub-agent of Aqua-Matrix with Larry's personal guarantee of performance.

2. **Address discrepancy:** RDB cert shows Remera, Gasabo. Larry's returned NDA signature block shows "1 KN 78 St, NYARUGENGE District." These are different Kigali districts. Nyarugenge is the CBD area; Remera/Gasabo is east Kigali. Clarification needed before we finalize any agreement address fields.

3. **Activity code A0161 is narrow:** "Support activities for crop production" covers field services, training, and advisory. It does not explicitly cover software licensing or technology distribution. This may need an amended activity code at RDB before Aqua-Matrix can formally sign a technology implementation sub-contract with MBG Ubuzima Ltd. Larry should confirm whether Aqua-Matrix's activity codes cover ICT services.

---

## Part IV — Revenue Intelligence

### Larry's Business Plan vs. His Execution Plan

Larry submitted two different financial documents. The Business Plan is aspirational marketing material. The Execution Plan is his operational roadmap and is far more credible.

**Business Plan (aspirational — do not use for planning):**
- Year 1: $1.15M revenue
- 5-year aggregate: $13.6M
- Based on unrealistic Year 1 RAB full rollout — not possible given RICA timeline

**Execution Plan (operationally realistic — use this):**
- Month 15: First client invoices $3,000–$8,000 (small NGO or agro-dealer pilots)
- Month 18: First donor-backed contract $15,000–$50,000/year
- Month 24: Annual Rwanda revenue $60,000–$120,000
- Month 30: Three-country (Rwanda + 2 EAC) annual revenue $150,000–$250,000
- Month 42–48: RAB full enterprise adoption + multi-country base = $300,000–$500,000/year range

**MBG's commercial letter range:** $80,000–$200,000/year (RAB license anchor)

**Alignment:** Larry's Month 24 number ($60–120K) and MBG's anchor ($80–200K) are compatible. The Execution Plan's Month 30 three-country projection ($150–250K) is consistent with MBG's modeling. Use the Execution Plan numbers — not the Business Plan — in any internal financial planning.

### Procurement Threshold (Critical)

- RAB direct procurement (no tender): below **RWF 50,000,000 (~$38,000 USD)**
- Above threshold: competitive public tender, adds 12–24 months
- Strategy: Phase 1 RAB license at $25,000–$35,000/year (below threshold, direct procurement); expand to full pricing at Year 2 renewal in a tender we are positioned to win after a successful year-1 deployment

---

## Part V — Cost and Budget Intelligence

Source: Larry's Execution Plan and Regulatory document.

| Item | Larry's Estimate | MBG Position |
|---|---|---|
| Larry's monthly stipend | RWF 1,950,000/month (~$1,500 USD) | $200/month Director's fee (agreed in Director Agreement); additional expense reimbursement available; gap is Larry's equity stake in outcome |
| RAB facilitation fee | RWF 2,600,000 (~$2,000 one-time) | Covered by MBG under pre-revenue budget |
| Equipment (sensors, sample kits) | MBG provides | Confirmed in Partner Agreement |
| James Schmidt on-site | MBG covers flights and accommodation | Confirmed; timing tied to pilot phase |
| Pre-revenue MBG budget cap | N/A | $250/month (~$3,000/year), maximum $5,000 total pre-revenue |
| Larry's self-funded investment | Described as "my investment in this" | Recoverable from first revenue with premium (to be defined in commercial letter) |

**Stipend gap resolution path:** $200/month Director's fee (in Director Agreement) + documented pre-approved expense reimbursement (in commercial letter) = ~$200–$300/month MBG outlay. Any additional Larry expects is his equity investment, recoverable from first revenue. This framework is already in the agreements — do not renegotiate it.

---

## Part VI — Strategic Intelligence

### Government Relationships

- Larry has direct working relationships with RAB procurement officers — not just introductory contacts
- He has relationships with MINAGRI through prior crop production support work (consistent with A0161 activity code)
- USAID Feed the Future Rwanda program: Larry's contacts include procurement decision-makers — this is the donor channel for pilot co-funding
- Mastercard Foundation Rwanda: secondary donor channel, longer procurement timeline than USAID
- Larry explicitly described his RAB access as the primary value he brings — it is real and should not be underestimated

### Data Localization (Larry's Own Analysis)

From Larry's Regulatory document, his own written language:

> "Only Rwanda is strict on data hosting. Other EAC countries (Uganda, Kenya, Tanzania) have data protection frameworks but do not mandate in-country hosting for agricultural data."

This is useful in two ways:
1. It confirms that MBG's data architecture only needs Rwanda-specific hosting compliance for the Rwanda deployment; EAC expansion does not add equivalent burden
2. It is his own acknowledgment — if he later tries to argue data localization as a reason for expanded data rights or ownership claims, this document undermines that position

### Competitive Landscape

- No direct competitor has RICA certification for an AI soil biology platform in Rwanda as of Larry's document preparation date
- Existing RAB tools are manual (physical lab analysis, periodic); no AI-assisted real-time monitoring
- Larry's document notes that international ag-tech companies have approached RAB but none have moved past initial presentations — the RICA/data localization barrier has deterred most

### Trial Location Intelligence

- Eastern Province (drought-affected zones, Rwamagana/Kayonza area): MINAGRI priority — highest likelihood of RAB sponsorship for pilot
- Central Region (Kigali Province surrounds): easier logistics for Larry and James; RAB's research station is here
- Priority recommendation: lead with Eastern Province for pilot proposal (aligns with MINAGRI funding priorities), use Central Region for equipment staging

---

## Part VII — Larry's Non-Negotiables (per his documents)

These are positions he has explicitly stated or structurally embedded across multiple documents.

| Position | Source | MBG Status |
|---|---|---|
| Monthly stipend ($1,500/month) | Execution Plan page 17: "first financial obligation met from any African revenue — non-negotiable" | **Not agreed.** $200/month Director's fee is in agreement. Additional is revenue-dependent. |
| Data hosting in Rwanda | Multiple references | **Partly agreed.** Rwanda-hosted farmer/personal data; analytical models stay with MBG. |
| Exclusivity in Rwanda | MOU and Execution Plan | **Conditionally agreed.** Rwanda exclusivity for defined term in Partner Agreement scope. |
| Client relationships stay with Aqua-Matrix on termination | MOU | **Not agreed and explicitly rejected** in our Partner Agreement and commercial letter. |
| RAB relationships are his proprietary asset | New WHEREAS recital in returned NDA | **Acknowledged in Section 1.1 of NDA** but does not grant post-termination circumvention rights. |

---

## Part VIII — Draft MOU Analysis (Superseded)

Larry submitted a draft Memorandum of Understanding that is structurally incompatible with MBG's framework. **Larry verbally agreed to MBG's terms at the last in-person meeting.** This MOU is superseded. Documented here for reference and to anticipate any re-emergence of these positions in formal agreement negotiation.

| MOU Position | Larry's Ask | MBG's Position | Risk Level |
|---|---|---|---|
| Territory | All 54 African countries | Rwanda + EAC right-of-first-refusal | High — may resurface |
| Duration | Perpetual | 3-year initial + renewal | High — may resurface |
| Client ownership on termination | All client relationships stay with Aqua-Matrix | Clients belong to MBG Ubuzima; Aqua-Matrix has non-compete | High — his core asset protection |
| Revenue flow | Clients → Aqua-Matrix → MBG | MBG Ubuzima invoices clients directly; Aqua-Matrix receives commission | High — cash flow control |
| Termination for cause | 180-day notice, cannot terminate during active procurement | Standard 30/60-day notice | Medium |
| Governing law | Rwanda / ICC Kigali | New Jersey / JAMS New York | Medium — he may re-raise this |
| MBG termination right | For cause only, with strict conditions | Standard termination rights in Partner Agreement | Medium |

**Why this is moot for now:** Larry agreed to MBG's commercial letter framework in the last meeting. The NDA he returned did not attempt to insert any MOU provisions into the NDA text (he only made structural/definitional changes). The MOU positions may resurface during Partner Agreement negotiation — watch for attempts to re-open territory, duration, and client ownership.

---

## Part IX — NDA Redline Analysis

Larry returned the NDA with the following changes. Version he returned appears to be based on an earlier draft (pre our phone number update).

### Changes to Accept

| Location | Change | Disposition |
|---|---|---|
| Larry's party block | NID filled in: 1199180204778146 | Accept — incorporate |
| Larry's party block | Address filled in: KIMIRONKO KK 15 Ave, Kigali | Accept — incorporate |
| Larry's sig block | Name, NID, address, email, phone filled in | Accept — incorporate |
| Aqua-Matrix sig block | "(Sign below if not yet registered...)" note removed | Accept — Aqua-Matrix is registered, note was moot |

### Changes to Push Back On

**Change 1 — Larry's nationality: "Ugandan" → "Rwandan"**

His version changed "Ugandan national" to "Rwandan national." Our prior research from his own submitted documents confirmed Ugandan nationality. His NID could be consistent with Rwandan NIDA format (16 digits, male, 1991), which creates ambiguity. **Action: Ask Larry to confirm nationality and provide passport or national ID card image. Revert to "Ugandan national" until confirmed otherwise. If he is in fact Rwandan or dual-national, update accordingly — but do not accept the change on his say-so alone without documentation.**

**Change 2 — Marlon Weir repositioned from "principal" to "Agent and not representative"**

Our version: "Mr. Ssebagala **and Mr. Weir** are the **principals** of Aqua-Matrix Ltd"  
His version: "Mr. Ssebagala is the **Principal**... Mr. Weir, acting in his **individual capacity as an Agent and not as a representative of Aqua-Matrix Ltd**"

This is deliberate and consequential. It severs Marlon from Aqua-Matrix's entity-level obligations. If Aqua-Matrix breaches, Marlon as a mere "agent" has a defense. Combined with Marlon's absence from the RDB certificate, Larry is structurally limiting Marlon's exposure.

**Action: Revert to "principals." If Marlon cannot be registered as an Aqua-Matrix director/officer before execution, then require a separate Personal Guarantee from Marlon covering Aqua-Matrix's NDA obligations, equivalent to a principal's obligation. Do not accept "Agent and not representative."**

**Change 3 — "exclusive" added to implementation partner description in Recitals**

His version inserts "exclusive" before "authorized implementation partner" in the fourth Recital.

**Action:** This is lower stakes since exclusivity is already scoped in the Partner Agreement. If we accept it, add a qualifier: "exclusive within Rwanda and the East African Community region, for the term and scope set forth in the Authorized Partner Agreement to be negotiated between the Parties." Do not accept an unqualified "exclusive."

**Change 4 — New WHEREAS about Aqua-Matrix's proprietary interests**

Added: "WHEREAS, Aqua-Matrix Ltd possesses and has developed valuable proprietary interests, including but not limited to business relationships, government and institutional contacts, local market intelligence, and operational networks within Rwanda and the East African Community region..."

**Action:** The substance is already covered by Section 1.1 (Rwanda Parties' Confidential Information). This Recital is harmless if the NDA text is unchanged, but it creates interpretive material Larry can use to argue his RAB relationships are pre-existing proprietary assets that survive the non-compete. Accept with a minor clarifying addition to the non-compete (Section 5.1) specifying that his introduction of RAB contacts in connection with the Purpose brings them within the non-compete scope regardless of the pre-existing nature of the relationship.

### Items to Correct (Our Own Errors)

| Location | Issue | Action |
|---|---|---|
| Section 5.2 | Stale name "Mr. Paul and Mr. Weir" (pre-name correction) | Change to "Mr. Ssebagala and Mr. Weir" |
| MBG sig block | Phone shows 973-865-6433 (he used our old draft) | Correct to 201.247.5058 in our working version |

### Address Discrepancy to Resolve

- RDB Certificate: Remera, Gasabo, Kigali
- Larry's sig block for Aqua-Matrix: 1 KN 78 St, NYARUGENGE District, Kigali

These are different Kigali districts. Use the RDB-registered address in the agreement. Nyarugenge may be an office or mailing address but the registered address for contract purposes is Remera, Gasabo.

---

## Part X — Key Risks to Monitor

| Risk | Severity | Status | Trigger |
|---|---|---|---|
| Marlon Weir not on RDB cert | High | Active | Needs resolution before Partner Agreement executes |
| Stipend expectation gap ($1,500 vs $200) | High | Latent | Will surface at Partner Agreement negotiation or when work begins without pay |
| Larry re-raises client ownership on termination | High | Latent | Watch for in Partner Agreement redline |
| Larry re-raises 54-country territory | Medium | Latent | Watch for in Partner Agreement redline |
| Nationality discrepancy (Ugandan vs Rwandan) | Medium | **Resolved** | Confirmed Rwandan — Rwandan passport + Gasabo place of issue on NID. NDA and Director Agreement updated. |
| Aqua-Matrix activity code A0161 too narrow | Medium | Active | Confirm before sub-contract with MBG Ubuzima |
| Revenue projection misalignment | Low | Latent | Use Execution Plan numbers, not Business Plan |
| Larry builds client relationships in Aqua-Matrix name | Medium | Risk register item | His own stated fallback if he perceives circumvention risk — monitor |

---

---

## Part XII — RICA Market Authorization Application (March 2026)

**Status:** Submitted by Larry / Aqua-Matrix. MBG review complete April 24, 2026. Revised version to be submitted after MBG Ubuzima Ltd RDB registration.

Larry submitted a formal Market Authorization Application to RICA (Rwanda Institute for Conservation Agriculture), Bugesera District, Eastern Province, dated March 2026. Submitted under Aqua-Matrix Ltd as "Authorised African Representative of DeepSoilAI (USA)." Signed by Wasswa Larry Ssebagala, General Manager. Contact details on document: xylo@deepsoil.ai and deepsoil.ai (MBG-owned assets — used correctly).

### Strategic Positives

| Finding | Assessment |
|---|---|
| Contact: xylo@deepsoil.ai / deepsoil.ai | MBG's own assets used — confirms alignment and control |
| 3-phase regulatory pathway documented | Accurate: RICA review → RAB field trial → RICA commercial licence |
| Timeline: 9–15 months to commercial licence | Aligns with MBG planning; updated estimate = early 2027 from March 2026 submission |
| Pilot geography: Central + Eastern Province | Matches Larry's own Execution Plan; Eastern Province is MINAGRI drought priority |
| Pricing tiers accurately described | $0 / $3 / $15 / Enterprise — matches MBG commercial position |
| PSTA 5 alignment documented | Strong section — positions DeepSoilAI inside Rwanda's national agriculture strategy |
| Data localization commitment | Consistent with MBG's data architecture position (Rwanda-hosted farmer data) |
| Donor channels named | WFP, IFAD, USAID, GIZ — matches Larry's Execution Plan outreach targets |
| Document quality | High. Demonstrates regulatory literacy and active government engagement. |

### Issues Requiring Correction in Revised Filing

**Issue 1 — MBG Ubuzima Ltd not named (Critical)**
The application was filed before MBG Ubuzima Ltd was registered. The revised filing must name MBG Ubuzima Ltd as the principal Rwanda-registered technology deployment entity. Aqua-Matrix role should be described as "authorized local implementation partner" — not the applicant principal.
- **Fix:** MBG Ubuzima Ltd listed as applicant / principal entity; Aqua-Matrix named as authorized implementation partner under MBG Ubuzima Ltd.
- **Timing:** User registering MBG Ubuzima Ltd with RDB on April 24, 2026. Revised filing after registration number issued.

**Issue 2 — "Authorised African Representative" scope (High)**
Section 1 and cover page describe Aqua-Matrix as "Authorised African Representative" — language implying all 54 countries. MBG's agreed scope is Rwanda exclusivity with EAC right-of-first-refusal.
- **Fix:** Replace with "Authorised Rwanda and East African Community Implementation Partner."

**Issue 3 — Commercial licence timeline understated (Medium)**
Section 8.4 estimates commercial licence by "late 2026." With March 2026 RICA submission and 9–15 month review window, realistic best case is Q1 2027. Filing a target of late 2026 risks credibility with RICA reviewers if the process runs on the normal timeline.
- **Fix:** Update projected commercial licence target to early 2027. This is a conservative, credible commitment.

**Issue 4 — Section 6.6 "owned by Rwanda" data language (High)**
Direct quote from Larry's Section 6.6: "This database — owned by Rwanda, managed through its institutions." This framing attributes IP ownership to Rwanda, which conflicts with MBG's IP position. The data is hosted in Rwanda; MBG Ubuzima Ltd retains IP and licensing rights.
- **Fix:** Replace with: "This national soil intelligence database is hosted within Rwanda's borders, accessible to government institutions under licensing terms, and managed with full regulatory transparency — supporting Rwanda's long-term agricultural data sovereignty."

**Issue 5 — 500,000 farmers by 2030 commitment (Low)**
Ambitious scale claim in a regulatory document. Acceptable if framed as an aspirational PSTA 5-aligned target. No action required unless RICA follows up asking for a binding deployment plan.

### Revised Filing Plan

| Action | Owner | Timing |
|---|---|---|
| MBG Ubuzima Ltd RDB registration | James (user) | April 24, 2026 |
| Revised RICA application drafted | MBG / Larry collaboration | Within 2 weeks of RDB registration |
| MBG Ubuzima RDB number added to revised filing | MBG | After registration |
| Revised filing submitted to RICA | Aqua-Matrix (Larry) as implementation partner | After MBG Ubuzima registration confirmed |

### Regulatory Timeline (Updated)

| Milestone | Estimate | Notes |
|---|---|---|
| RICA application filed | March 2026 (done) | Initial filing by Aqua-Matrix; revised filing pending |
| Revised RICA application filed | May 2026 | After MBG Ubuzima registration |
| RICA review window | 9–15 months from submission | Clock may reset on revised filing |
| RICA commercial licence issued | **Early 2027** | Updated from "late 2026" |
| RAB enterprise license executed | Mid 2027 | 3–6 months post-RICA licence |
| First RAB invoice | H2 2027 | Per realistic Execution Plan |

---

## Part XI — Action Items

Listed in priority order. Updated April 24, 2026.

### Completed
1. ~~**Respond to NDA redline**~~ — Done. Changes incorporated; NDA executed by Larry.
2. ~~**Confirm Larry's nationality**~~ — Resolved. Confirmed Rwandan (passport issued Gasabo). NDA and Director Agreement updated.

### Active / Immediate
3. **James to countersign NDA** — Larry has signed. James must sign and return the executed NDA to Larry. This is the immediate next step.
4. **Register MBG Ubuzima Ltd with RDB** — User registering April 24, 2026. Once RDB number issued, all agreements and the RICA revised filing can be completed with the correct entity.
5. **Build revised RICA application** — After MBG Ubuzima RDB registration. Add MBG Ubuzima as principal, fix scope language, fix data ownership language, update timeline to early 2027. Larry submits revised version.
6. **Send Larry feedback report** — Acknowledge the RICA application, commend the quality, communicate MBG Ubuzima as principal entity, request revised filing after registration.

### Pending
7. **Marlon Weir / RDB** — Either register Marlon as Aqua-Matrix director before Partner Agreement, or draft a Personal Guarantee. Decision: James to engage Marlon directly; handle separately from Aqua-Matrix NDA.
8. **Confirm Aqua-Matrix activity codes** — Larry to confirm A0161 covers technology implementation or file RDB amendment.
9. **Data hosting infrastructure** — MBG to determine Rwanda-compliant hosting solution. This is on MBG's critical path. Options: AWS af-south-1 (Johannesburg, EAC-compliant designation), or Kigali local partner hosting.
10. **Phase 1 RAB license pricing** — Confirm strategy to stay below RWF 50M (~$38K) for direct procurement in Year 1.
11. **Partner Agreement** — Finalize and harden. Watch for Larry re-raising: territory (54 countries), duration (perpetual), client ownership on termination.
12. **Director Agreement** — Finalize execution-ready version. Revenue-contingency clause confirmed.
13. **Commercial letter** — Remove Paid Pilot row (RAB does not do paid pilots per Larry). Confirm data carve-out language. Confirm exclusivity section matches NDA.
14. **Aqua-Matrix address discrepancy** — Confirm with Larry: RDB cert shows Remera, Gasabo; his NDA sig block shows 1 KN 78 St, NYARUGENGE. Which is current operating address?

---

*This document is confidential and proprietary to Micro Bio Grow LLC. Internal strategy use only.*  
*Do not share with Aqua-Matrix Ltd, Mr. Ssebagala, or any external party.*
