# Invention Disclosure Statement — DeepSoilAI Integrated Regenerative Agriculture Platform

**Document Type:** Provisional Patent — Invention Disclosure Statement
**Title of Invention:** Multi-Stakeholder Regulatory Compliance and Biological Amendment Production Intelligence Platform with Sovereign-Tier Threshold Configuration, AI-Directed Amendment Production, Distributed Biological Verification, Plant Successional Qualification, and Cross-Border Agricultural Data Governance
**Inventor:** James Alfred Schmidt
**Assignee:** Micro Bio Grow LLC
**Date:** May 10, 2026
**Confidential — Attorney-Client Privileged — Work Product**

> **Filing Context:** This invention disclosure supports a platform-level provisional patent application for a multi-stakeholder regulatory and production intelligence infrastructure that unifies governmental regulatory authorities, scientific reviewers, certification bodies, enterprise programme operators, extension officers, agricultural service laboratories, home-based micro-laboratory operators, commercial composters, and individual farmers into a single shared software environment. Three companion component-level provisionals have been prepared for the same filing date: (1) StagePilot Automated Microscope Stage Controller, (2) Xylo Compostobot AI-Directed Compost Production System, and (3) XyloDrone Autonomous Soil Sample Collection System. This platform provisional captures the novel inventions that arise from the integration of these components into a unified multi-stakeholder system — capabilities not present in any component filing individually — including the sovereign-tier regulatory threshold configuration architecture, simultaneous unmediated multi-party alert routing, software-enforced cross-border data governance, and the distributed micro-laboratory network with field-established chain of custody.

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
- ✅ CompostProductionGuidelines.md documenting Bacterial Food vs. Fungal Food categorization;
- ✅ Govee IoT wireless sensor integration — API key storage, device enumeration, facility assignment, live state polling, telemetry ingestion into compliance pipeline (§5.17);
- ✅ Autonomous compost turn policy engine — six-level severity model, two-level safety flag, fire-and-forget evaluation on every temperature write, non-suppressible safety alert architecture, `pile_alerts` deduplication audit table (§5.18);
- ✅ Pile Cookbook — `cookbook_recipes` library, `pile_builds` application instances, outcome learning rollups (avg peak temp, avg cycle duration, success rate, run count), recipe fingerprinting, parent-fork lineage, season tags, auto-generated recipe codes (§5.19);
- ✅ Pile-to-sample chain-of-custody junction — `pile_samplings` table recording pile compliance stage at time of sampling, sampling method, purpose, GPS logging flag (§5.20);
- ✅ Multi-taxonomy AI vision organism detection — 11-category taxonomy including 4 nematode feeding-group subtypes, morphological measurements in micrometers, per-detection confidence scoring, image quality assessment, bacteria dilution factor, async analysis job queue (§5.21);
- ✅ Xylo Evolution System — 6 named stages with knowledge point thresholds (0/1,000/5,000/15,000/40,000/100,000 KP), KP awarded per KB of ingested knowledge base content (§5.22);
- ✅ Per-user Xylo AI model configuration — `user_xylo_settings` with chat model, utility model, web browser model, embedding model, and web search toggle (§5.22);
- ✅ RAG personal agricultural knowledge base — token-aware chunking, vector embedding ingestion (OpenAI text-embedding-3-small), semantic retrieval, full RAG pipeline (Anthropic generation), image-to-text for visual documents (§5.23);
- ✅ BioSystems plant guild and polyculture management — `systems` table with system_type (Guild/Polyculture/Cover Crop Mix/Succession Planting), biology observations JSONB, environmental conditions JSONB, linked to garden beds and plant sets (§5.24);
- ✅ External agentic integration layer — published MCP JSON-RPC 2.0 server (`/api/mcp/request`) with `deepsoil:` URI-scheme provider routing (providers: compostPiles, compostCookbook, gardens, samples), capabilities discovery, resource fetch, tool execution; plus full REST API coverage of all Platform entity types (§5.25);
- ✅ Soil compaction depth-profile logging — `soil_compaction_readings` table with `compaction_results` depth-pressure profile array, GPS coordinates, device identification, soil moisture state, reading date, hierarchical spatial FK inheritance trigger auto-populating parent facility/bed/plant set from most specific link (§5.26);
- ✅ Multi-scale production configuration — unified compliance rule engine and turn policy engine operating across single-point small-batch pile configurations (21-day cycles, single temperature probe) and multi-point windrow configurations (NOP Windrow standard, multiple probe positions per 3–6 ft of windrow length) simultaneously on one facility dashboard (§5.27).

