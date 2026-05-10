# Invention Disclosure Statement — DeepSoilAI Integrated Regenerative Agriculture Platform

**Document Type:** Provisional Patent — Invention Disclosure Statement
**Title of Invention:** Integrated AI-Directed Regenerative Agriculture Platform with Autonomous Compost Production, Biological Quality Verification, Plant Successional Qualification, Liquid Amendment Production, and Multi-Standard Compliance Certification
**Inventor:** James Alfred Schmidt
**Assignee:** Micro Bio Grow LLC
**Date:** May 10, 2026
**Confidential — Attorney-Client Privileged — Work Product**

> **Filing Context:** This invention disclosure supports a platform-level provisional patent application. Three companion component-level provisionals have been prepared for the same filing date: (1) StagePilot Automated Microscope Stage Controller, (2) Xylo Compostobot AI-Directed Compost Production System, and (3) XyloDrone Autonomous Soil Sample Collection System. This platform provisional captures the novel inventions that arise from the integration of these components into a unified system, including capabilities not present in any component filing individually.

---

## Section 1 — Inventor Information

**James Alfred Schmidt**
5 Timber Drive
Caldwell, NJ 07006
USA
code@mbgai.io
201.247.5058

**Citizenship:** United States

**Employer / Assignee:**
Micro Bio Grow LLC
5 Timber Drive, Caldwell, NJ 07006
New Jersey Limited Liability Company

---

## Section 2 — Conception Date and First Reduction to Practice

**Date of Conception:** The concept of an integrated end-to-end agricultural intelligence platform connecting robotic amendment production, automated microscopy, AI organism detection, and compliance certification was first conceived in approximately Q4 2024, when the founder recognized that StagePilot (microscopy), Compostobot (production), and XyloDrone (sample collection) were three components of a single unified system requiring a platform-level orchestration layer.

**Partial Reduction to Practice — Platform Architecture (COMPLETED):**
The DeepSoilAI platform has been substantially reduced to practice. The following platform-level capabilities are deployed in production or active development:

- ✅ Cloud backend API (Node.js/Express/Supabase) serving all platform entity types: compost piles, gardens, samples, analysis results, compliance events;
- ✅ Web frontend (Next.js) delivering full platform UI to all subscription tiers;
- ✅ Desktop application (Electron, ToupCam integration) deployed as on-farm lab interface;
- ✅ Mobile application (React Native, 95% complete) for field access;
- ✅ Stripe billing integration supporting Free, Beginner, GroPro, and Enterprise tiers;
- ✅ Token-based AI credit system with per-tier allocation and auto-recharge;
- ✅ Database schema for sample types including `compost_tea_brew` and `compost_extract`;
- ✅ BioBalanced compliance state machine (`compostTurnLogic.ts`) with codified temperature and turn thresholds;
- ✅ Enterprise compliance event system with four database tables and REST API;
- ✅ Xylo AI agent with MCP server, evolution system, and organism analysis interpretation;
- ✅ `successional_stage` column on plantings table;
- ✅ `fungi_bacteria_ratio` field on plantings/gardenBedSchema;
- ✅ Equipment catalog with "Compost Tea & Extracts" category and "Brewers & Pumps" subcategory;
- ✅ B:F ratio classification logic (`bacterial_dominant | balanced | fungal_dominant`);
- ✅ CompostProductionGuidelines.md documenting Bacterial Food vs. Fungal Food categorization.

**Reduction to Practice — Liquid Amendment Production Workflow (IN DEVELOPMENT):**
The liquid amendment production workflows (tea brewing automation, extract production automation, equipment cleaning sequencing) have been architecturally designed and database-schema supported but are not yet fully implemented in robotic command integration. The concept is documented in this disclosure.

---

## Section 3 — Problem Statement

No existing agricultural technology platform integrates all of the following capabilities into a unified, AI-orchestrated system:

1. **Autonomous solid amendment production** — directing robotic platforms to build, turn, monitor, and close-loop compost piles against codified biological quality standards;
2. **Autonomous liquid amendment production** — directing the same robotic platform to brew compost tea and press compost extracts, including aeration management, ingredient metering, timing control, and post-batch equipment cleaning;
3. **Biological quality verification** — automated microscopy scanning and AI organism detection applied to any of the five sample types (soil, compost, vermicast, compost tea brew, compost extract);
4. **Plant successional qualification** — computing the bacterial-to-fungal biomass ratio from organism detection data and mapping it against a plant successional application scale to determine which agricultural applications the amendment is appropriate for;
5. **Enterprise compliance certification** — generating verifiable compliance certificates that aggregate production process history, sensor telemetry, biological analysis results, and B:F qualification determination;
6. **Unified AI orchestration** — connecting all of the above through a single AI agent operating via a Model Context Protocol server that provides the agent with structured access to all platform entities and actions;

