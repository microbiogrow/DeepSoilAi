# DeepSoil AI — Platform Vision & Strategic Pillars
> **Historical/planning document** — reflects the state at time of writing, not current mobile status. Current audit: `docs/mobile-app-plan/CURRENT_STATE.md` and active tracker `docs/mobile-app-plan/PROGRESS.md`.

**Document date:** May 28, 2026
**Status:** Living document — v1 (alignment draft)
**Companion to:** [PLATFORM_AUDIT_2026-05.md](PLATFORM_AUDIT_2026-05.md)
**Primary audience:** Internal alignment + government / institutional partners (initial deployment: **Rwanda**).

> The audit describes what we have **built**. This document describes what we are **building toward** and **why**. Where the two diverge, this document wins — the audit becomes a map of what to keep, refocus, defer, or strip.

---

## 1. What DeepSoil AI Actually Is

**DeepSoil AI is a regulatory-grade regenerative agriculture platform** that closes the loop between **biological soil-input production**, **on-farm application**, and **outcome verification** — for individual growers up to entire national agricultural programs.

We are not "garden software with an AI bolted on." We are an **end-to-end biological-agriculture operating system** in which every pillar reinforces the others as a **circle of sustainability**:

> Produce safe biological inputs → apply them on the farm → measure microbial and plant outcomes → feed those outcomes back into better production → and let regulators verify every step along the way.

This circular model is the product. Xylo is the interface to it.

---

## 2. The Five Pillars (Refocused)

The pillars form a closed loop — none of them stand alone, and the value compounds when they run together.

```
            ┌──────────────────────────────────────────┐
            │  5. Regulatory & Compliance Verification │
            │     (the layer that wraps the loop)      │
            └──────────────────────────────────────────┘
                              ▲
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     │                     ▼
┌───────────────────┐         │           ┌───────────────────┐
│ 1. BioBalanced    │         │           │ 3. Microbial Soil │
│    Compost        │────────►│◄──────────│    Tracking       │
│    Production     │         │           │    (Microscope)   │
└───────────────────┘         │           └───────────────────┘
        │                     │                     ▲
        ▼                     ▼                     │
┌─────────────────────────────────────────────────────────────┐
│ 2. Farm & Garden Management (application + outcomes)        │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │
                ┌─────────────┴─────────────┐
                │ 4. Xylo AI                │
                │   (the unifying interface │
                │    and decision engine)   │
                └───────────────────────────┘
```

### Pillar 1 — BioBalanced Compost Production

**The core promise:** any grower — from a smallholder to a regional compost producer — can produce **safe, thermophilic, aerobic biological compost at scale**, guided step-by-step, with the system catching mistakes in real time.

The platform is grounded in established agronomic principles of biological agriculture, including soil food web science. These principles include — but are not limited to — thermophilic safety processing, aerobic decomposition management, carbon-to-nitrogen balancing, soil food web microbial ecology (bacterial-to-fungal ratios, protozoa and nematode presence, microbial succession through compost stages), biological input maturity classification, and the matching of input maturity to plant successional stage (early-stage compost directed to vegetables and pioneer crops, mature compost to perennials and established systems). These principles together drive how production is guided, how batches are staged and labelled, and how deployment decisions are made downstream in Pillar 2.

- Recipe design with C:N and ingredient safety validation.
- Stage-by-stage guidance (build, thermophilic, curing) with maturity classification at each stage.
- Turn logging, temperature & moisture tracking, anaerobic detection, recompost triggers.
- Compost sampling that ties directly into the microbial layer (Pillar 3).
- **Outcome:** a verifiable, repeatable production record per batch — including biological maturity classification.

### Pillar 2 — Farm & Garden Management (Application & Outcomes)

**The core promise:** track where inputs go, what is grown there, and how those plantings perform — so we can connect production decisions to field results.

This pillar is where the agronomic principles from Pillar 1 are put into practice in the field. Application events record which batch went to which bed, the biological maturity classification of that batch, and the plant successional stage of what was grown there — among other deployment factors. Over time this builds an evidence base linking the full set of production and matching decisions to crop outcomes.

- Garden beds, plantings, plant species, biosystems / guilds.
- Application events: which compost batch went to which bed, matched against plant successional stage.
- Plant performance, pest / disease records, harvest outcomes.
- This pillar is the **bridge** between what was produced (Pillar 1) and what the soil and plants actually do (Pillar 3).

### Pillar 3 — Microbial Soil Tracking (Microscope Layer)

**Promoted from "feature" to first-class pillar.** This is one of our strongest differentiators.

