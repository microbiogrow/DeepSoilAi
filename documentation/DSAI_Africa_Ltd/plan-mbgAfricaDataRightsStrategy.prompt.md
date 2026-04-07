# MBG Internal — Rwanda Data Rights Strategy
### INTERNAL USE ONLY — Do Not Share with Partners or RAB | March 2026

---

> **Confidentiality:** This document is for MBG principals only. It contains negotiating strategy, legal positioning, and commercial intelligence regarding data rights that must not be disclosed to Mr Paul, Mr Weir, the RAB, or any external party.

---

## Default Position — Silent Full Rights First

**Before deploying any of the strategy, tiered framework, or concessions in this document, MBG's default is to attempt to secure full, unrestricted rights to all platform-generated data in the first contract draft — without proactively raising the subject of data ownership at all.**

The approach is as follows:

1. **Do not volunteer the data rights discussion.** The first draft of the RAB Enterprise License Agreement, the Aqua-Matrix Ltd Partner Agreement, and the MOU should include MBG's data ownership clause (see Clause 1 and Clause 2 in the Contract Language Requirements section below) as standard boilerplate — presented as a routine platform licensing term, not as a negotiating point. Do not draw attention to it. Do not introduce it in conversation.

2. **If no one contests it, it becomes the agreement.** Many government procurement teams do not scrutinize platform data clauses closely, particularly in early-stage MOU and pilot agreements. If the RAB signs without objection, MBG holds full rights to all data generated through the platform — not just the tiered structure, but all of it. This is the best possible outcome and should not be traded away preemptively.

3. **Only deploy this playbook if the RAB or Aqua-Matrix Ltd specifically contests the data clause.** If a pushback is received — whether in contract redline, verbal objection, or formal written response — then and only then should MBG begin applying the tiered framework, the concession sequence, and the response scripts documented below.

4. **Do not mention data licensing, carbon markets, or aggregate data value in any external conversation.** These are internal revenue strategies. If MBG proactively explains why it wants data rights (carbon credits, data licensing), it signals commercial intent and will trigger a demand for revenue sharing or joint ownership. Say nothing. The clause is standard platform infrastructure language. That is the only framing needed externally.

**In summary: put the full rights clause in the document, say nothing, and only negotiate if challenged. If challenged, follow the protocol below.**

---

## Why This Matters

The data generated through the DeepSoilAI platform in Rwanda is the foundation of every future revenue angle beyond the core enterprise license:

- **Verra VCS Carbon Credits** — requires a historical dataset of verified soil carbon baselines and biological practice records (VM0042 / VM0021 methodology). Without the data rights clause, MBG cannot register a project with Verra.
- **Regional Data Licensing** — aggregate Rwandan soil intelligence is commercially valuable to agri-chemical companies, crop insurance providers, climate research institutions, and development banks. None of this is possible without MBG holding the commercial license on the aggregate data.
- **AI Model Training and LLM Development** — DeepSoilAI's image analysis engine, organism detection models, compliance scoring algorithms, and any future custom LLMs or foundation models require real-world field data to train, fine-tune, and validate. Rwandan soil biology profiles, compost production records, temperature logs, process-step data, and microscope imagery expand and sharpen MBG's AI capabilities for the entire EAC market and every future deployment. Losing training rights on this data reduces the value of the product everywhere. MBG must retain the unrestricted right to use all platform data — including imagery, analysis results, operational records, and derivative datasets — for training, developing, and improving any AI/ML system, including large language models, computer vision models, and domain-specific analytical tools.
- **Platform Valuation** — a proprietary geo-anchored soil biology dataset covering a full national deployment is a significant enterprise asset. It raises the platform's value in any future investment, partnership, or acquisition conversation.

**The data rights clause is not a negotiating chip. It is a business-critical Day 1 requirement.**

---

## The Core Legal Position

MBG's position in every contract (RAB, Aqua-Matrix Ltd, or any future client) must establish the following clearly:

> *All anonymized, aggregated, and de-identified data generated through the DeepSoilAI platform — including regional averages, seasonal trends, biological baselines, crop-type correlations, imagery, operational records, and model training derivatives — is owned by and licensed exclusively to Micro Bio Grow LLC for all commercial purposes, including but not limited to the training, development, and improvement of artificial intelligence models, machine learning systems, large language models, and computer vision systems. Identifiable farm-level records remain private to the relevant farmer and the RAB in accordance with Rwandan data protection law.*

