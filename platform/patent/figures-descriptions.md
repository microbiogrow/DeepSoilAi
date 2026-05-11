# Figure Descriptions — DeepSoilAI Integrated Platform Provisional Patent Application

**Document Type:** Provisional Patent — Figure Descriptions
**Title of Invention:** Integrated AI-Directed Regenerative Agriculture Platform with Autonomous Compost Production, Biological Quality Verification, Plant Successional Qualification, Liquid Amendment Production, and Multi-Standard Compliance Certification
**Inventor:** James Alfred Schmidt
**Assignee:** Micro Bio Grow LLC
**Date:** May 10, 2026
**Confidential — Attorney-Client Privileged — Work Product**

> These descriptions are provided to guide preparation of formal patent drawings. All reference numerals are defined in the Reference Numeral Index at the end of this document. Figures may combine multiple reference numerals on a single drawing; each reference numeral referenced in a figure description must appear in the drawing.

---

## FIG. 1 — Platform System Architecture Overview (Block Diagram)

**Type:** Block diagram with five-tier vertical layout
**Purpose:** Provide a high-level overview of the complete platform architecture from physical hardware at the base to user interfaces at the top.

**Description:**
FIG. 1 is a block diagram organized into five horizontal tiers, numbered from bottom (Tier 1) to top (Tier 5), connected by vertical arrows indicating data flow and command flow.

**Tier 1 — Physical Systems (bottom):**
Three boxes arranged horizontally:
- Box 100: "Robot Platform (Compostobot + Tea Brewer + Extract Press + Equipment Cleaner)"
- Box 110: "StagePilot Microscope Controller (farmLab)"
- Box 120: "XyloDrone (UAV Sample Collection)"

Upward arrows from 100, 110, 120 labeled "Sensor Telemetry / Physical Results" point to Tier 2.

**Tier 2 — Data / Storage:**
Wide box 200: "Supabase / PostgreSQL Database" containing sub-labels: "Compost Piles | Sensor Logs | Samples | Analysis Results | Compliance Events | Certificates | User Profiles | Token Balances"

Bidirectional arrow between Tier 2 and Tier 3 labeled "Read/Write."

**Tier 3 — Xylo AI Orchestration:**
Wide box 300: "Xylo AI Orchestration Agent" containing four internal boxes in 2×2 grid:
- Box 310: "Compostobot Agent Config"
- Box 320: "BioBalanced Biological Qualification Engine"
- Box 330: "BioBalanced Compliance Rule Engine"
- Box 340: "Enterprise Compliance Certification Pipeline"

Below box 300, connected bar 350: "MCP Server (CompostPileProvider | GardenProvider | SampleProvider)"

Downward arrow from 300/350 to Tier 1 labeled "Action Commands (TURN_PILE, BREW_TEA, CLEAN_EQUIPMENT, etc.)"

**Tier 4 — REST API Gateway:**
Wide box 400: "Node.js / Express API Server" with sub-labels: "Auth | Samples | Gardens | Compost | Enterprise | Xylo"

Bidirectional arrows between Tier 3 and Tier 4 and between Tier 4 and Tier 5.

**Tier 5 — User Interfaces (top):**
Three boxes arranged horizontally:
- Box 500: "Web Application (Next.js)"
- Box 510: "Desktop Application (Electron, ToupCam)"
- Box 520: "Mobile Application (React Native)"

---

## FIG. 2 — End-to-End Farm Intelligence Loop (Process Flow Diagram)

**Type:** Process flow diagram (horizontal pipeline with feedback arrow)
**Purpose:** Illustrate the complete closed-loop workflow from input materials to compliance certificate and recipe feedback.

**Description:**
FIG. 2 is a horizontal process flow diagram with numbered process stages connected by right-pointing arrows, and a curved feedback arrow running from the rightmost stage back to the leftmost stage.

**Process stages (left to right):**

Stage 600: "Input Recipe Selection" — Robot icon below with label "Xylo formulates recipe targeting B:F objective per plant successional stage"

Arrow → Stage 610: "Solid Compost Production" — Robot icon with compost pile; label "Compostobot builds, monitors, turns. BioBalanced Compliance Rule Engine. 131–170°F, 3+ turns."

Arrow → Stage 620: "Ambient Return Detection" — Thermometer icon; label "Pile temp within 5°F ambient ≥48h → triggers sample collection"

Arrow → Stage 630: "Liquid Amendment Production (Optional)" — Liquid droplet icon; label "Compostobot brews tea or presses extract. DO monitoring, food metering, timed aeration, equipment cleaning."

Arrow → Stage 640: "Sample Collection" — Microscope icon; label "XyloDrone UAV, robot self-collection, or operator notification"

Arrow → Stage 650: "StagePilot Scan (farmLab)" — Grid icon (5×5); label "Automated microscopy scan. 25 positions × 3–5 z-depths = up to 125 images per sample."

Arrow → Stage 660: "AI Organism Detection" — Brain/AI icon; label "Cloud AI models: bacteria, flagellates, amoebae, ciliates, nematodes, fungi hyphae, fungi spores"

Arrow → Stage 670: "B:F Ratio Calculation" — Scale/balance icon; label "bacterial_dominant | balanced | fungal_dominant classification + ratio value"

Arrow → Stage 680: "Plant Successional Qualification" — Tree succession icon; label "B:F mapped to 5-level successional scale → QUALIFIED / UNDERQUALIFIED / OVERQUALIFIED / INCOMPATIBLE"

Arrow → Stage 690: "Compliance Certificate Generation" — Certificate icon; label "Aggregated process record + biological results + qualification → BioBalanced Certificate"

**Curved feedback arrow from Stage 690 back to Stage 600, labeled:** "Recipe Feedback Loop — ML models predict B:F outcomes from recipe parameters → optimize future inputs"

---

## FIG. 3 — Liquid Amendment Production Workflow (Detailed Process Flow)

**Type:** Detailed process flow diagram with three parallel tracks and equipment sanitation gate
**Purpose:** Illustrate the tea brewing and extract production workflows with the sanitation gate constraint.

**Description:**
FIG. 3 is organized as a vertical process flow with a "gating" decision node at the top and three operational tracks branching below.