7. **Regulatory authority control over compliance thresholds** — no existing agricultural software platform provides a governmental regulatory authority with direct, vendor-independent control over the compliance threshold values, remediation windows, and breach actions that govern automated enforcement for all producers within that authority's jurisdiction;

8. **Cross-border biological data governance at the software layer** — no existing agricultural AI platform enforces personal data residency and pseudonymization as software-level preconditions at the API gateway, applicable to both AI inference and training data tiers simultaneously, with no policy-override pathway available to operators.

---

## Section 4 — Summary of the Invention

The DeepSoilAI Integrated Platform is a cloud-based agricultural intelligence system that closes the complete loop from biological amendment production inputs to compliance-verified outputs suitable for plant successional application.

The Platform's primary architectural innovation is the **Xylo AI orchestration agent**, which connects to all physical systems and analytical pipelines through a Model Context Protocol (MCP) server providing structured access to platform entity data and action tools. Xylo manages the complete amendment lifecycle without requiring the operator to transfer information between systems manually.

The Platform's key novel contributions include:

1. **Integrated liquid amendment production**: The same robot that manages solid compost production also brews compost tea and presses compost extract under Xylo direction, with aeration management, timing, temperature monitoring, food metering, and sanitation-gated equipment cleaning between batches.

2. **B:F ratio-driven plant successional qualification**: Microscopy organism counts drive an automated computation of the bacterial-to-fungal biomass ratio, which is mapped against a five-level plant successional scale (pioneer → early successional → mid successional → late successional → climax forest) to determine the specific agricultural application contexts for which each amendment batch is qualified.

3. **Recipe-to-biology feedback loop**: Measured B:F outcomes are used to train recommendation models that predict optimal input recipes for target B:F ratios, creating a continuously improving production knowledge base.

4. **Sanitation-gated liquid production**: The Platform enforces that no new liquid amendment production batch can be authorized until an equipment cleaning completion record is present in the system for the preceding batch — a novel production safety gate not present in any existing system.

5. **Multi-standard parallel compliance evaluation**: A single amendment production record is evaluated simultaneously against all applicable standards (BioBalanced, NOP Organic, RAB National, EU Organic, custom), with certificates generated per-standard and the most stringent requirement governing.

6. **Enterprise compliance oversight**: Enterprise subscribers receive a compliance management dashboard providing real-time status of all managed producers, automated non-compliance alerts, and exportable certificates for regulatory submission.

7. **Regulator-configurable sovereignty layer**: A designated governmental regulatory authority — not the platform vendor or the platform operator — defines compliance threshold values, remediation windows, breach actions, and alert routing through a dedicated regulatory administration interface; threshold breach alerts are simultaneously delivered to the farm operator, implementation partner, enterprise dashboard, and regulatory authority compliance dashboard at the moment of detection, without mediation or suppression by any lower-hierarchy party.

8. **Layer 2 pseudonymization pipeline**: Personal identifiers and field-level GPS coordinates are stored exclusively in jurisdiction-resident infrastructure (Layer 1); before any biological or agronomic data crosses a jurisdictional boundary for AI inference or model training, an automated pipeline — enforced as a software-level precondition at the API gateway rather than as an operational policy — strips personal identifiers, coarsens GPS coordinates to administrative-unit precision, and substitutes pseudonymous tokens; no bypass pathway is available to any operator or API call structure.

9. **Distributed micro-laboratory network with field-established chain of custody**: Biological sample chain-of-custody integrity is established at the field collection event — before the sample leaves the field — through a GPS-stamped, QR-encoded collection record; this integrity is maintained independently of the receiving laboratory's institutional identity, enabling individual home-based or farm-based micro-laboratory operators to serve as fully compliant network nodes without specialized laboratory infrastructure.

---

## Section 5 — Novelty Points

The following features of the Platform are believed to be novel and not disclosed in any prior art:

**5.1** An integrated platform that directs the same robotic system to produce both solid aerobic compost and liquid biological amendments (compost tea, compost extract) under AI orchestration, applying the same biological quality verification pipeline to all amendment types.

**5.2** An equipment sanitation gate enforced by software — requiring a cleaning completion record for the preceding production batch before authorizing a new liquid amendment production batch — as a structural workflow constraint integrated into an AI amendment production system.

**5.3** Computing a bacterial-to-fungal biomass ratio from AI-generated organism count data and automatically mapping that ratio against a plant successional application scale to generate a qualification determination specifying appropriate agricultural use contexts for a biological amendment.