**Commercial Architecture — Capabilities in Design Phase (INCEPTION):**
The following capabilities have been fully conceived and architecturally designed, and their integration with the deployed system is disclosed herein to establish priority. Each represents a distinct commercializable revenue architecture distinct from the per-producer SaaS subscription:

- 🔷 Cryptographically verifiable compliance certificate — production-record hash-anchored certificate with public unauthenticated QR-linked verification endpoint enabling independent buyer/auditor/registry certificate verification (§5.28);
- 🔷 Living Soil Map — de-identified multi-producer GPS-tagged biological analysis aggregation with spatial interpolation into regional zone-level soil biology intelligence maps, sold as annual intelligence subscription to governments, donor programs, and research institutions (§5.29);
- 🔷 Amendment Provenance Transfer Protocol — structured digital Amendment Provenance Record generated per batch sale event, transferable to buyer as URL, PDF, or structured JSON API payload for automated ingestion into buyer procurement and sustainability reporting systems (§5.30);
- 🔷 Carbon Credit Evidence Package Export — registry-formatted structured export of amendment production certification, GPS-tagged application events, before/after biological readings, compaction depth profiles, and chain-of-custody attestation, aligned to leading soil carbon credit registry methodologies (Verra VCS VM0042, Gold Standard, Nori, Regen Network) (§5.31).

**Reduction to Practice — Capabilities in Active Development (IN DEVELOPMENT):**
The following capabilities have been architecturally designed and, where applicable, database-schema supported, but are not yet fully implemented in production software as of the filing date. The inventor is in possession of the complete conception of each, as disclosed in the accompanying technical description, and each is included in this provisional disclosure to establish priority:

- 🔧 Liquid amendment production workflows — tea brewing automation, extract production automation, equipment cleaning sequencing (§5.4);
- 🔧 Software-enforced equipment sanitation gate as an MCP tool precondition (§5.4.4, Novelty 5.2);
- 🔧 Multi-standard parallel certification evaluation beyond BioBalanced (NOP, RAB National, EU Organic, custom) (§5.3.1);
- 🔧 Automatic QUALIFIED/OVERQUALIFIED/UNDERQUALIFIED/INCOMPATIBLE determination and write-back from B:F result to successional zone record (§5.5.2);
- 🔧 Recipe-to-biology ML feedback loop (§5.5.3, Novelty 5.4);
- 🔧 Pile biological restriction status — forced status transition, permanent compliance event record, and workflow block preventing field-use clearance (§5.12.1);
- 🔧 Recomposting source-ingredient audit link and enhanced-monitoring flag (§5.12.2);
- 🔧 Field-area geo-tagging: persistent biological condition flag, above-ground simultaneous assessment flag, structured remediation plan, longitudinal stacking (§5.13);
- 🔧 Pre-construction C:N hard workflow block (not advisory — pile construction record cannot be created without passing C:N gate) (§5.14);
- 🔧 Regulator-configurable sovereignty layer — three-tier permission architecture, regulatory administration interface, and simultaneous unmediated alert routing to regulatory authority (§5.15);
- 🔧 Layer 2 pseudonymization pipeline — storage-tier personal data residency enforcement and API gateway pseudonymization precondition for cross-border AI inference and training (§5.16).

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

The DeepSoilAI Integrated Platform is a multi-stakeholder regulatory and production intelligence infrastructure that unifies every participant in the biological soil amendment value chain — governmental regulatory authorities, scientific reviewers, certification bodies, enterprise programme operators, extension officers, agricultural service laboratories, home-based and farm-based micro-laboratory operators, commercial composters, and individual farmers — into a single shared cloud-based software environment. The Platform's defining architectural premise is that the regulator and the producer operate within the same software system, on the same biological evidence record, in the same moment: the regulator sets the safety thresholds; the AI orchestration agent guides the producer's daily decisions against those thresholds; the verification network validates the biological outcome; and the regulator, enterprise operator, implementation partner, and producer all see the same compliance evidence simultaneously and without mediation. This shared-infrastructure model enables governmental authorities to embed safety controls directly into producer workflows and enables composters and farmers to move into compliant production rapidly under continuous regulator-defined automated guidance — in place of the asymmetric, fragmented, after-the-fact regulatory reporting model characterizing existing agricultural compliance software.

The Platform's primary AI architectural component is the **Xylo AI orchestration agent**, which connects to all physical systems and analytical pipelines through a Model Context Protocol (MCP) server providing structured access to platform entity data and action tools. Xylo manages the complete amendment lifecycle without requiring the operator to transfer information between systems manually, while operating continuously within the threshold envelope defined by the supervising regulatory authority.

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