**Top — Sanitation Gate:**
Diamond decision node 700: "Equipment Sanitation Record Present for Previous Batch?"
- Branch "NO" → Box 710 (red/warning): "BATCH BLOCKED — Execute Equipment Cleaning Protocol" → Box 715: "Record Cleaning Completion (timestamp, sanitizer, dwell time, operator_id)" → returns to node 700
- Branch "YES" → Box 720: "Select Amendment Type"

**Branch A — Compost Tea Brewing:**
Box 730: "Tea Brew Setup" with sub-steps:
1. "Load inoculant (compost / vermicast / concentrate)"
2. "Fill vessel with unchlorinated water (60–75°F target)"
3. "Activate aeration → verify DO ≥ 6 ppm"
4. "Meter food sources per recipe (molasses, kelp, fish hydrolysate, humic, rock dust)"

Box 740: "Active Brew Phase" with sub-steps:
- "Monitor DO at 30-min intervals"
- "Monitor temp — alert if >80°F"
- "Optional: timed aeration pause cycles"

Box 750: "Brew Completion" — "Brew duration expired (24–36 hours)"

→ Shared Box 780 (below)

**Branch B — Compost Extract Production:**
Box 760: "Extract Setup" with sub-steps:
1. "Load compost/vermicast into extraction vessel"
2. "Add water (1:5 to 1:10 ratio)"
3. "Optional: mechanical agitation"
4. "Steep without aeration (30 min – 12 hours)"

Box 761: "Extract Pull" — "Pump liquid extract through 50–250μ filter → collection vessel"
→ Tag "use_by timestamp applied (+4 hours default)"

→ Shared Box 780 (below)

**Shared Completion Track:**
Box 780: "Collect Biological Sample for Verification" → "StagePilot Scan → AI Analysis → B:F Qualification → Compliance Threshold Evaluation"

Diamond 790: "Thresholds Met?"
- "YES" → Box 795: "CERTIFIED — Tag batch, record certificate, route for use/delivery"
- "NO" → Box 796: "REJECTED — Xylo diagnoses (low DO, contamination, poor inoculant, temp spike) → corrective action"

**Bottom — Post-Batch Cleaning:**
Box 799: "CLEAN_EQUIPMENT command dispatched → Physical rinse → Sanitizer application → Clear rinse → Log cleaning completion"

---

## FIG. 4 — Plant Successional Qualification Scale (Classification Chart)

**Type:** Vertical classification chart with arrow axis and spectrum indicators
**Purpose:** Illustrate the five-level plant successional application scale and the B:F ratio ranges corresponding to each level.

**Description:**
FIG. 4 is a vertical chart with a vertical B:F ratio axis running from top (Strongly Bacterial, large B:F value) to bottom (Strongly Fungal, small B:F value).

**Vertical Axis Label:** "Bacterial:Fungal Biomass Ratio (B:F)" with arrow pointing upward labeled "More Bacterial →" and downward labeled "← More Fungal"

**Five Horizontal Bands (from top to bottom):**

Band 1 (lightest blue): 
- B:F Range label: "B:F >> 5:1"
- Successional Stage 810: "PIONEER / BARE SOIL"
- Example Plants 810a: "Annual vegetables, row crops, tilled beds, degraded soil reclamation"
- Amendment Recipe Note: "High bacterial recipe: molasses-dominant tea, green compost"

Band 2 (medium blue):
- B:F Range label: "B:F 2:1 – 5:1"
- Successional Stage 820: "EARLY SUCCESSIONAL"
- Example Plants 820a: "Most food crops, annual herbs, fast groundcovers"
- Amendment Recipe Note: "Moderately bacterial: standard balanced tea with molasses + kelp"

Band 3 (neutral/green):
- B:F Range label: "B:F ~1:1 (±10%)"
- Successional Stage 830: "MID SUCCESSIONAL"
- Example Plants 830a: "Perennial vegetables, herb gardens, food forest understory"
- Amendment Recipe Note: "Balanced: equal bacterial and fungal recipe inputs"

Band 4 (medium brown):
- B:F Range label: "B:F 1:2 – 1:5"
- Successional Stage 840: "LATE SUCCESSIONAL"
- Example Plants 840a: "Shrubs, fruit trees, brambles, woody perennials"
- Amendment Recipe Note: "Fungal-shifting: kelp-dominant, humic acid, minimal molasses"

Band 5 (darkest brown):
- B:F Range label: "B:F < 1:5"
- Successional Stage 850: "CLIMAX FOREST"
- Example Plants 850a: "Conifers, hardwoods, old-growth restoration, mycorrhizal establishment"
- Amendment Recipe Note: "Fungal-dominant: humic, oat bran, sawdust tea, rock dust, cold brew"

**Qualification Determination Box (right sidebar):**
Four small colored boxes stacked:
- 860: "QUALIFIED" (green)
- 861: "OVERQUALIFIED" (yellow)
- 862: "UNDERQUALIFIED" (orange)
- 863: "INCOMPATIBLE" (red)
With caption: "Qualification determined by comparing measured B:F classification against target successional_stage of receiving planting record"

---

## FIG. 5 — Enterprise Compliance Certification Pipeline (Data Flow Diagram)

**Type:** Data flow diagram showing document aggregation into certification output
**Purpose:** Illustrate what data feeds the compliance certificate and how enterprise delivery works.

**Description:**
FIG. 5 is a funnel-style data flow diagram with multiple input data streams on the left converging into a certification aggregator in the center, and delivery destinations on the right.

**Input Data Streams (left column):**

Box 900: "Production Recipe Record" — "Ingredient types, proportions, C:N ratio, pile geometry, inoculant source"

Box 910: "Sensor Telemetry Log" — "Temperature readings (15-min intervals), moisture readings, ambient temp, optional: DO (liquid amendments)"

Box 920: "Compliance State Machine History" — "CONSTRUCTION → THERMOPHILIC_ACTIVE → TURN_DUE → TURNING → COOLING_PHASE → AMBIENT_RETURN_DETECTED; each transition with timestamp and sensor context"

Box 930: "Robotic Action Log" — "TURN_PILE events (count, dates, pre/post conditions), ADD_WATER events, BREW_TEA start/completion, CLEAN_EQUIPMENT completion records"