**5.4** Using the measured bacterial-to-fungal biomass ratio of a finished preparation to inform the input recipe recommendations for subsequent preparations, creating a closed-loop quality optimization feedback system specific to biological amendment production.

**5.5** Generating end-to-end amendment compliance certificates that integrate, in a single document: production recipe, sensor telemetry history, robotic action log (turns, water additions), biological analysis results (organism counts by taxonomic group), B:F ratio classification, and plant successional qualification determination.

**5.6** Simultaneous evaluation of a single amendment production record against multiple compliance standards (BioBalanced, NOP Organic, RAB National, EU Organic, custom client profiles) with parallel certificate generation per standard passed.

**5.7** A token-based AI credit consumption model applied to agricultural compliance analysis and recommendation services, where the maximum inference tokens per AI request are bounded per subscription tier to manage resource allocation.

**5.8** An enterprise compliance oversight layer providing real-time monitoring across a network of amendment producers, with configurable non-compliance alerts delivered via push notification, email, and SMS, and compliance certificate delivery integrated into a multi-producer dashboard.

**5.9** A mobile-device field sample collection workflow in which GPS coordinates are captured at the moment of collection initiation and encoded into a printable QR code tag that establishes an authenticated, GPS-stamped chain-of-custody record before the physical sample leaves the field — with subsequent collections at the same GPS location automatically appended to a persistent zone record, building a continuous longitudinal biological time-series for that exact geographic point without requiring physical infrastructure in the field beyond the staked QR tag.

**5.10** A pile biological restriction status system in which a confirmed biological quality failure triggers an automatic Restricted status transition that: (a) prevents the pile from being cleared for field application by any workflow path in the Platform; (b) creates a permanent, unalterable compliance event record identifying the triggering biological finding; (c) when the restricted material is reprocessed in a new pile, creates a permanent source-ingredient audit link between the original restricted pile and the new pile in the Platform data schema; and (d) automatically applies an enhanced-monitoring flag to the new pile requiring a mandatory additional biological sample and Xylo analysis before clearance — regardless of temperature trajectory — thereby closing the supply-chain re-entry pathway for failed amendment material at the software-workflow level. No known agricultural platform implements this three-part biological restriction, audit-link, and enhanced-monitoring workflow as an integrated, software-enforced system.

**5.11** A field-area geo-tagging system in which a below-ground biological condition finding on a GPS-tagged field location simultaneously triggers: (a) a persistent biological condition flag on the location's zone record that persists across all future collections from that point and changes state as remediation progresses; (b) an above-ground plant health and pest pressure assessment flag in the same GPS-linked area record, prompting a field agent to log structured above-ground observations bound automatically to the below-ground finding without separate matching; (c) a structured remediation plan record with assigned actions, responsible parties, and Platform-sequenced follow-up sample schedule; and (d) longitudinal stacking of all subsequent biological samples, physical observations, and remediation application events into a multi-dimensional area condition record — creating a unified below-ground/above-ground evidence record at a defined GPS point accessible to regulators, donor programme monitors, and extension officers.

**5.12** A pre-construction compost recipe carbon-to-nitrogen (C:N) safety validation gate in which the Platform computes the weighted aggregate C:N ratio of a proposed ingredient blend in real time as the recipe is assembled and enforces a hard workflow block — not an advisory alert — preventing pile construction from being initiated until the recipe's C:N ratio is within the defined safe range for aerobic thermophilic composting; the gate being structurally distinct from threshold-alert systems in that no pile construction record can be created in the Platform for a recipe that has not passed C:N validation, addressing the most consequential category of compost production error (nitrogen imbalance leading to overheating, ammonia production, and pathogen risk) at the point of recipe design rather than after the pile exists.

**5.13** A regulator-configurable sovereignty layer in which a designated governmental regulatory authority — not the platform vendor or the platform operator — defines, through a dedicated regulatory administration interface, the specific compliance threshold values, remediation windows, breach actions, and alert routing rules that govern the platform's automated compliance enforcement for all producers operating within that authority's jurisdiction; and wherein compliance alerts generated by the engine are simultaneously routed to the farm operator, the implementation partner, the enterprise operator dashboard, and the regulatory authority's compliance dashboard — delivering the same biological evidence record to all parties at the moment of breach detection, without any party in the notification chain being able to delay or suppress alerts destined for a higher level of the hierarchy, and without platform vendor involvement being required to update or change sovereign threshold rules once the regulatory authority configuration interface is established. No existing agricultural software platform places compliance threshold rule-setting authority with the supervising governmental authority as a structural architectural tier distinct from the vendor and operator tiers, with simultaneous unmediated alert delivery to the regulatory authority.