This framing must:
1. Differentiate **identifiable data** (farmer-owned / RAB-controlled) from **aggregate/anonymized data** (MBG-owned commercial asset)
2. Explicitly grant MBG a **perpetual, irrevocable, commercial license** on the aggregate dataset
3. Survive contract termination — even if the RAB ends the agreement, MBG retains rights over data collected during the term

---

## Data Tier Framework

Break all platform data into four tiers in every contract. This is the framework to offer when the data rights clause is challenged.

### Tier 1 — Identifiable Farm Records
**What:** Individual farmer identity, GPS coordinates, specific plot-level results, certification status linked to named operators.

**Who controls:** The RAB (as the licensing authority) and the individual farmer (as data subject). MBG is a data processor only, not a data controller, for this tier.

**MBG's right:** Process and store; no commercial use; no sharing; no cross-border transfer of identifiable records.

**Why this concession is safe:** This is the data the RAB will fight hardest to protect. Conceding it costs MBG nothing commercially — there is no meaningful revenue model built on individual farm identities. Conceding this tier upfront removes the RAB's most emotionally charged objection.

---

### Tier 2 — De-identified Scientific and Operational Data (MBG's Core AI Training Asset)

**Critical internal note:** The previous framing of this tier as "anonymized aggregate data" (national averages, regional statistics) understated what MBG actually needs and overstated how much precision must be sacrificed. MBG's AI models are trained on **sample-level scientific data** — individual measurements, images, and readings at specific locations — not compiled statistics. Aggregate summaries are useful commercially but are NOT the core AI training substrate. This tier must be negotiated accordingly.

**What this tier includes:**

*2A — Sample-Level Biological Measurements (de-identified)*
Individual sample records stripped of all personal identifiers. The GPS coordinate of the sample point, the biological measurements, and the full metadata remain intact. Specifically:
- GPS coordinates of soil and compost sample collection points
- Organism counts per sample (bacteria, fungi, nematodes, protozoa, actinomycetes)
- Fungal hyphal width and mycelial network measurements
- Compost pile temperatures (at multiple depths and intervals), aeration logs, input material records, process-step data
- pH, moisture content, electrical conductivity, carbon:nitrogen ratio, nutrient panel results
- Sample date, time, field conditions, equipment used, technician method flags (no names — method codes only)

*2B — Microscopy and Visual Biology Media*
Images and tagged media generated by the platform's microscopy module and camera peripherals. These are images of microorganisms — not of people. They are scientific specimens, not personal data:
- Microscope images of soil organisms (bacteria, fungi, nematodes, protozoa) with associated organism identification tags and scoring outputs
- Fungal colony and hyphal imagery used for width measurement and classification training
- Compost visual quality records (colour, texture, particle size, moisture appearance)
- All AI-generated organism detection bounding boxes, classifications, confidence scores, and model annotation outputs
- Time-series image sequences showing biological change over a sample lifecycle

*2C — XyloDrone and Aerial Field Data*
GPS-mapped aerial imagery, video, and field data captured by MBG's XyloDrone platform during contracted deployments. This data is generated by MBG-owned or MBG-licensed equipment and is MBG's proprietary IP regardless of where the drone operates:
- Overhead video and imagery of field coverage areas (GPS-tagged)
- Plant canopy density, above-ground biomass proxy measurements, and growth-stage classification outputs
- Time-series aerial sequences for growth monitoring and field change detection
- Georeferenced field mapping outputs — above-ground plant biology spatial maps
- Integration data linking aerial observations with sample collection points (above-ground/below-ground biological correlation dataset)

XyloDrone data does not constitute "personal data" under any data protection framework. It is imagery of crops and soil, not of identifiable individuals. It is not subject to Rwanda's cross-border transfer restrictions.

*2D — Regional and National Aggregate Statistics*
Province-level averages, national biological baselines, seasonal compliance trend summaries. These are further aggregated from 2A and are valuable for external commercial licensing and carbon market registration, but are too imprecise to serve as AI training data on their own.

---

**Who controls:** MBG LLC holds an exclusive, irrevocable, perpetual commercial license over all Tier 2 data across all sub-categories (2A through 2D).

**MBG's right:** Publish, license, train AI models (including organism detection models, biological balance scoring systems, LLMs, computer vision systems, and any domain-specific analytical tools), sell to third parties, use in carbon market project registration, integrate into XyloDrone and any other MBG product, and use in any other commercial application.