Box 940: "Biological Analysis Results" — "Organism counts by taxonomic group, B:F ratio value + classification, StagePilot scan metadata (grid positions, z-depths, images), AI model confidence scores"

Box 950: "B:F Qualification Determination" — "Target successional stage (from plantings table), Amendment B:F classification, Qualification: QUALIFIED / OVERQUALIFIED / UNDERQUALIFIED / INCOMPATIBLE"

Box 960: "Standards Evaluation Results" — "BioBalanced: PASS/FAIL; NOP Organic: PASS/FAIL; RAB National: PASS/FAIL; EU Organic: PASS/FAIL; Custom: PASS/FAIL"

**Center — Certification Aggregator:**
Box 970: "BioBalanced Certification Engine" → generates → Box 975: "BioBalanced Compliance Certificate" with sub-fields: "Batch ID | Production Dates | Amendment Type | Standards Passed | B:F Classification | Qualification Determination | Digital Timestamp | Integrity Hash"

**Right Column — Delivery Destinations:**

Box 980: "Producer Record — Platform Database" (all tiers)

Box 981: "Producer Download — PDF Certificate" (Beginner+)

Box 982: "Enterprise Compliance Dashboard — Bulk Delivery to Monitoring Entity" (Enterprise only) → Box 985: "Email / SMS / Push Notifications for Non-Compliance Events"

Box 983: "Regulatory Export — Machine-Readable Format for Certification Body Submission" (Enterprise only)

---

## FIG. 6 — SaaS Subscription Tier Architecture (Feature and Token Allocation Chart)

**Type:** Multi-column feature comparison chart
**Purpose:** Illustrate the subscription tier model with token allocations and feature access levels.

**Description:**
FIG. 6 is a four-column feature comparison chart with tier names as column headers and feature categories as rows.

**Column Headers (left to right):**
- 1010: "FREE — $0/month"
- 1020: "BEGINNER — $3/month ($30/year)"
- 1030: "GROPRO — $15/month ($120/year)"
- 1040: "ENTERPRISE — Custom Pricing"

**Feature Rows:**

Row A — "Facility Limit":
- 1010: "1 facility (14-day lock)"
- 1020: "Up to 5 facilities"
- 1030: "Unlimited"
- 1040: "Unlimited"

Row B — "Lab Access":
- 1010: "Personal lab (3 samples)"
- 1020: "1 personal lab"
- 1030: "Unlimited labs + client connections"
- 1040: "Multi-lab, multi-farm oversight"

Row C — "Desktop App":
- 1010: "—"
- 1020: "✓ farmLab desktop access"
- 1030: "✓ farmLab + advanced scan config"
- 1040: "✓ Full"

Row D — "Enterprise Compliance":
- 1010: "—"
- 1020: "—"
- 1030: "—"
- 1040: "✓ Full compliance dashboard, multi-producer monitoring, regulatory export, push/email/SMS alerts"

Row E — "Compliance Certification":
- 1010: "—"
- 1020: "Basic sample analysis"
- 1030: "Full BioBalanced certification"
- 1040: "Multi-standard: BioBalanced + NOP + RAB + EU Organic + Custom"

Row F — "AI Token Allocation" (highlighted row):
- 1010: "1,000 starter tokens (non-renewing)"
- 1020: "Pay-per-use Xylo"
- 1030: "Monthly allocation + priority queue"
- 1040: "Volume discounts + custom allocation + custom API"

Row G — "AI Request Token Cap" (highlighted row):
- 1010: "text: 256 / image: 256"
- 1020: "text: 256 / image: 512"
- 1030: "text: 512 / image: 1,024"
- 1040: "text: 1,024 / image: 2,048"

Row H — "Stripe Billing / Product IDs" (small technical note row):
- 1020: "prod_SK4INT5T4JsSAG"
- 1030: "Separate product ID"
- 1040: "Custom contract"

---

## FIG. 7 — B:F Recipe Feedback Loop (Closed-Loop Optimization Diagram)

**Type:** Closed-loop feedback system diagram
**Purpose:** Illustrate the recipe-to-biology feedback loop connecting production outcomes to future recipe recommendations.

**Description:**
FIG. 7 is a circular/cyclical diagram with four main nodes connected by directional arrows forming a closed loop.

**Node 1 (top):** 1100: "Input Recipe Formulation"
- Sub-label: "Ingredient types, proportions, C:N ratio, inoculant selection, amendment type selection"
- Inputs shown entering from left: "Target B:F Objective (from successional_stage of receiving plantings)"

**Arrow clockwise → Node 2 (right):** 1110: "Amendment Production"
- Sub-label: "Compostobot executes solid or liquid production. Sensor telemetry logged. State machine compliance verified."

**Arrow clockwise → Node 3 (bottom):** 1120: "Biological Analysis"
- Sub-label: "StagePilot scan → AI organism detection → B:F ratio calculated → Plant successional qualification determined"

**Arrow clockwise → Node 4 (left):** 1130: "ML Optimization Engine"
- Sub-label: "Accumulates (recipe_inputs → B:F_outcome) dataset. Trains prediction model. Generates delta recommendations."
- Output box: "B:F Outcome Record added to training dataset"

**Arrow clockwise back to Node 1 (closing the loop):**
Label on return arrow: "Recipe Recommendations — 'Increase humic acid 15% to shift 0.3 ratio points toward fungal dominant'"
Label on return arrow: "Predictive Alert — 'Current recipe predicts B:F 2.1:1 for target of 1:3 — consider recipe adjustment before production'"

**Central label (inside the loop):** "Continuously Improving Knowledge Base — Region-specific, operator-specific, material-specific"

---

## FIG. 8 — Xylo MCP Orchestration Architecture (Agent-Tool Architecture)

**Type:** Agent architecture diagram showing MCP server integration
**Purpose:** Illustrate how the Xylo AI agent accesses platform data and issues commands through the MCP server.

**Description:**
FIG. 8 is a layered architecture diagram showing the Xylo agent at the top, the MCP server in the middle, and platform entities at the bottom.