10. **Consumer IoT wireless sensor integration for compliance monitoring**: Consumer-grade wireless temperature/humidity sensors are integrated as first-class compliance data sources, with sensor telemetry automatically ingested into the compliance rule engine and turn policy evaluation on a continuous basis without manual data entry.

11. **Autonomous turn policy engine with non-suppressible safety alert architecture**: A server-side autonomous policy engine evaluates turn urgency on every temperature ingestion event, computes a six-level severity state and two-level safety flag, and dispatches safety alerts that are structurally non-suppressible — guaranteed to bypass all user notification preference settings as a software enforcement at the notification dispatch layer.

12. **Pile Cookbook with outcome learning and recipe lineage**: A reusable recipe library architecture accumulates performance statistics (peak temperature, cycle duration, success rate) across all production runs using each recipe, with fingerprint-based duplicate detection and parent-fork lineage tracking creating a producer-specific composting performance knowledge base.

13. **RAG personal agricultural knowledge base grounding AI agent responses**: Users build a personal document knowledge base through vector-embedding document ingestion, and the Xylo AI agent retrieves contextually relevant chunks from this personal store to ground responses in the producer's own site-specific documentation.

14. **AI agent evolution system coupled to user knowledge accumulation**: The Xylo AI agent advances through named evolution stages as users accumulate knowledge points through agricultural document ingestion and platform engagement, coupling AI agent representation to the producer's growing documented expertise.

15. **Published agentic integration layer for the agricultural AI ecosystem**: The Platform publishes a Model Context Protocol MCP server and REST API enabling third-party AI agents, enterprise AI systems, government compliance monitoring infrastructure, and open-source agricultural agents to connect to the Platform as a live data and tool provider — making DeepSoilAI accessible to the broader agricultural AI ecosystem without requiring integration with a specific user interface.

16. **Multi-modal soil health platform integrating biological and physical measurements**: GPS-tagged penetrometer depth-profile readings are co-stored with biological sample records and amendment application events in the same spatial hierarchy, enabling the Platform to present a unified physical-and-biological soil condition record at every monitored location.

17. **Unified multi-scale compliance monitoring**: A single Platform architecture manages both small-batch and windrow compost production simultaneously, applying the same compliance engine across both scales with per-pile standard selection and temperature aggregation.

18. **Cryptographically verifiable compliance certificate**: Each compliance certificate is hash-anchored to its underlying production record with a digital signature, with a public unauthenticated QR-linked verification endpoint enabling buyers, auditors, insurance underwriters, and carbon registries to independently confirm certificate authenticity without a Platform account.

19. **Living Soil Map — derivative regional soil biology intelligence product**: De-identified multi-producer GPS-tagged biological analysis data is spatially aggregated into regional zone-level B:F ratio gradients, organism population maps, and temporal soil biology trends — sold as an annual intelligence subscription distinct from the per-producer SaaS tier.

20. **Amendment Provenance Transfer Protocol**: A machine-readable Amendment Provenance Record generated per batch sale event links the certified batch's biological summary, compliance certificate hash, and chain-of-custody reference — transferable to the buyer as a URL, PDF, or structured JSON API payload for automated ingestion into buyer procurement and sustainability systems.

21. **Carbon Credit Evidence Package Export**: Structured registry-formatted export of amendment production certification, GPS-tagged field application events, before/after biological sample records, soil compaction depth profiles, and chain-of-custody attestation — aligned to leading soil carbon credit registry methodologies — enabling producers to submit verified biological evidence for carbon credit claims without manual data compilation.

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

**5.15** Integration of consumer IoT wireless temperature and humidity sensors (e.g., Govee-category hygrometer devices) as first-class compliance data ingestion sources for compost pile biological monitoring, where sensor telemetry is automatically retrieved from the sensor manufacturer's API on a per-facility basis and ingested into the Platform's compliance rule engine, turn policy evaluation service, and permanent temperature log — triggering the same turn urgency computation and compliance state machine transitions as manually-entered readings — without requiring any manual data entry from the producer. No existing agricultural compliance platform integrates consumer IoT devices as automated compliance-grade data sources feeding directly and continuously into a biological production compliance rule engine.