**Why this is NOT personal data under Rwanda Law 058/2021:**
Rwanda's law (mirroring GDPR design) defines personal data as information that relates to an **identified or identifiable natural person**. Sample-level scientific data fails this test entirely:
- A GPS coordinate of a soil sample point identifies a location in a field, not a person. Farm field locations are not biometrically or uniquely linked to individuals in the way that health records or financial data are.
- Bacterial counts, fungal widths, pH readings, compost temperatures, and organism imagery are properties of biological systems, not of any human being.
- Microscopy images show microorganisms — they contain no biometric data about any person.
- The only way any of this data implicates personal data law is if it is stored WITH a farmer's name or registration number in the same record. Once the platform strips the operator/client linkage before AI training extraction, no personal data obligation applies.

MBG's data architecture must enforce this at the extraction layer: the platform stores a linkage between sample records and client accounts (for the RAB's operational use). MBG's AI training pipeline extracts sample records WITHOUT the client linkage. The training dataset contains scientific measurements + GPS coordinates + imagery only.

**Why MBG must hold this:** Sample-level scientific data is the substrate the AI models are actually trained on. Without GPS-tagged microbial measurements, the soil biology spatial mapping capability cannot be built. Without longitudinal sample-level records, seasonal and regional intelligence models cannot be developed. Without the above-ground/below-ground integration between XyloDrone field maps and sample collection points, the biological correlation dataset — MBG's most differentiating analytical asset — cannot exist. Provincial averages alone do not train a useful AI system.

**How to frame this to the RAB:** *"The data MBG uses to improve the AI is scientific — bacteria counts, fungi measurements, temperature readings at sample points, microscope images of soil organisms. No farmer's name, ID, or personal information is in any of it. We train our models on the same kind of data a soil biology researcher would publish in a scientific journal: measured biological properties at mapped field locations. That is how the AI improves at recognising biology specific to Rwandan soils and East African agricultural conditions — which makes the analysis more accurate for the RAB and every farmer on the platform."*

---

### Tier 3 — Platform Performance and Usage Metadata
**What:** System logs, API call volumes, feature usage patterns, device performance telemetry.

**Who controls:** MBG LLC — no dispute expected.

**MBG's right:** Full ownership and commercial use. Used for platform improvement, reliability, product development, and AI/ML model training and optimization.

---

### Tier 4 — Certification and Compliance Records (Institutional)
**What:** Certified batch records, compliance audit logs, threshold event history — as institutional records generated by the RAB's use of the platform.

**Who controls:** The RAB as institutional operator. MBG stores and maintains; the RAB has full access and export rights.

**MBG's right:** MBG retains anonymized copies for model training and aggregate reporting (Tier 2 treatment). The RAB cannot unilaterally delete or modify historical certification records.

**Why:** Certification record integrity protects MBG from liability if a prior certification is retroactively disputed. The audit trail must remain intact.

---

## Objection Scenarios and Response Strategy

### Scenario A — RAB asserts "Rwandan soil data is a national asset and cannot be commercially licensed to a foreign company"

**Root cause:** Data sovereignty concern, common across African government technology deals.

**Response — Lead with Tier 1 concession:**
> *"We agree entirely. Individual farmer data and plot-level records belong to Rwandan farmers and are controlled by the RAB in accordance with Rwandan law. Our platform enforces this by design — that data never leaves Rwanda's regulatory control. What we hold a commercial license on is the anonymized aggregate — the compiled national picture that has no individual farmer behind it. No country that has deployed a national agriculture platform has found this arrangement to conflict with data sovereignty."*

**If pushed further → Offer data residency commitment:**
> *"In addition, we are prepared to commit that all raw data resides on infrastructure physically located within Rwanda or the East African region. The data never leaves the region. A Rwandan entity [Aqua-Matrix Ltd] handles all local data processing under Rwandan data protection law."*

**Walk-away:** MBG must retain the Tier 2 commercial license. Do not agree to RAB ownership of aggregate data under any framing.

---

### Scenario B — RAB accepts the framework but wants revenue sharing on commercial use of the data

**This is actually a favorable outcome — it converts a blocker into alignment.**

**Response:**
> *"We're open to discussing a data revenue participation structure once the platform is live and aggregate data has reached sufficient scale to have commercial value. Early in the deployment, there is no aggregate value to speak of. We'd propose building the technical and legal foundation now, and revisiting the commercial terms for data licensing in Year 3 once a meaningful dataset exists."*