**Top Layer — Xylo Agent:**
Box 1200: "Xylo Language Model (LLM Core)"
- Sub-label: "Receives: user query + agent context + available tool list + current entity data"
- Sub-label: "Outputs: tool calls (action commands) + natural language analysis + compliance narrative"

Token cap enforcement box 1205: "Plan Token Cap Enforcement (getPlanMaxTokens): free:256/256 | beginner:256/512 | pro:512/1024 | enterprise:1024/2048"

**Middle Layer — MCP Server:**
Box 1210: "MCP Server (/api/mcp/request)"
Three provider boxes inside:
- 1211: "CompostPileProvider — provides pile state, sensor log, compliance history, turn log"
- 1212: "GardenProvider — provides garden beds, plantings, successional_stage values, B:F history"
- 1213: "SampleProvider — provides sample records, scan results, analysis results, qualification determinations"

Tool boxes below providers:
- 1215: "logTurn(pile_id, timestamp, conditions)"
- 1216: "logTemperatureReading(pile_id, temp_f, moisture_pct)"
- 1217: "triggerSampleCollection(pile_id, collection_method)"
- 1218: "addNoteToPile(pile_id, note_text)"
- 1219: "authorizeLiquidBatch(vessel_id) — checks sanitation gate"
- 1220: "generateComplianceCertificate(pile_id, standards[])"

**Bottom Layer — Platform Data Entities:**
Row of entity boxes connected to providers by bidirectional arrows:
- 1230: "compost_piles"
- 1231: "compost_temperature_readings"
- 1232: "compost_turns"
- 1233: "samples (soil | compost | vermicast | compost_tea_brew | compost_extract)"
- 1234: "analysis_results + B:F classifications"
- 1235: "plantings (successional_stage, fungi_bacteria_ratio)"
- 1236: "compliance_events"
- 1237: "equipment_cleaning_log"

**Right side annotation:** "Xylo Evolution System: knowledge_points → currentLevel → avatarUrl (UserEvolutionState)"

---

## Reference Numeral Index

| Numeral | Description |
|---------|-------------|
| 100 | Robot Platform (Compostobot + Tea Brewer + Extract Press + Equipment Cleaner) |
| 110 | StagePilot Microscope Controller (farmLab) |
| 120 | XyloDrone (UAV Sample Collection) |
| 200 | Supabase / PostgreSQL Database |
| 300 | Xylo AI Orchestration Agent |
| 310 | Compostobot Agent Configuration |
| 320 | BioBalanced Biological Qualification Engine |
| 330 | BioBalanced Compliance Rule Engine |
| 340 | Enterprise Compliance Certification Pipeline |
| 350 | MCP Server |
| 400 | Node.js / Express API Server |
| 500 | Web Application (Next.js) |
| 510 | Desktop Application (Electron, ToupCam) |
| 520 | Mobile Application (React Native) |
| 600 | Input Recipe Selection (process step) |
| 610 | Solid Compost Production (process step) |
| 620 | Ambient Return Detection (process step) |
| 630 | Liquid Amendment Production (process step) |
| 640 | Sample Collection (process step) |
| 650 | StagePilot Scan (process step) |
| 660 | AI Organism Detection (process step) |
| 670 | B:F Ratio Calculation (process step) |
| 680 | Plant Successional Qualification (process step) |
| 690 | Compliance Certificate Generation (process step) |
| 700 | Sanitation Gate Decision Node |
| 710 | BATCH BLOCKED — Execute Equipment Cleaning |
| 715 | Record Cleaning Completion |
| 720 | Select Amendment Type |
| 730 | Compost Tea Brew Setup |
| 740 | Active Brew Phase |
| 750 | Brew Completion |
| 760 | Extract Production Setup |
| 761 | Extract Pull / Filtration |
| 780 | Collect Biological Sample for Verification |
| 790 | Thresholds Met? Decision Node |
| 795 | CERTIFIED batch |
| 796 | REJECTED batch |
| 799 | Post-Batch Equipment Cleaning |
| 810 | Pioneer / Bare Soil successional band |
| 810a | Pioneer example plants |
| 820 | Early Successional band |
| 820a | Early Successional example plants |
| 830 | Mid Successional band |
| 830a | Mid Successional example plants |
| 840 | Late Successional band |
| 840a | Late Successional example plants |
| 850 | Climax Forest band |
| 850a | Climax Forest example plants |
| 860 | QUALIFIED determination indicator |
| 861 | OVERQUALIFIED determination indicator |
| 862 | UNDERQUALIFIED determination indicator |
| 863 | INCOMPATIBLE determination indicator |
| 900 | Production Recipe Record (input stream) |
| 910 | Sensor Telemetry Log (input stream) |
| 920 | Compliance State Machine History (input stream) |
| 930 | Robotic Action Log (input stream) |
| 940 | Biological Analysis Results (input stream) |
| 950 | B:F Qualification Determination (input stream) |
| 960 | Standards Evaluation Results (input stream) |
| 970 | BioBalanced Certification Engine |
| 975 | BioBalanced Compliance Certificate |
| 980 | Producer Record — Platform Database (delivery) |
| 981 | Producer Download — PDF Certificate (delivery) |
| 982 | Enterprise Compliance Dashboard (delivery) |
| 983 | Regulatory Export (delivery) |
| 985 | Non-Compliance Alert Delivery (email/SMS/push) |
| 1010 | Free Tier column |
| 1020 | Beginner Tier column |
| 1030 | GroPro Tier column |
| 1040 | Enterprise Tier column |
| 1100 | Input Recipe Formulation (feedback loop node) |
| 1110 | Amendment Production (feedback loop node) |
| 1120 | Biological Analysis (feedback loop node) |
| 1130 | ML Optimization Engine (feedback loop node) |
| 1200 | Xylo Language Model Core |
| 1205 | Plan Token Cap Enforcement |
| 1210 | MCP Server |
| 1211 | CompostPileProvider |
| 1212 | GardenProvider |
| 1213 | SampleProvider |
| 1215 | logTurn tool |
| 1216 | logTemperatureReading tool |
| 1217 | triggerSampleCollection tool |
| 1218 | addNoteToPile tool |
| 1219 | authorizeLiquidBatch tool (sanitation gate) |
| 1220 | generateComplianceCertificate tool |
| 1230 | compost_piles entity |
| 1231 | compost_temperature_readings entity |
| 1232 | compost_turns entity |
| 1233 | samples entity |
| 1234 | analysis_results entity |
| 1235 | plantings entity (successional_stage, fungi_bacteria_ratio) |
| 1236 | compliance_events entity |
| 1237 | equipment_cleaning_log entity |
| 1300 | Platform Vendor (MBG) configuration tier |
| 1310 | Regulatory Authority configuration tier (Level 2) |
| 1320 | Regulatory Administration Interface |
| 1325 | Sovereign Threshold Table — active parameter set for jurisdiction |
| 1330 | Enterprise Operator configuration tier (Level 3) |
| 1340 | Producer (farm operator) — governed endpoint |
| 1350 | Compliance Engine — Threshold Breach Detected |
| 1351 | Operator alert delivery node |
| 1352 | Implementation partner alert delivery node |
| 1353 | Enterprise dashboard alert delivery node |
| 1354 | Regulatory authority compliance dashboard alert delivery node |
| 1400 | Layer 1 — Jurisdiction-Resident Database Infrastructure |
| 1410 | Personal Identifier Store (Name, NID, contact details, GPS full-resolution) |
| 1415 | Layer 1 Audit Log (pseudonymization event records) |
| 1420 | API Gateway — Pseudonymization Precondition Enforcement Node |
| 1425 | Pseudonymization Event Record |
| 1430 | Pseudonymization Pipeline Engine |
| 1431 | Step 1 — Personal Identifier Removal |
| 1432 | Step 2 — GPS Coordinate Coarsening |
| 1433 | Step 3 — Record Identifier Pseudonymous Token Substitution |
| 1440 | De-identified Biological/Agronomic Payload |
| 1450 | Cross-Border AI Inference Channel |
| 1460 | AI Model Inference (cross-jurisdiction cloud infrastructure) |
| 1470 | Training Dataset Selection Gate |
| 1475 | De-identified Training Dataset |
| 1480 | Cross-Border Model Training Channel |