This pillar is the operational implementation of soil food web science within the platform — direct observation and classification of the microbial community (bacteria, fungi, protozoa, nematodes, micro-arthropods) in compost batches and in field soil, before and after biological input application. It produces the hard biological evidence that the rest of the platform's claims rest on.

- USB-microscope-based microbial sampling (DeepSoil Lab desktop).
- Pre-application soil baselines, post-application change tracking.
- Compost-sample microscopy ties microbial life back to the producing recipe + turn history.
- Bacterial-to-fungal ratio tracking, organism class identification, and microbial succession analysis across the compost stages.
- **Outcome:** hard, media-backed evidence of microbial change over time, per bed and per batch — the data layer regulators and agronomists can trust.

### Pillar 4 — Xylo AI (Unifying Interface & Decision Engine)

**Xylo is what makes us DeepSoil AI.** It is not a chatbot; it is the lens through which users understand their own data across the other four pillars.

- Grounded in the user's own pile, bed, planting, sampling, and microscopy data.
- RAG over our curated regenerative-ag knowledge base.
- Guides production, flags risk, explains microscope findings, and translates regulatory requirements into plain-language next steps.
- Surfaces alerts to both the grower **and** (where authorized) the regulator.

### Pillar 5 — Regulatory & Compliance Verification

**The newest pillar — and the one that unlocks government / institutional deals (starting with Rwanda).**

The thesis: governments want to encourage biological, regenerative agriculture, but they cannot do so safely without **verification** that producers are doing it correctly. We are that verification layer.

What this pillar provides:

1. **Production compliance** — every compost batch carries a tamper-evident production record (recipe, turns, temperature curve, moisture, sampling). The system knows whether the batch hit thermophilic targets correctly.
2. **Producer certification** — batches and producers can be flagged as compliant / non-compliant against a configurable national standard.
3. **Early-warning dispatch** — when a producer is making repeated mistakes, regulators are notified so they can dispatch help (extension officers, agronomists) **before** unsafe material reaches the land.
4. **Sanction trail** — repeat offenders are visible, with a full evidence record.
5. **Regional outcome tracking** — by combining microscope and soil-sampling data across farms, regulators can identify problem regions, trace plant / pest issues back to non-compliant inputs, and target interventions where they actually matter.
6. **Closing the loop** — when a non-compliant batch is applied and downstream plants suffer, the system shows the line from production failure → application → field outcome. Cause and effect, traceable.

This pillar is what transforms us from a grower tool into **national agricultural infrastructure**.

---

## 3. The Circle of Sustainability (How the Pillars Work Together)

A concrete walkthrough — the loop a country like Rwanda actually buys:

1. **Farmer / producer** builds a compost batch in the system. Pillar 1 guides them and records every turn, temperature, and moisture reading.
2. **Microscope sampling** (Pillar 3) is taken from the finished compost. Microbial profile is logged against the batch.
3. **Farmer applies** the batch to specific garden beds. Pillar 2 records the application event.
4. **Post-application soil sampling** (Pillar 3 again) shows microbial change in those beds over time.
5. **Plantings** in those beds are tracked through harvest (Pillar 2). Performance, pest, and disease data are recorded.
6. **Xylo** (Pillar 4) interprets all of this for the farmer — "your last batch underperformed thermophilic targets; the beds where you applied it are showing X."
7. **Regulator** (Pillar 5) sees the same evidence, aggregated regionally. Compliant producers are certified. Non-compliant ones get help dispatched. Repeat offenders are sanctioned. Regions with declining microbial health are flagged for intervention.

Every loop run **improves** the next batch and **proves** the system is working.

---

## 4. Re-aligning the Audit Against the Vision

This is the first pass at separating **core**, **supporting**, **deferred**, and **strip / downgrade** based on the refocused pillars. Subject to ongoing molding.

### 4.1 Core — directly serves a pillar, keep and invest

| Capability (from audit)                                   | Pillar      |
| --------------------------------------------------------- | ----------- |
| Compost piles, recipes, cookbook, turn logging            | 1           |
| C:N safety validation, anaerobic detection / recompost    | 1           |
| Compost sampling                                          | 1 + 3       |
| Temperature / moisture sensors (incl. Govee IoT)          | 1 + 5       |
| Garden beds, plantings, plant species                     | 2           |
| Soil samples, soil compaction, analysis                   | 2 + 3       |
| Biosystems / guilds                                       | 2           |
| DeepSoil Lab desktop (microscope, slides, frames, grid)   | 3           |
| Cloud sync for microscope media                           | 3 + 5       |
| Xylo: streaming, RAG, MCP tools, farm context             | 4           |
| Knowledge base ingestion (PDF / DOCX / CSV)               | 4           |
| Enterprise compliance routes, audit logging, notifications| 5           |
| Web push notifications                                    | 4 + 5       |
| Multi-tenant context (workspace isolation)                | 5           |
| Web app (Next.js) — primary client                        | All         |
| Backend API gateway + Supabase + RLS                      | All         |