**5.16** A six-level compost turn urgency severity model (ok / due-soon / due / overdue / warning / danger) evaluated autonomously on every temperature reading ingestion event and on a background scheduled sweep, with computed severity and next-turn-due timestamp persisted on the pile record for real-time display, combined with a non-suppressible safety alert architecture in which alerts triggered by overheat-warning (165–169°F) and overheat-danger (≥170°F) temperature conditions are dispatched through all notification channels regardless of user notification preference settings — enforced as a structural software constraint at the notification dispatch layer rather than as a policy — with every severity state transition recorded to a per-pile `pile_alerts` audit table with a pile-state snapshot. No existing agricultural platform implements a non-suppressible safety alert category for temperature-related compost biological safety conditions, where safety alert dispatch is guaranteed as a software enforcement independent of any operator preference or configuration.

**5.17** A reusable compost recipe library architecture ("Pile Cookbook") that separates the recipe specification (a persistent, named, versioned ingredient definition with season tags, target C:N ratio, and auto-generated recipe code) from the recipe application (a per-pile build instance with weather snapshot at build start and recorded outcome data), enabling outcome learning rollups — including average peak temperature, average cycle duration, average turn count, and success rate — to be computed across all completed build applications of the same recipe and written back to the recipe definition; combined with fingerprint-based similarity detection that identifies substantively duplicate ingredient blends across the user's recipe library, and parent-fork lineage tracking recording modification history as a navigable thread. No existing agricultural or composting platform accumulates production outcome statistics across multiple applications of the same input recipe, providing producers with a continuously improving performance knowledge base for recipe selection.

**5.18** A dedicated pile-to-sample chain-of-custody junction record (`pile_samplings`) that explicitly associates a biological sample with the specific compost pile from which it was drawn and records the pile's compliance state machine stage at the moment of sampling (e.g., Thermophilic, Cooling Phase, Awaiting Sample Collection), the sampling method (core, grab, composite), the sampling purpose (certification, restriction verification, research), and GPS logging status — enabling regulatory reviewers to verify that biological samples were drawn at the prescribed stage of the production compliance process and enabling stage-specific biological outcome comparison across the same pile's production history.

**5.19** A multi-taxonomy AI vision organism detection pipeline applied to biological microscopy images that classifies detected organisms into 11 distinct functional categories — including four nematode feeding-group subtypes (bacterial-feeding, fungal-feeding, predatory, root-feeding) that enable root-feeding nematode presence to trigger a plant pathogen biological condition finding while predatory nematode presence is interpreted as a positive food web complexity indicator — with per-detection morphological measurements in micrometers (diameter, length, area), per-detection confidence scoring (0–1 scale), image quality assessment on four dimensions (overall, clarity, focus, lighting), and bacteria dilution factor normalization. No existing agricultural AI analysis platform applies computer vision detection with functional-group nematode taxonomy separation providing both plant pathogen risk detection and food web complexity assessment from the same microscopy image dataset.

**5.20** An AI agent competency progression and personalization system ("Xylo Evolution") in which the agricultural AI agent's displayed capability stage advances through named evolution levels (Nascent Orb → Sprouting Core → Crystalline Mind → Data Weaver → Knowledge Nexus → Insight Engine) as the user accumulates knowledge points — awarded at a defined rate per kilobyte of agricultural reference document ingested into the user's personal RAG knowledge base — directly coupling the agent's visual evolution stage to the producer's documented agricultural knowledge investment, combined with per-user AI model selection enabling independent configuration of the chat model, utility model, embedding model, and web search capability for each Xylo user account.

**5.21** A personal agricultural RAG (Retrieval Augmented Generation) knowledge base in which each user ingests their own site-specific agricultural reference documents — soil reports, extension publications, pest guides, field notes, amendment protocols — through a token-aware chunking and vector-embedding pipeline (with chunk versioning for re-indexing capability), multi-modal image-to-text extraction for visual agronomic content within documents, and per-user scoped vector-similarity retrieval — enabling the Xylo AI agent to ground responses in the producer's own historical and site-specific documentation rather than solely in pre-training knowledge. No existing agricultural AI platform provides a personal document-grounded RAG knowledge base as an integrated component of a biological amendment production and compliance monitoring system.

**5.22** A plant community management layer ("BioSystems") within garden beds that enables producers to define and track named plant guilds, polycultures, cover crop mixes, and succession planting systems as discrete organizational units — each with a system type, agronomic objective, structured environmental conditions record (JSONB), biology observations record capturing above-ground food web indicators (beneficial insects, fungal bodies, earthworm activity), and management notes — with plant sets assigned to a BioSystem such that the successional qualification of applied biological amendments is evaluated against the BioSystem's successional stage rather than only the aggregate bed target, and such that below-ground soil biology findings at GPS-tagged points within the bed surface in the context of the BioSystem planted at that location.