---

## FIG. 6 — Regulator-Configurable Sovereignty Layer (Three-Tier Architecture Diagram)

**Type:** Hierarchical architecture diagram with three vertical tiers and lateral simultaneous alert routing
**Purpose:** Illustrate the three-level threshold configuration hierarchy and simultaneous multi-party alert routing architecture of §5.15.

**Description:**
FIG. 6 is organized as three stacked horizontal tiers with downward configuration arrows showing threshold delegation, and lateral simultaneous alert-routing arrows emanating from the compliance engine at the right side.

**Tier 1 (top) — Platform Vendor:**
Box 1300: "Platform Vendor (Micro Bio Grow LLC)" — Label: "Defines configurable threshold parameter types and system default values. Cannot override Level 2 sovereign configuration once established by a regulatory authority."

Downward arrow labeled: "Framework + Defaults (superseded by Level 2 sovereign configuration where configured)"

**Tier 2 (middle) — Regulatory Authority:**
Box 1310: "Regulatory Authority (e.g., RICA / Rwanda Agriculture Board / NAEB)" — Label: "Designated governmental supervisory body. Accesses Regulatory Administration Interface directly without platform vendor participation."

Box 1320 (sub-panel inside 1310): "Regulatory Administration Interface" — Enumerated fields:
- "Biological & agronomic threshold values (pass/fail cutoffs)"
- "Remediation windows (days from breach to escalation)"
- "Breach actions (escalating automated consequences)"
- "Alert routing (roles, programme offices, institutional recipients)"
- "Self-service updates — no vendor involvement required"

Box 1325: "Sovereign Threshold Table — Active Parameter Set for Jurisdiction" — Label: "Supersedes Level 1 defaults for all producers within this regulatory authority's jurisdiction. Multiple independent regulatory authorities may maintain separate profiles within the same platform instance, each governing only producers within their own jurisdictional scope."

Downward arrow labeled: "Sovereign Thresholds Automatically Applied to All Producers in Jurisdiction"

**Tier 3 (bottom) — Enterprise Operator and Producer:**
Box 1330: "Enterprise Operator (cooperative / programme manager / implementation partner / certifier)" — Label: "Configures operational parameters within the bounds of the applicable Level 2 sovereign threshold set. No Level 3 configuration may modify, override, or circumvent any Level 2 regulatory threshold."

Box 1340: "Producer (Farm Operator)" — Label: "Produces amendments under automated compliance monitoring governed by the applicable Level 2 sovereign threshold set."

**Simultaneous Alert Routing (right side of diagram):**
Box 1350: "Compliance Engine — Threshold Breach Detected" (central trigger node)

Four simultaneous lateral arrows pointing right to:
- Box 1351: "Farm Operator — immediate notification (plain-language breach explanation + required actions)"
- Box 1352: "Implementation Partner Field Team — notification for field response coordination"
- Box 1353: "Enterprise Operator Compliance Dashboard — compliance event with full evidence record"
- Box 1354: "Regulatory Authority Compliance Dashboard — full biological evidence record (organism data, temperature history, sensor context) delivered without mediation"

Label beneath all four delivery nodes: "All parties receive identical information at the same moment. No party in the notification chain has the ability to delay, filter, or suppress alerts destined for a higher level of the hierarchy."

---

## FIG. 7 — Layer 2 Pseudonymization Pipeline for Cross-Border AI Processing (Two-Layer Data Architecture Diagram)

**Type:** Two-layer data architecture diagram with enforcement gate and dual downstream channels
**Purpose:** Illustrate the storage-tier personal data residency enforcement and API gateway pseudonymization precondition for both AI inference and model training data as described in §5.16.

**Description:**
FIG. 7 is organized as a left-to-right data flow diagram with a shaded jurisdictional boundary on the left, a central enforcement gate, a pseudonymization pipeline below the gate, and two downstream output channels on the right.

**Left — Layer 1 (Jurisdiction-Resident Infrastructure):**
Shaded boundary box labeled: "Data Residency Boundary — no Layer 1 data exits this boundary under any platform workflow path"

Inside boundary:
- Box 1410: "Personal Identifier Store — Farmer Name, National ID, Contact Details, GPS Coordinates at Full Field-Level Resolution"
- Box 1415: "Layer 1 Audit Log — pseudonymization event records, data subject access log"