**5.14** A two-layer cross-jurisdictional data governance architecture for agricultural AI processing in which: (a) personal identifiers — farmer identity, contact details, and field-level GPS coordinates — are stored exclusively in the jurisdiction of data collection at the database tier, with no Layer 1 data leaving jurisdiction-resident infrastructure under any workflow path in the Platform; (b) an automated pseudonymization pipeline — enforced as a software-level workflow precondition at the API gateway rather than as an operational policy — removes all direct personal identifiers, coarsens GPS coordinates to administrative-unit precision or configurable minimum accuracy radius, and replaces record identifiers with longitudinally-coherent pseudonymous tokens before any biological or agronomic data is transmitted across jurisdictional boundaries for AI model inference; and (c) the same pseudonymization pipeline governs the pre-transmission treatment of biological observation data selected as AI model training input, ensuring that no personally-attributable data appears in cross-border training datasets. No existing agricultural AI platform implements cross-border biological data transmission as a software-enforced pseudonymization precondition at both the inference and training data tiers, with storage-tier residency enforcement preventing personal identifier export under any platform workflow path.

---

## Section 6 — Commercial Applications

1. **Compost producers and agricultural service businesses** — subscription platform for managing amendment production compliance and delivering certified products to clients;

2. **Enterprise organic certification bodies** — compliance oversight dashboard for monitoring producer networks, collecting audit evidence, and issuing or withholding certifications;

3. **Government agricultural programs** — Rwanda Agriculture Board and similar national bodies managing compost quality standards across producer networks (DSAI Africa Ltd subsidiary serves East African market);

4. **Sustainable agriculture programs** — corporate sustainability buyers requiring documented, verified, compliance-certified biological amendments with clear successional application specifications;

5. **Educational and research institutions** — teaching soil biology through the integrated pipeline of production, microscopy, analysis, and qualification;

6. **Agricultural consulting firms** — white-label platform access for firms managing multiple farm clients, operating personal labs on the GroPro tier.

---

## Section 7 — Known Prior Art

The inventor is aware of the following categories of prior products and publications, none of which disclose the claimed combination:

**Agricultural Platforms:**
- Granular, Trimble Agriculture, Farmers Business Network, Climate FieldView — Farm management software tracking planting, inputs, and yields; none include biological amendment production, automated microscopy, or B:F ratio qualification.

**Compost Quality Platforms:**
- Soil Food Web Inc. laboratory testing — Manual lab service; no production automation, no robotic integration, no real-time compliance monitoring.
- Solvita Compost Analysis — Test kit for CO₂ respiration and ammonia; no microbial community quantification, no B:F ratio, no qualification system.

**Compost Tea Systems:**
- Keep It Simple, Inc. (KIS Organics) — Tea brewing equipment; no automated brewing, no AI control, no quality verification.
- No commercially available tea brewing system includes automated aeration management, ingredient metering, B:F ratio verification, or equipment sanitation gate software.

**AI Agricultural Platforms:**
- Blue River Technology (John Deere) — Computer vision for in-row crop identification; no soil biology, no amendment production, no compliance certification.
- Prospera Technologies — Crop analytics AI; no amendment production or biological soil quality features.

See `prior-art-summary.md` for detailed prior art analysis with differentiation table.

---

## Section 8 — Relationship to Companion Patent Filings

This platform provisional is one of four simultaneously filed provisional patent applications for the DeepSoilAI ecosystem:

| Filing | Component Covered | Novel Platform Contribution |
|--------|------------------|--------------------------|
| StagePilot provisional | Microscope stage controller hardware + scanning method | B:F analysis pipeline input |
| Compostobot provisional | AI-directed solid compost production | Robot integration layer; solid amendment half of platform |
| XyloDrone provisional | GPS-referenced drone soil sample collection | Field sample collection for platform input |
| **This platform provisional** | Integrated system, liquid amendments, B:F qualification, compliance certification | Net-novel platform capabilities not in component filings |

The platform provisional protects the **integration architecture** and **net-novel capabilities** that arise from the combination of components — specifically liquid amendment production, B:F qualification, and enterprise compliance certification — which are not present in any single component filing.

---

## Section 9 — Inventor Declaration

I, James Alfred Schmidt, hereby declare that:

1. I am the sole inventor of the subject matter described herein.
2. I have reviewed this invention disclosure statement and believe the information to be accurate and complete to the best of my knowledge.
3. I understand the duty to disclose all information known to me that is material to the patentability of this invention.
4. I acknowledge that any intentional false statements made in this declaration are punishable by fine or imprisonment, or both, under 18 U.S.C. § 1001.

**James Alfred Schmidt**
*Signature:* _______________________
*Date:* May 10, 2026

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — May 10, 2026*