**Offer (if needed to close the MOU):** 5–8% of net revenue MBG receives from Rwandan data licensing, paid annually, capped at $50,000/year in the early years. Document this as a "Data Revenue Participation Right" in the contract addendum — not in the main license agreement body — so it can be negotiated separately without delaying the main deal.

**Internal target:** Hold this entirely in reserve for Phase 2 (National License) negotiations, not Phase 0 (MOU). Do not volunteer it in the pilot conversation.

---

### Scenario C — Aqua-Matrix Ltd asks whether they can independently collect or hold data

**Root cause:** They may wonder if controlling data gives them leverage or income.

**Response:**
> *"Aqua-Matrix Ltd's role is to operate and support the platform — all data flows through DeepSoilAI's infrastructure, which MBG operates. Aqua-Matrix Ltd does not independently collect, store, or commercialize data. However, Aqua-Matrix Ltd can be formally designated as MBG's local Data Processing Agent under Rwandan data protection law — which gives them a meaningful, formal statutory role in the data governance structure without creating a separate data owner."*

**Why this works for them:** It elevates Aqua-Matrix Ltd's formal role (Data Processing Agent is a defined legal designation under Rwanda's 2021 data protection law), satisfies any local processing requirement, and gives them something credible to point to — without giving them data ownership or any independent commercial rights over the data.

**Do NOT allow:** Aqua-Matrix Ltd to collect data through independent channels (e.g., their own mobile forms, parallel spreadsheets, or third-party apps) that sit outside the DeepSoilAI platform. This creates a competing dataset and fragments the asset. If this is raised, shut it down gently but clearly.

---

## Aqua-Matrix Ltd as Local Data Processing Agent

This is the recommended model for satisfying Rwandan data protection law while keeping all commercial rights with MBG.

**Under Rwanda's Law No. 058/2021 on the Protection of Personal Data and Privacy:**
- A **Data Controller** determines the purposes and means of processing personal data (this is MBG for platform-generated data)
- A **Data Processor** processes personal data on behalf of the controller (this is Aqua-Matrix Ltd for data handled locally)

**Practical effect:**
- Aqua-Matrix Ltd is formally named as MBG's Data Processor in Rwanda in the Authorized Implementation Partner Agreement
- Aqua-Matrix Ltd must process data in accordance with MBG's data processing instructions (documented in a Data Processing Addendum)
- Aqua-Matrix Ltd cannot use the data for any other purpose and cannot sub-process to another party without MBG's consent
- This satisfies the RAB's likely requirement that a Rwandan entity be involved in local data processing
- This does NOT give Aqua-Matrix Ltd any data ownership, commercial rights, or independent access to the aggregate dataset