Rightward arrow exiting boundary (not carrying personal identifiers): "Biological & Agronomic Observation Data — de-identified candidate payload"

**Center — API Gateway Enforcement Node:**
Box 1420: "API Gateway — Pseudonymization Precondition Enforcement Node"
Label: "Software-level workflow precondition. Cannot be bypassed by operator action or API call structure."

Diamond decision node: "Confirmed pseudonymization event record present for this data payload?"
- Branch "NO" → "REQUEST BLOCKED — pseudonymization pipeline must complete and record event before cross-border dispatch is permitted"
- Branch "YES" → releases de-identified payload to downstream channels

**Pseudonymization Pipeline (below enforcement node):**
Box 1430: "Pseudonymization Pipeline Engine" — three sequential processing steps:
- Box 1431: "Step 1 — Personal Identifier Removal (name, national ID, contact details stripped from payload)"
- Box 1432: "Step 2 — GPS Coordinate Coarsening (field-level GPS precision → administrative unit centroid or configurable minimum privacy radius)"
- Box 1433: "Step 3 — Record Identifier Substitution (row-level IDs replaced with longitudinally-coherent pseudonymous tokens that preserve zone time-series integrity without enabling data-subject re-identification)"

Box 1425: "Pseudonymization Event Record written to Layer 1 Audit Log before payload is released to any downstream channel"

**Right — Two Downstream Output Channels:**

Channel A — AI Inference:
Box 1440: "De-identified Biological/Agronomic Payload"
Arrow → Box 1450: "Cross-Border AI Inference Channel"
Arrow → Box 1460: "AI Model Inference (cross-jurisdiction cloud infrastructure)"

Channel B — Model Training:
Box 1470: "Training Dataset Selection Gate — same pseudonymization pipeline applies to training data selected for cross-border transmission"
Arrow → Box 1475: "De-identified Training Dataset"
Arrow → Box 1480: "Cross-Border Model Training Channel"

Label beneath both channels: "The same pseudonymization pipeline governs both inference-time data transmission and training dataset pre-transmission treatment. No personally-attributable data appears in cross-border AI inference requests or cross-border training datasets under any platform workflow path."

---

## FIG. 9 — Autonomous Turn Policy Engine and Non-Suppressible Safety Alert Architecture

**Type:** Vertical process flow diagram with severity decision tree and dual notification dispatch paths
**Purpose:** Illustrate the six-level severity model, two-level safety flag computation, pile alert audit trail, and the non-suppressible safety alert dispatch path as described in §5.18.

**Description:**
FIG. 8 is a top-to-bottom process flow with three main regions: (A) trigger and evaluation, (B) severity and safety flag computation, and (C) notification dispatch.

**Region A — Evaluation Trigger:**
Box 1510: "Temperature Reading Ingestion Event" (manual entry or IoT sensor polling)
Arrow → Box 1515: "Turn Policy Evaluation Service Invoked (fire-and-forget)"
Note: "Also invoked on: scheduled background sweep"

**Region B — Turn Interval Lookup:**
Box 1520: "Temperature-Band-to-Required-Interval Lookup"

Table within Box 1520:
| Temperature Range | Required Interval |
|---|---|
| 131–149°F | 72 hours |
| 150–159°F | 48 hours |
| 160–164°F | 24 hours |
| 165–169°F | 12 hours → SAFETY FLAG: overheat-warning |
| ≥170°F | Immediate → SAFETY FLAG: overheat-danger |

**Region B — Severity Computation:**
Box 1525: "Compute Turn Urgency Severity"

Six-level severity diagram:
- `ok` — within interval, no action required
- `due-soon` — within final 25% of interval window
- `due` — interval elapsed
- `overdue` — significantly overdue
- `warning` — temperature in safety band (165–169°F)
- `danger` — temperature above danger threshold (≥170°F)

Box 1530: "Persist to Pile Record: severity, safety_flag, next_turn_due_at, turn_policy_reason, evaluated_at"

Box 1535: "Deduplication Check: unacknowledged alert of same kind already present for this pile?"
- Branch "YES" → "No new alert inserted (suppress duplicate)"
- Branch "NO" → Box 1540: "Insert `pile_alerts` record with pile-state snapshot"

**Region C — Notification Dispatch:**
Diamond decision node 1545: "Alert kind = SAFETY? (overheat-warning or overheat-danger)"

Branch "NO" (informational alert):
Box 1550: "Evaluate User Notification Preferences"
Box 1552: "Dispatch to channels selected by user preferences (email, push)"

Branch "YES" (safety alert):
Box 1555: "BYPASS preference evaluation — non-suppressible dispatch path"
Box 1557: "Dispatch to ALL notification channels regardless of preference settings"
Label: "Structural software enforcement — no operator configuration or API parameter can prevent dispatch"

Both branches converge at:
Box 1560: "Notification dispatch complete — alert record acknowledged state = false until producer confirms action"

---

## FIG. 10 — Xylo AI Agent Evolution System and RAG Knowledge Base Architecture

**Type:** Two-panel figure: left panel shows evolution progression diagram; right panel shows RAG ingestion and retrieval data flow.
**Purpose:** Illustrate the six-stage knowledge-point-based AI agent evolution system and the personal agricultural RAG knowledge base pipeline as described in §5.22 and §5.23.

**Description:**
FIG. 9 is divided into two linked panels.

**Left Panel — Xylo Evolution System:**

Vertical progression stack with six named stages, each with knowledge point threshold:

Box 1610: "Level 1 — Nascent Orb (0 KP) — initial state; core compliance guidance only"
Arrow ↓ "1,000 KP accumulated"
Box 1615: "Level 2 — Sprouting Core (1,000 KP) — expanded context awareness"
Arrow ↓ "5,000 KP accumulated"
Box 1620: "Level 3 — Crystalline Mind (5,000 KP) — deeper agronomic reasoning"
Arrow ↓ "15,000 KP accumulated"
Box 1625: "Level 4 — Data Weaver (15,000 KP) — cross-entity pattern recognition"
Arrow ↓ "40,000 KP accumulated"
Box 1630: "Level 5 — Knowledge Nexus (40,000 KP) — multi-season longitudinal analysis"
Arrow ↓ "100,000 KP accumulated"
Box 1635: "Level 6 — Insight Engine (100,000 KP) — full multi-stakeholder platform intelligence"