**5.23** A published Model Context Protocol (MCP) JSON-RPC 2.0 server — accessible at a published REST endpoint with Bearer token authentication — that exposes Platform agricultural data and tools to third-party AI agents through named domain providers (`compostPiles`, `compostCookbook`, `gardens`, `samples`) addressed by a `deepsoil:` URI scheme, supporting capabilities discovery, resource fetch, and tool execution operations — enabling any MCP-compatible AI agent framework (including Anthropic Claude agent runtime, OpenAI agent tool-use interface, LangChain, LlamaIndex, AutoGen, or custom enterprise AI orchestration systems) to connect to and use Platform data without coupling to the Platform's user interface; combined with a REST API covering all Platform entity types as an alternative integration path for non-MCP agent frameworks. No existing agricultural compliance or production intelligence platform publishes a Model Context Protocol server enabling third-party agentic systems to consume live agricultural compliance state, biological analysis results, and production records as a structured tool-and-resource provider.

**5.24** A soil compaction depth-profile logging module in which each measurement session records an ordered array of depth-and-pressure measurement pairs — the full penetrometer depth profile through the soil column rather than a single surface value — along with GPS coordinates, device identification, reading date, and a soil moisture state enumeration; linked to the same spatial hierarchy (facility → bed → plant set → planting) as biological sample records through an automatic FK inheritance trigger that populates all parent spatial entity references from the most specific provided link; and co-stored with biological sample results, B:F ratio outcomes, amendment application events, and above-ground biology observations in the same spatial record, enabling multi-modal physical-and-biological soil health assessment at every monitored location.

**5.25** A unified compliance monitoring and production intelligence architecture that operates identically — using the same compliance rule engine, turn policy evaluation service, IoT sensor integration, and biological verification pipeline — across both single-point small-batch pile configurations (single temperature probe, BioBalanced thresholds, 21-day cycles) and multi-point windrow configurations (multiple temperature probe positions per windrow segment, NOP Windrow standard thresholds, 15-day/5-turn requirements) simultaneously on the same facility account, with per-pile scale configuration and compliance standard selection and a unified facility dashboard presenting all active piles across scales sorted by urgency severity.

**5.26** A compliance certificate cryptographic anchoring system in which each generated compliance certificate is hash-anchored to a deterministic hash of all underlying production telemetry, turn logs, organism count data, and compliance state machine transitions that formed its basis — with the hash signed by the Platform's certificate signing key — and a public, unauthenticated verification endpoint is exposed that returns certificate validity status, hash-match confirmation, and biological qualification summary to any third party who presents the certificate identifier, without requiring a Platform account or disclosing the producer's personal production data. No existing agricultural compliance certification system implements certificate hash-anchoring with a public third-party verification API enabling buyers, auditors, and carbon registries to independently verify certificate authenticity without Platform account access.

**5.27** A multi-producer de-identified regional soil biology mapping system in which GPS-tagged biological analysis records from a network of amendment producers — pseudonymized through the Layer 2 pipeline (§5.16) before inclusion in any aggregation computation — are spatially interpolated by administrative zone to produce zone-level B:F ratio gradients, organism population distribution statistics, biological health indices, and temporal trend data; rendering these as a derivative regional intelligence product ("Living Soil Map") sold as an annual subscription to governmental authorities, donor programmes, and research institutions separately from the per-producer SaaS subscription. No existing agricultural software platform derives a commercially distinct regional soil biology intelligence product from aggregated, de-identified multi-producer GPS-tagged microscopy biological analysis data.

**5.28** A structured digital Amendment Provenance Record generated per batch sale event that transfers from producer to buyer the batch identity, compliance certificate identifier and hash (linking to the public verification endpoint per §5.26), biological qualification summary, compliance summary, chain-of-custody summary, and production date — transferable as a public-read URL, PDF rendition, or structured JSON API payload for automated ingestion into buyer procurement and sustainability reporting systems. No existing agricultural amendment market infrastructure implements a machine-readable, cryptographically-linked biological amendment provenance transfer record enabling buyers to independently verify amendment quality and certification without accessing the producer's Platform account.

**5.29** A carbon credit evidence package export system in which amendment production certification records, GPS-tagged application event logs, before/after biological sample records at the same GPS zones, soil compaction depth profiles, and a chain-of-custody attestation are assembled into a structured export formatted for submission to a designated soil carbon credit registry methodology (Verra VCS VM0042, Gold Standard, Nori, Regen Network) — enabling amendment producers to generate registry-formatted biological evidence packages for soil carbon credit claims without manual data compilation. No existing agricultural AI platform assembles biological amendment production certification, field application records, and before/after soil biology readings into a carbon registry methodology-aligned evidence export.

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