**Add to MBG-Aqua-Matrix Ltd agreement:** A Data Processing Addendum (DPA) defining:
- Categories of personal data Aqua-Matrix Ltd may access (Tier 1 operational data only, for support purposes)
- Prohibition on processing data for any purpose other than platform support
- Security requirements
- Data return/deletion obligations on contract termination
- Audit rights (MBG can audit Aqua-Matrix Ltd's data handling)

---

## The Localization Problem — How Rwanda's Data Law Affects MBG's Rights

### The User's Concern — Correctly Framed

Rwanda's Law No. 058/2021 (Article 24) restricts cross-border transfer of **personal data** — data that can be linked to an identified or identifiable individual. This creates a real question: if the data must stay in Rwanda, and Rwandan parties (farmers, the RAB) are the data subjects and controllers of their data, how can MBG legitimately USE that data for AI training, carbon market development, and commercial licensing?

The answer is a two-part legal architecture, and the localization requirement is actually an **argument MBG should use, not avoid.**

---

### The Critical Legal Distinction

**The localization restriction applies to personal data. It does not apply to scientific measurement data that cannot be linked to any identifiable person.**

Rwanda's Law 058/2021, consistent with GDPR-derived frameworks, defines personal data as information that relates to an identified or identifiable **natural person**. What MBG primarily needs for AI training — GPS coordinates of sample points, microbial counts, fungal width measurements, compost temperatures, microscopy images of organisms, XyloDrone aerial field data — does not relate to any natural person. It is scientific data about soil biology. The cross-border transfer restriction therefore **does not apply to the data MBG actually needs**, as long as the personal identifier linkage is removed before extraction.

This means:
- Identifiable client records (Tier 1): STAY in Rwanda. Controlled by RAB and farmers. MBG processes only.
- Scientific and operational data (Tier 2A/2B/2C): NOT personal data under Rwanda law. GPS sample coordinates, biological measurements, microscopy images of organisms, and XyloDrone field imagery can cross Rwanda's border freely because they do not identify any natural person. **The legal key is stripping the operator/client linkage at the extraction layer, not aggregating the data into regional averages.**

**The de-identification architecture, not the aggregation standard, is the legal fulcrum.** MBG must confirm with Rwandan counsel that removing the operator/client account linkage from sample records is sufficient to render the data non-personal under Law 058/2021 — which it should be, since a GPS coordinate and a fungal count cannot identify anyone.

---

### The Two Mechanisms MBG Needs

**Mechanism 1 — Scientific Data Use License from RAB (in the Enterprise License Agreement)**

Rather than relying entirely on a boilerplate ownership claim, MBG should include a formal **Scientific and Operational Data Use License** as a named component of the RAB enterprise agreement. This is a license RAB knowingly grants MBG to use de-identified scientific data generated through the platform for:
- AI model training and improvement (organism detection, biological balance scoring, spatial soil analysis, XyloDrone integration)
- Carbon market project registration (Verra/Gold Standard)
- Regional and global data licensing to third parties (agri-chemical companies, crop insurance providers, research institutions)
- Development of new products and analytical tools

**Why this is better than boilerplate:** It converts what might look like a unilateral IP grab into a structured, bilateral grant. RAB is actively giving MBG this right as a named term. This is far harder to challenge or unwind later than a boilerplate clause no one read.

**Framing to RAB:** Do not use the word "license" in the pitch. Frame it as: *"Under this agreement, all personally identifiable data is Rwanda's — it stays here and RAB controls it. The scientific picture — the biological measurements, the soil mapping data, the imagery of the organisms in your soil — is what MBG uses to make the AI better. This is how the platform improves specifically for Rwandan soils and East African conditions, not as a generic global model."*

**Mechanism 2 — RICA-Approved Data Flow Protocol (part of the RICA registration dossier)**

The RICA registration process (the one that triggers the $3,000 Tier 1 milestone) should explicitly document MBG's data architecture and the flows that cross Rwanda's border. RICA formally approving this protocol gives MBG **government-backed regulatory authorization** for its data use rights — the strongest possible legal basis.

The RICA dossier data flow map should show:
- What data stays on Rwanda-hosted infrastructure (Tier 1 identifiable client records): **never leaves Rwanda**
- What processing logic runs locally (the de-identification engine that strips client/operator linkage from sample records before AI training extraction): **runs in Rwanda**
- What Tier 2 scientific data looks like after de-identification and why it is not personal data: **attached technical specification confirming no natural person is identifiable from the extracted dataset**
- What MBG exports and uses globally (Tier 2A/2B/2C scientific and operational data, XyloDrone data): **approved for cross-border use under RICA Protocol [reference number]**

This is why Paul's RICA dossier work is more valuable than it might appear on the surface. The Tier 1 milestone payment reflects the fact that a well-drafted RICA submission is also the legal gateway to MBG's entire downstream data strategy.

---

### "Compute in Rwanda, Export Insights" — The Technical Architecture

If Rwanda's government ever takes a stricter position on data flows (unlikely at the pilot stage, but possible as the market scales), MBG has a technically sound fallback architecture:

1. **AI model training runs on Rwanda-hosted infrastructure** using the locally stored dataset.
2. The **trained model weights and improvements** — which contain no personal data and no raw records — are transferred to MBG's global infrastructure.
3. Rwanda's data never leaves Rwanda. MBG's AI capabilities improve from Rwanda's data. Rwanda benefits from a model trained specifically on its soil biology.

This architecture is legally unassailable under Law 058/2021 because nothing personal crosses a border. It is also commercially powerful because it creates a **Rwanda-specific AI model** that is demonstrably more accurate for the East African market than any generic global product — a strong renewal and expansion argument.

---

### How to Use the Localization Argument Offensively in RAB Conversations

When data sovereignty is raised by RAB (or if it is raised by RICA during the registration review), respond with this framing before conceding anything:

> *"Rwandan law on data protection is actually what makes our model work in Rwanda's favor here. Law 058 controls personal data — and we agree completely that individual farmer data and plot-level records are personal data. They never leave Rwanda by design. What we use globally is the aggregated, anonymized soil intelligence picture — which under the same law is no longer personal data once properly de-identified. Our RICA registration dossier includes the exact anonymization standard we apply, which we're happy to share with the Board. This isn't us working around Rwandan law — it's us complying with it precisely."*

This reframes the conversation from "foreign company trying to extract our data" to "foreign company complying with our law and building better AI on our terms."

---

### What This Means for the Paul/Aqua-Matrix Negotiation

Paul's Data Development Milestone Package (specifically the $3,000 Tier 1 RICA dossier payment) is not just about regulatory compliance — it is specifically about getting RICA approval for MBG's data flow architecture. The RICA dossier Paul delivers must include a data flow map and anonymization standard that protects MBG's ability to legally use Rwandan data going forward.

This should be made explicit to Paul **only** in the context of the RICA submission work — not as a strategic disclosure. The framing:

> *"The RICA submission needs to include a section on how platform data is handled — what stays in Rwanda, what doesn't, and the technical standards that apply. That's part of why the dossier work has real value to us — it's not just a compliance checkbox. If you can work with our technical team to make sure that section is airtight, the milestone payment is well-earned."*

Do NOT disclose that MBG's downstream carbon, licensing, or AI training revenue depends on this RICA approval. That is an internal strategy note only.

---

## Data Residency Options

If data residency becomes a requirement (from the RAB or from Rwandan law), the following options are available in order of MBG's preference:

| Option | Description | MBG Cost | Protects MBG? |
|---|---|---|---|
| **A — East African AWS/GCP region** | Store data in an AWS Africa (Cape Town) or GCP (Johannesburg) region | Low — change config | Yes — MBG controls |
| **B — Rwanda-specific hosting** | Rwandan local hosting provider (e.g., RwandaOnline, MTN Business) | Medium — local vendor relationship needed | Partially — MBG still controls data, but complex SLA |
| **C — RISA National Data Centre (preferential access)** | Rack space at Rwanda Information Society Authority's national data centre, negotiated as part of tech partnership | Potentially low/free if negotiated correctly | Yes — MBG controls its own rack; RISA manages facility |
| **D — Dedicated on-premise server at RAB** | Physical server at RAB offices | High — hardware, maintenance, onsite support | Risky — physical access risk, harder to control |

**Recommendation:** Lead with Option A. It is technically credible ("data resides in the African region"), commercially practical, and keeps MBG in full control of the infrastructure. If the RAB specifically mandates Rwanda-sovereign hosting, negotiate Option C (RISA) before falling back to Option B. Only accept Option D with a minimum 5-year contract term and a cost-sharing arrangement.

---

### Using the Localization Requirement as Leverage

**The user's strategic insight:** If Rwanda imposes a data localization requirement on MBG, Rwanda is creating a compliance cost that MBG would not otherwise have. That cost burden should be recognized in the deal structure — and it gives MBG real leverage to negotiate infrastructure support, contract terms, or cost offsets.

MBG should frame localization compliance as a commitment it is actively making on Rwanda's behalf:

> *"We're investing in Rwanda-hosted infrastructure because Rwandan law requires it and because we believe in keeping Rwanda's data in Rwanda. That infrastructure investment is real and ongoing. What we're asking for is a partnership structure that reflects that: either government infrastructure support at preferential rates, or contract terms that make the investment viable over the medium term."*

**Specific asks MBG can make using localization as the hook:**

1. **RISA data centre access** — Rwanda's national ICT infrastructure body has mandate to support digital economy development. Request formal Technology Partnership status that includes preferential rack space or data centre access. This costs RISA nothing meaningful but saves MBG a meaningful hosting bill.

2. **Minimum contract term** — If MBG must build Rwanda-hosted infrastructure, the RAB contract must run for a minimum of 5 years (not 3) to amortize the investment. Frame this as "we're building for the long term here — we need the contract to reflect that."

3. **Annual upfront payment** — Infrastructure costs are front-loaded. Annual upfront payment (vs. quarterly) improves MBG's cash position and partially offsets the infrastructure investment. Reasonable to request this in any deal that involves localized hosting.

4. **Deployment readiness payment** — A one-time pre-deployment payment to cover infrastructure setup, local configuration, and compliance certification costs. Frame as "setup and localization fee" — industry standard for government platform deployments.

**What NOT to do:**
- Do not suggest Rwanda's localization requirement is unreasonable or burdensome. Frame every reference to it as MBG choosing to invest in Rwanda's infrastructure.
- Do not use the word "cost" when negotiating this with RAB. Use "investment" and "infrastructure commitment."
- Do not threaten to not localize — MBG needs the deal and needs the data. Localization is a cost worth absorbing if the deal is priced correctly.

**Walk-away:** MBG should not accept Option D (on-premise at RAB offices) without a minimum 5-year term AND either a deployment readiness payment OR confirmed RISA/government infrastructure support. Option D without those protections creates operational hostage risk.

---

## Drafting Principle — What to Specify, Where, and How Much

### The Core Question

MBG's AI training needs are specific: GPS-tagged sample records, microbial measurement data, microscopy imagery of organisms, XyloDrone video and field mapping. Should these be explicitly listed in the contract, or does calling them out invite scrutiny that silent boilerplate avoids?

**Answer: enumerate in the definition, not in the conversation. Never explain the commercial purpose unprompted.**

The distinction is between:
- **Scope** (what data types the clause covers) — enumerate in the contract. This is legal protection. Standard IP licensing language lists data types. It does not raise flags.
- **Purpose** (what MBG intends to do with each type commercially) — never volunteer this in any external conversation, dossier, or negotiation. The contract clause says "any lawful commercial purpose including AI training." That is sufficient. MBG does not need to explain globally-licensed soil AI models or carbon market strategies to the RAB.

---

### In the Contract (RAB Enterprise Agreement)

Keep Clause 1(b) as drafted. The "Scientific and Operational Data" definition enumerates data types using "including without limitation" — this is standard legal drafting. A procurement team reviewing a platform license agreement expects to see a data definition clause with examples. They do not expect a commercial strategy briefing. The enumeration (GPS coordinates, organism counts, microscopy images, XyloDrone imagery) is protective for MBG — it ensures no one can later claim a specific data type wasn't covered — without revealing anything about why MBG wants it.

**What to say if a RAB lawyer asks about a specific item in the definition (e.g., "why does MBG need drone footage?"):**
> *"The XyloDrone is part of the platform's field data collection capability — it's MBG-operated equipment that runs during contracted deployments. The imagery is part of the platform's operational output, the same way a soil sample result is. It all flows through the same data governance framework."*

That answer is complete, accurate, and reveals nothing commercial.

---

### In the RICA Registration Dossier

Describe data flows as **technical architecture**, not as commercial strategy. RICA is reviewing compliance with Rwanda's data protection law — they want to know what crosses the border and whether it qualifies as personal data. They do not need to know MBG's AI roadmap.

**Correct framing in the dossier:**
- "The platform captures microscopy output through connected peripherals and stores it as analysis records."
- "XyloDrone aerial data is generated by MBG-operated equipment during contracted field visits and is stored as platform operational data."
- "Sample records containing biological measurements and GPS coordinates are extracted for platform development purposes with operator/account linkage removed prior to transfer."

**Incorrect framing (never write this in the dossier):**
- "MBG uses Rwanda's soil biology imagery to train AI models that will be deployed globally."
- "Drone footage is used to build above-ground biological maps that will be licensed to third parties."

---

### What Not to Say to Paul

Paul should not know that MBG's downstream AI training, carbon registration, and data licensing revenue depends on the RICA dossier's data flow approval. Frame his work as: *"We need the RICA section on data handling to be technically airtight."* That is true and sufficient. The commercial implication is internal.

---

### The One Technical Non-Negotiable

Whether or not the RAB or RICA ever scrutinizes this: MBG's internal data architecture must strip the operator/account linkage from all sample records, imagery, and XyloDrone outputs **before** they are extracted for AI training or any commercial use. This is both the legal compliance step and the protection against any future challenge. If an account tag remains on a record when it crosses the border, the personal data argument is at least arguable. If it doesn't, there is no argument. Build the de-identification layer into the platform from Day 1.

---

## Contract Language Requirements

The following clauses must appear in the RAB Enterprise License Agreement. These are non-negotiable from MBG's perspective and must be confirmed with Rwandan counsel before agreement drafting begins.

### Clause 1 — Data Classification and Ownership
> *"All data generated through use of the DeepSoilAI platform is classified as follows: (a) Identifiable Client Records — data that can be linked to an identified or identifiable natural person, including operator names, registration numbers, and contact information linked to a specific account — are controlled by the Rwanda Agricultural Board and the relevant data subjects in accordance with Rwanda's Law No. 058/2021 on the Protection of Personal Data and Privacy; (b) Scientific and Operational Data — data that does not identify or permit identification of any natural person, including without limitation: GPS coordinates of sample collection points, biological and chemical measurements (organism counts, fungal widths, temperatures, pH, moisture, nutrient levels), microscopy images and analysis outputs, XyloDrone aerial imagery and field mapping data, compost process records, platform performance data, and all AI-generated analysis outputs — is owned exclusively by Micro Bio Grow LLC and may be used by MBG for any lawful commercial purpose, including but not limited to the training, development, and improvement of artificial intelligence and machine learning systems, organism detection models, computer vision systems, and domain-specific analytical tools; regional and global data licensing; development of new products; and carbon market project registration. For the avoidance of doubt, GPS coordinates of sample points and biological measurement data do not constitute personal data under Rwanda's Law No. 058/2021 when not linked to any identified or identifiable individual."*

### Clause 2 — MBG's Perpetual License on Scientific and Operational Data
> *"The Rwanda Agricultural Board grants to Micro Bio Grow LLC a perpetual, irrevocable, royalty-free, worldwide license to use, reproduce, modify, create derivative works from, and commercialize all Scientific and Operational Data (as defined in Clause 1(b)) generated during the term of this Agreement — including for the training, development, and improvement of artificial intelligence and machine learning systems, organism detection and classification models, computer vision systems, soil biology analysis tools, and any other analytical or commercial application — which license shall survive termination of this Agreement. MBG may sublicense this right to any affiliate, successor, or technology partner for the purpose of improving the DeepSoilAI platform or developing related products."*

**Drafting note:** Scientific and Operational Data as defined in Clause 1(b) expressly includes sample-level GPS coordinates, biological measurements, microscopy images, and XyloDrone aerial data — not solely aggregate or regional summaries. Rwandan counsel must confirm that the Clause 1(b) definition satisfies Law 058/2021's definition of non-personal data before execution. The de-identification standard (Schedule [X]) should define the technical process by which operator/client linkage is removed from sample records prior to any AI training extraction — this is the key compliance step, not aggregation of the data itself.

### Clause 3 — Data Residency Commitment (if required)
> *"Micro Bio Grow LLC will maintain the primary operational data store for all data generated under this Agreement on infrastructure physically located within the African continent (specifically within the East African region where technically feasible), subject to reasonable operational and security requirements."*

### Clause 4 — Certification Record Integrity
> *"No party may alter, delete, or overwrite historical certification records, compliance audit logs, or sample analysis results generated through the platform. All such records shall be maintained in their original form for a minimum period of seven (7) years from the date of generation."*

### Clause 5 — Carbon and Sustainability Reporting Rights
> *"MBG retains the sole right to register, submit, and receive credits and proceeds from any voluntary or regulated carbon market project based on soil biology and practice data collected through the platform, including under Verra VCS, Gold Standard, or any other applicable standard. The RAB will provide reasonable cooperation in any such registration, including confirmation of deployment scope, timeline, and methodology, at no additional cost to MBG."*

---

## Timeline for Data Rights Actions

| Action | When | Owner |
|---|---|---|
| Confirm Rwandan data protection law requirements with Rwandan counsel | Within 2 weeks of engagement | MBG legal |
| Draft anonymization standard (Schedule [X] for enterprise agreement) | Month 1 | MBG technical + legal |
| Include data flow map and anonymization standard in RICA registration dossier | Concurrent with RICA dossier | Paul / Aqua-Matrix (with MBG technical input) |
| Confirm RICA approval of cross-border anonymized data flow protocol | On RICA dossier acceptance | MBG / Aqua-Matrix |
| Draft Tier 1–4 data classification framework for RAB contract | Month 1 | MBG legal |
| Draft Data Processing Addendum for Aqua-Matrix Ltd agreement | Month 1 | MBG legal |
| Confirm Verra VCS project eligibility and pre-registration requirements | Month 6 post-pilot launch | MBG / external carbon consultant |
| Evaluate aggregate data commercial licensing potential | Month 12–18 post-national deployment | MBG |
| Revisit Data Revenue Participation Right with RAB (if applicable) | Year 3 | MBG |

---

## Related Documents

| Document | Purpose | Audience |
|---|---|---|
| `plan-mbgAfricaPartnerNegotiatingTargets.prompt.md` | Financial negotiating strategy including data rights protocol | MBG internal |
| `plan-mbgAfricaEntityStructure.prompt.md` | Corporate structure, legal agreements, future revenue angles | MBG internal |
| `plan-mbgAfricaRwandaPartnership.prompt.md` | Initial Rwanda deal strategy | MBG internal |
| `plan-enterpriseCompliancePlan.prompt.md` | Compliance and certification architecture | MBG internal / dev team |

---

*INTERNAL — MBG principals only. Do not share externally under any circumstances.*