KP Award Source:
Box 1640: "Knowledge Point Award Engine" — inputs:
- "1 KP per KB of document successfully ingested into personal RAG knowledge base"
- "Platform engagement activities (biological analyses, compliance events)"
Feedback arrow from KP Award Engine → evolution stage thresholds (advancing stage upon threshold crossing)

**Right Panel — RAG Agricultural Knowledge Base Pipeline:**

Ingestion path (top):
Box 1650: "User Document Upload (soil reports, extension guides, pest references, field notes, amendment protocols)"
Arrow → Box 1655: "Token-Aware Chunker (versioned CHUNKING_VERSION, configurable chunk size)"
Arrow → Box 1657: "Image-to-Text Extractor (for documents containing images)"
Arrow → Box 1660: "Embedding Model (OpenAI text-embedding-3-small or user-configured model)"
Arrow → Box 1665: "User-Scoped Vector Store (PostgreSQL pgvector, chunk metadata, chunk version)"
Arrow → Box 1670: "KP Award Engine (1 KP per KB ingested)" — feedback to evolution system (left panel)

Retrieval path (bottom):
Box 1675: "User Query to Xylo AI Agent"
Arrow → Box 1678: "Query Embedding (same embedding model as ingestion)"
Arrow → Box 1680: "Vector Similarity Search — user-scoped chunk store"
Arrow → Box 1683: "Retrieved Relevant Chunks (grounding context)"
Arrow → Box 1685: "RAG Prompt Construction (query + retrieved chunks)"
Arrow → Box 1688: "Language Model (Anthropic or user-configured chat model)"
Arrow → Box 1690: "Xylo Response — grounded in user's personal agricultural documentation"

---

## FIG. 11 — External Agentic Integration Layer: Published MCP Server and REST API Architecture

**Type:** Three-panel integration architecture diagram: left panel shows external agent types; center panel shows the Platform's integration surface; right panel shows Platform data domains.
**Purpose:** Illustrate the published MCP JSON-RPC 2.0 server and REST API external integration architecture as described in §5.25.

**Description:**
FIG. 11 is organized left-to-right with three zones separated by vertical boundaries.

**Left Zone — External Agent Ecosystem:**

Box 1710: "MCP-Compatible AI Agents"
- Sub-box: "Anthropic Claude agent runtime"
- Sub-box: "OpenAI agent tool-use interface"
- Sub-box: "Custom enterprise AI orchestration"

Box 1715: "REST-Compatible Agent Frameworks"
- Sub-box: "LangChain / LlamaIndex"
- Sub-box: "AutoGen / CrewAI"
- Sub-box: "Government compliance monitoring systems"
- Sub-box: "Open-source agricultural agents (FarmOS AI, etc.)"

Both boxes connect rightward to the Platform integration surface.

**Center Zone — Platform Integration Surface:**

Box 1720: "Authentication Gate — Bearer Token"
Label: "All external connections authenticated. Supabase RLS enforces data isolation per user/org."

Two parallel paths below 1720:

Path A — MCP JSON-RPC 2.0 Interface:
Box 1725: "MCP Server — POST /api/mcp/request"
Label: "JSON-RPC 2.0 envelope: {jsonrpc, method, params, id}"

Three method types:
- Box 1730: "`system/getCapabilities` — enumerate all providers and their resources/tools"
- Box 1731: "`resources/getResource` — fetch live Platform data via deepsoil: URI"
- Box 1732: "`tools/executeTool` — invoke Platform action via deepsoil: tool URI"

URI routing:
Box 1735: "URI Router — parses `deepsoil:/providerName/...` scheme"
Four branches:
- `deepsoil:/compostPiles/...` → CompostPile Provider
- `deepsoil:/compostCookbook/...` → Cookbook Provider
- `deepsoil:/gardens/...` → Garden Provider
- `deepsoil:/samples/...` → Sample Provider

Path B — REST API Interface:
Box 1740: "REST API — conventional HTTP endpoints"
Label: "All Platform entity types: GET/POST/PATCH/DELETE"
Sub-items: "/api/piles, /api/samples, /api/gardens, /api/mcp/*, /api/xylo, /api/compaction, ..."

**Right Zone — Platform Data Domains accessible to external agents:**

Box 1750: "Compost Pile Domain"
- Production state, temperature history, turn records, turn policy severity, pile_alerts

Box 1755: "Recipe & Cookbook Domain"
- cookbook_recipes, pile_builds, outcome rollups, ingredient lists

Box 1760: "Garden & Biology Domain"
- Garden beds, plant sets, plantings, BioSystems, biology observations, successional stage

Box 1765: "Sample & Analysis Domain"
- Biological samples, organism counts, B:F ratio, compliance certification records

Box 1770: "Compaction & Physical Domain"
- soil_compaction_readings, depth profiles, GPS-tagged physical condition records

Label beneath right zone: "All data domains subject to same Row Level Security policies as internal Platform access. External agent reads and writes enforce the same user/org data isolation as Xylo internally."

---

## FIG. 12 — Cryptographically Verifiable Compliance Certificate: Hash Anchoring and Public Verification Flow

FIG. 12 is a flow diagram organized top-to-bottom in three phases: Certificate Generation Phase, Certificate Issuance Phase, and Third-Party Verification Phase.

### Certificate Generation Phase (top section)

Box 1800: "Compliance State Machine — COMPLETED state reached"

Arrow downward.

Box 1805: "Platform assembles source data record"
Sub-items:
- "All temperature telemetry readings for this pile (complete sensor log)"
- "All turn events with timestamps"
- "All organism count results (by taxonomic group)"
- "B:F ratio computation inputs and output"
- "Compliance threshold values applied (BioBalanced / NOP / custom)"
- "All compliance state machine transitions with timestamps"

Arrow downward.

Box 1810: "HASH COMPUTATION"
Label: "SHA-256 deterministic hash of canonical serialization of source data record"
Output: "certificate_hash (hex string)"