### 4.2 Supporting — keep, but secondary

- Stripe / token / billing engine, auto-recharge, dynamic pricing — **business model layer**, not a pillar. Keep for individual / commercial users; may be **bypassed entirely** for government deployments (gov pays at the program level, not per token).
- Admin panels, calendar, slides / frames UI.
- Reports & analytics.

### 4.3 Deferred — on the backburner, do not invest right now

- **DeepSoil Mobile (v1)** — historical; earlier ~95% claim was overstated. Treat as backburner, not “almost done.”
- **DeepSoil Mobile v2** — early scaffold; **active compost-first rebuild**, not paused (see `docs/mobile-app-plan/`).
- Consultant features.
- Xylo gamification (knowledge points, avatar progression, level-up).
- Ollama self-host path — keep documented, defer rollout unless a deployment requires it.

### 4.4 Strip / downgrade candidates

Pending review — to be discussed in the next molding pass. Likely candidates to formally retire or merge:

- Anything duplicated between mobile-v1 and mobile-v2.
- Marketing-style routes / pages not aligned with the gov pilot narrative.
- Per-feature token metering on flows that should be free for compliant producers.

### 4.5 Hardware IP product lines

Unchanged: **Compostobot**, **StagePilot**, **XyloDrone** remain in IP / design stage. They extend the pillars (Compostobot → Pillar 1; XyloDrone → Pillars 2 + 5 regional monitoring; StagePilot → Pillar 2). No production code work right now.

---

## 5. The Rwanda Deal — How To Talk About Us

**One-sentence pitch (gov audience):**

> DeepSoil AI gives a national agricultural program the tools to teach its farmers to produce safe biological soil inputs at scale, verify that they did it correctly, track the effect on the land and crops, and intervene early when producers go off-spec — all on one regulatory-grade platform.

**Three-bullet version:**

- **Produce safely.** Guided, verifiable thermophilic compost production from any farmer or producer.
- **Verify and certify.** Every batch carries a tamper-evident production record; regulators see compliance in real time and can dispatch help before unsafe material reaches the land.
- **Track outcomes nationally.** Microscope-backed microbial data plus field performance lets the program see what is working, region by region, and act on it.

**What we are NOT pitching to Rwanda (yet):**

- The token / Stripe economy.
- Mobile apps (until rebuilt aligned with the vision).
- Consultant / gamification features.
- Hardware product lines (mention as roadmap only).

---

## 6. Open Questions for the Next Molding Pass

1. **Compliance schema** — what does a "compliant batch" formally look like (temperature curve targets, hold time, moisture range, sampling cadence)? Needs to be configurable per jurisdiction.
2. **Regulator role** — do we need a new user role / dashboard distinct from `admin`, or does enterprise compliance already cover it?
3. **Certification artifact** — what does the "batch certificate" look like (PDF? signed JSON? QR code on the finished compost)?
4. **Dispatch workflow** — how do early-warning alerts route to extension officers? In-platform, SMS, both?
5. **Regional aggregation** — at what geographic granularity (district, sector, cell, farm) do we aggregate microbial / soil / plant outcome data?
6. **Mobile strategy reset** — is the gov pilot web-first / kiosk-first, or do we need a re-scoped lightweight mobile/PWA for field officers and farmers?
7. **Data sovereignty** — where does Rwandan data physically live? Affects Supabase region, storage, and Xylo provider choices.
8. **Pricing model for governments** — program-level licensing vs. per-producer vs. per-batch certified.

---

## 7. Next Documents To Produce

Once this vision is locked, we should generate:

1. **Pillar deep-dives** — one doc per pillar, defining scope, current state, target state, and gap list.
2. **Rwanda pilot scope doc** — exactly what we deliver, on what timeline, against which pillars.
3. **Compliance / certification spec** — the formal definition of a compliant batch and the certification artifact.
4. **Regulator dashboard spec** — Pillar 5's primary UI.
5. **Re-prioritized roadmap** — folding the "Core / Supporting / Deferred / Strip" decisions above into a dated plan.