Arrow downward to Box 1815.

Box 1815: "DIGITAL SIGNATURE"
Label: "Platform signs certificate_hash with Platform Certificate Signing Key (ECDSA)"
Output: "certificate_signature"

Two outputs from Box 1815, branching right and left.

### Certificate Issuance Phase (middle section)

Left branch → Box 1820: "Certificate record stored"
- certificate_id (UUID)
- certificate_hash
- certificate_signature
- signing_key_version
- hash_timestamp
- [all production summary fields]
Status: IMMUTABLE — no field can be altered after issuance

Right branch → Box 1825: "Certificate document rendered (PDF / digital)"
Contents:
- All compliance fields (amendment type, B:F ratio, standards satisfied, dates)
- Certificate ID in human-readable form
- **QR code** (Box 1828) encoding: `https://verify.deepsoilai.com/cert/{certificate_id}`
- Signature block

### Third-Party Verification Phase (bottom section)

Box 1830: "Third Party (buyer, auditor, insurer, carbon registry)"
- Scans QR code on physical or digital certificate

Arrow downward labeled "HTTP GET /verify/cert/{certificate_id}"

Box 1835: "Public Verification Endpoint (unauthenticated)"
Label: "No account required — public read"

Three verification branches from Box 1835:

Branch A — Hash Match Check:
Box 1840: "Recompute hash from stored source data"
Box 1841: "Compare with stored certificate_hash"
Two outcomes:
- "MATCH → certificate is authentic and unmodified"
- "MISMATCH → return TAMPERED status"

Branch B — Certificate Existence Check:
Box 1845: "Lookup certificate_id in database"
Two outcomes:
- "Found → proceed"
- "Not found → return NOT_FOUND status"

Branch C — Response Payload (no personal data):
Box 1850: "Verification response returned to third party"
Contents:
- validity_status: VERIFIED | TAMPERED | NOT_FOUND
- hash_match_confirmed: boolean
- issuing_facility_name
- issuing_facility_location (region/country, not street address)
- amendment_type and batch_id
- certification_standards_satisfied (array)
- b_f_ratio_classification
- successional_qualification_level
- certificate_issue_date
- [NO personal producer data, NO full production record]

Cross-reference: Certificate generation anchors to §5.7 compliance certification pipeline. QR verification links §5.28 to §5.30 (Provenance Record contains certificate_hash) and §5.31 (Evidence Package export includes Platform signature attestation). See also System Claim 11 (§6.5).

---

## FIG. 13 — Living Soil Map: Multi-Producer De-identified Regional Biological Intelligence Pipeline

FIG. 13 is a data flow diagram organized left-to-right in five stages.

### Stage 1 — Multi-Producer Input (leftmost column)

Three producer nodes shown:
- Box 1900A: "Producer A — GPS-tagged biological samples"
- Box 1900B: "Producer B — GPS-tagged biological samples"
- Box 1900C: "Producer C — GPS-tagged biological samples"

Each node shows: "organism counts, B:F ratio, collection GPS coordinates, collection date"

All three connect via arrows to Stage 2.

### Stage 2 — De-identification Gate (second column)

Box 1910: "PSEUDONYMIZATION PIPELINE (§5.16)"
Label: "Applied to every record before aggregation — no bypass pathway"

Processing steps inside Box 1910:
- Strip producer_id, farm name, contact details
- Replace sample_id with pseudonymous token (longitudinally coherent within regional dataset)
- Coarsen GPS coordinates to configurable minimum radius (minimum: administrative unit centroid)
- Retain: date, biological measurements, coarsened zone reference

Output: "De-identified observation records — no personally attributable fields"

Box 1915 (warning/constraint marker): "⚠ De-identification Gate: No record with personal identifier or precise GPS passes this stage under any workflow path"

### Stage 3 — Spatial Aggregation Engine (middle column)

Box 1920: "Zone Assignment"
Label: "Each de-identified observation assigned to administrative zone by coarsened GPS reference"
Zones: District / Sector / Watershed / Custom administrative boundary

Box 1925: "Spatial Interpolation"
Methods:
- "Kriging (for continuous B:F gradient surfaces)"
- "Inverse distance weighting (for organism population density)"
- "Spatial averaging (for zone-level composite health index)"

Box 1930: "Zone-Level Biological Health Index computed"
Output fields per zone:
- b_f_ratio_mean, b_f_ratio_std_dev
- organism_population_distribution (by functional group)
- composite_soil_biology_health_score
- sample_count (density of observations)
- last_updated

### Stage 4 — Temporal Accumulation (fourth column)

Box 1935: "Zone Index Time Series"
Label: "Zone-level indices accumulated across measurement periods"

Box 1940: "Trend Detection"
Outputs:
- "RECOVERING — B:F ratio improving over N seasons"
- "STABLE — index within normal variance"
- "DEGRADING — index declining over N seasons"
- "INSUFFICIENT DATA — fewer than minimum observations"

### Stage 5 — Output Products (rightmost column)

Box 1950: "LIVING SOIL MAP — Rendered Outputs"
Three format paths:

Path A — Choropleth Map:
Box 1951: "Zone-colored map layer — biological health index by zone"
"Zone color scale: degraded (red) → recovering (amber) → healthy (green)"

Path B — Continuous Surface Map:
Box 1952: "Kriged B:F gradient surface — continuous interpolated raster"
"Exported as GeoTIFF or GeoJSON for GIS import"

Path C — Temporal Trend Map:
Box 1953: "Season-over-season trend layer — zone trajectory arrows"

Box 1960: "Subscription Access Control"
Tiers:
- "National Authority tier — full country coverage"
- "Donor Programme tier — project geography coverage"
- "Research Institution tier — defined study area coverage"
- "Precision Agriculture / Insurance tier — region-defined subscription"

Label: "Living Soil Map is a commercially distinct data product — separate subscription from per-producer SaaS tier. No individual producer's data is identifiable in the output."

Cross-reference: De-identification gate applies §5.16 pseudonymization pipeline. Spatial aggregation methodology described in §5.29. Subscription model governed by §5.3 (multi-tier SaaS). See also System Claim 12 (§6.5).

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — May 10, 2026*
