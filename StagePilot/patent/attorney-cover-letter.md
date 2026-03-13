# Attorney Transmittal Letter — Provisional Patent Application

---

**DATE:** March 12, 2026

**TO:**
Lawrence G. Fridman, Esq.
Patent Attorney
Silber & Fridman, P.C.
1037 Route 46 East, Suite 207
Clifton, NJ 07013
973-779-2580 | lfridman@silberfridman.com

**FROM:**
James Alfred Schmidt
Inventor / Co-Managing Member
Micro Bio Grow LLC
5 Timber Drive, Caldwell, NJ 07006
973-865-6433 | code@mbgai.io

**RE:** Provisional Patent Application — Automated Microscope Stage Controller System (with Grid-Based Scanning and AI Integration)
**URGENT — Time-Sensitive Filing Request**

---

Dear Mr. Fridman,

I am writing to engage your services for the expedited preparation and filing of a **United States Provisional Patent Application** covering a new hardware and software invention developed by Micro Bio Grow LLC. I am requesting that you file this provisional patent application **before Monday, March 16, 2026**, if at all possible, for the critical business reason described in Section 1 below.

I have taken deliberate steps to prepare a comprehensive documentation package to minimize the time you need to spend gathering technical information and to allow you to draft the provisional as efficiently as possible. The full package is described in Section 3.

---

## Section 1 — Business Context and Filing Urgency

### Why This Week

Micro Bio Grow LLC has developed a hardware device concept — **StagePilot by DeepSoil.AI** (hereinafter "StagePilot") — that automates the stage movement and image capture of standard compound microscopes for use in the Company's DeepSoilAI agricultural analysis platform.

**On Monday, March 16, 2026, we have a scheduled technical kickoff meeting with a mechanical engineering team** who will be engaged to build the physical prototypes of this device. The meeting will necessarily involve disclosure of the full technical details of the invention to an outside party.

Under **35 U.S.C. § 102(b)(1)**, a public disclosure of an invention starts a one-year grace period within which the inventor must file a patent application to maintain patent rights in the United States. More critically, any **technical disclosure to third parties — even under NDA — creates risk** that the information will be treated as prior art for international filing purposes (PCT, EPO), which do not have a grace period.

**Filing a provisional application before the Monday meeting gives us:**
1. A domestic priority date secured before the disclosure event
2. 12 months to file a nonprovisional (utility) application
3. "Patent Pending" status on the product and documentation
4. Protection of international filing rights under the Paris Convention (12-month priority from provisional filing date)
5. Legal protection against any IP ownership dispute with the engineering team

Filing *after* the Monday meeting, even by one day, weakens our position unnecessarily. Please advise me immediately if this timeline presents any difficulty so we can discuss alternatives including an emergency NDA execution.

---

## Section 2 — Invention Summary

### Title of Invention
**Automated Microscope Stage Controller System with Programmable Grid-Based Scan, Multi-Depth Focus Acquisition, and Integrated AI Analysis Pipeline**

### Inventor
**James Alfred Schmidt**
5 Timber Drive, Caldwell, NJ 07006
USA

### Assignee
**Micro Bio Grow LLC**
New Jersey Limited Liability Company
5 Timber Drive, Caldwell, NJ 07006

*(Assignment will be executed concurrent with filing — please prepare the formal Assignment document as well)*

### Field of Invention
A hardware/firmware/software system that retrofits onto existing trinocular compound microscopes to automate XY stage positioning, Z-axis focus acquisition, and image capture following a proprietary 5×5 alphanumeric grid coordinate pattern, with integration into a cloud-connected agricultural soil and biological sample analysis platform.

### The Problem Being Solved
Current compound microscopes used for soil and biological sample analysis require a trained technician to manually navigate a sample slide, identify representative fields of view, manually adjust focus, and individually capture images. This manual process:
- Takes 15–45 minutes per sample vs. under 5 minutes with the invention
- Introduces operator-to-operator variability in image selection and focus quality
- Requires skill that is prohibitively expensive to deploy in the field
- Limits the scalability of automated AI-based analysis that requires standardized image datasets

### The Solution (Summary of Invention)
The invention is an integrated system consisting of three tightly coupled components:
1. **Hardware attachment device** — a universal mounting bracket carrying stepper motor-driven XY translation stage and Z-axis focus drive that attaches to standard trinocular compound microscopes without drilling or permanent modification
2. **Embedded firmware** — a microcontroller-based control system executing a G-code-inspired command protocol over USB, managing motion planning, limit switch homing, and encoder position tracking
3. **Orchestration software** — a desktop application module (current platform: Electron/Node.js) providing a hardware abstraction layer (`IStageController` interface), a 5×5 grid coordinate mapping engine, a serpentine scan path planner, database integration, and camera synchronization for z-stack capture

### Key Novelty Points (For Claims Drafting Guidance)
1. Universal, non-destructive retrofit attachment mechanism compatible with the widest possible range of consumer and prosumer compound microscopes — without permanent modification
2. The specific implementation of a programmable 5×5 alphanumeric grid coordinate addressing system (A1–E5) as applied to microscope stage automation for biological sample analysis
3. Serpentine scan path optimization algorithm minimizing stage reversal wear and total scan time over the 25-position grid
4. Automated z-stack multi-depth image acquisition at each grid position with database-linked frame storage
5. Layered software architecture implementing a pluggable hardware abstraction interface for stage controllers, analogous to industry-standard camera driver abstraction, enabling future compatibility with multiple controller hardware variants
6. The method of integrating automated stage control with AI-based soil and biological sample analysis, specifically the pipeline connecting standardized grid-position images to agricultural diagnostic models
7. Dual-tier hardware design principle (budget ~$83 BOM / mid-range ~$233 BOM) providing affordable access at or below the cost of the base microscope itself
8. Variable and configurable scanning grid dimensions (M×N, user-defined) with multiple programmable scan path algorithms (serpentine, raster, spiral, random/stochastic, adaptive, custom sequence) — selectable at scan configuration time without hardware changes
9. Integration with **Xylo** — MBG LLC's proprietary AI agent platform — as the agentic scan director that autonomously orchestrates scan configuration, mid-scan adaptation, organism detection routing, and result interpretation; plus optional on-device edge inference co-processor running lightweight Xylo models for local capture-quality gating and offline-capable preliminary detection
10. Organism-group-specific modular detection architecture — independently trained and independently updatable ML models per taxonomic group (flagellates, amoebae, ciliates, nematodes, fungi, bacteria, etc.)
11. Motile organism video capture mode with automated behavioral movement pattern classification distinguishing organism groups by locomotion signature (flagellate helical propulsion, ciliate rotation, amoeba pseudopod crawl, nematode undulation)
12. Automated image quality optimization pipeline — flatfield correction, CLAHE contrast enhancement, white balance, sharpness-based z-stack frame selection, and optional extended depth-of-field compositing
13. OTA firmware and ML model update architecture with dual-partition rollback safety, and a closed-platform cryptographic pairing between Control Board and DeepSoilAI platform delivering ongoing capability as a managed service
14. Self-print DIY plans distribution model — licensed digital design files (3D-printable STL/STEP, PCB Gerbers, drawings) sold as an independent digital product enabling user-fabricated chassis; MBG-provisioned authenticated Control Board module sold separately, preserving platform IP and SaaS revenue across all distribution tiers including ultra-budget self-print users
15. Bring-Your-Own-Hardware (BYOH) embodiment — two deployment modes (Raspberry Pi standalone field workstation with GPIO motor control; direct workstation three-cable system with commodity Arduino/Pico as thin USB bus-powered pulse generator) requiring zero MBG-manufactured hardware; software-only license key authentication; pure firmware/SaaS revenue model at $30–$60 total user cost, creating a new market category below any existing microscope automation price point

---

## Section 3 — Enclosed Documentation Package

I have prepared the following documents specifically to support you in drafting the provisional. They are internally cross-referenced and organized by category.

### Patent Package Documents

| # | File | Purpose |
|---|------|---------|
| 1 | `patent/invention-disclosure-statement.md` | **Primary disclosure document** — inventor info, conception date, problem statement, summary, novelty points, commercial applications, prior art knowledge, inventor declaration |
| 2 | `patent/technical-description.md` | **Core technical specification** — PHOSITA-level detail on all hardware, firmware, and software components; includes `IStageController` interface code, grid coordinate mapping math, serpentine scan pseudocode, and database schema integration |
| 3 | `patent/prior-art-summary.md` | **Prior art survey** — analysis of Prior Scientific, Thorlabs, Märzhäuser, ASI, OpenFlexure, µManager, digital pathology scanners; differentiation table; preliminary §102/§103 analysis |
| 4 | `patent/figures-descriptions.md` | **Complete figure descriptions** — reference numeral index and written specifications for 8 figures (system overview, exploded assembly, PCB schematic, grid traversal diagram, z-stack timing, software architecture, clamp cross-section, user workflow) ready for professional patent illustration |

### Design Engineering Documents *(supporting technical description)*

| # | File | Purpose |
|---|------|---------|
| 5 | `design/hardware-specification.md` | Full mechanical and electrical engineering requirements; compatibility targets; tolerance requirements; BOM-level component specifications |
| 6 | `design/bill-of-materials.md` | Dual-tier BOM — Budget ($82.66 BOM, ~$158 fully loaded, $249–299 retail) and Mid-Range ($232.71 BOM, ~$353 fully loaded, $550–650 retail) |
| 7 | `design/communication-protocol.md` | Complete USB serial communication protocol — command set, JSON response schema, state machine, calibration protocol |

---

## Section 4 — Specific Requests

Please confirm or advise on the following items at your earliest convenience:

### 4.1 Provisional Filing Scope
I recommend the provisional cover the **full integrated system** (hardware device + firmware + orchestration software + scanning method + AI pipeline integration) rather than any single component. The provisional filing fee is flat regardless of claims breadth, and broader coverage now locks a priority date for all elements. Please advise if you see any risk to this approach.

### 4.2 Entity Status — Micro-Entity Eligibility
Please confirm whether Micro Bio Grow LLC qualifies for **micro-entity status** under 37 C.F.R. § 1.29 (maximum 4 previous applications; gross income ≤ $239,754 in 2025; not obligated to assign to entity with gross income above threshold). Micro-entity reduces the basic filing fee to **approximately $160** vs. ~$320 for small entity. I believe we qualify, but please verify.

### 4.3 NDA for Monday Meeting
Please advise whether you recommend we execute a **Non-Disclosure Agreement (NDA)** with the ME team before the Monday meeting, in addition to or in lieu of having the provisional on file before that date. If you recommend an NDA, please prepare or recommend a standard form.

### 4.4 Inventor Declaration
The `invention-disclosure-statement.md` includes a **draft inventor declaration**. Please modify it as needed and return for execution. I will execute and return immediately.

### 4.5 Assignment Document
Please prepare a formal **Assignment of Invention** from inventor James Alfred Schmidt to Micro Bio Grow LLC, suitable for recordation with the USPTO, concurrent with the provisional filing.

### 4.6 International / PCT Considerations
We are interested in preserving international filing rights. Please advise briefly on:
- Whether a PCT application at the 12-month mark is recommended given our market targets
- Whether there are any countries (EU, Canada, Brazil, Australia) where agricultural tech patent protection would be particularly valuable

### 4.7 Trademark — STAGEPILOT and DEEPSOIL.AI
We would like to discuss trademark registration for the product name **STAGEPILOT** and the company/platform brand **DEEPSOIL.AI**. Recommended classes:
- **Class 9**: Scientific and laboratory instruments; automated microscope stage control devices
- **Class 42**: Software as a service (SaaS); scientific and technological services; agricultural analysis platform services

Please advise on whether to file now or at product launch, and whether a clearance search is recommended first.

### 4.9 Companion Product Provisional Patent Filings — Compostobot and XyloDrone

In addition to this StagePilot provisional, MBG has prepared standalone provisional patent applications for two companion products that are also described as alternative embodiments within this StagePilot filing (§7.10 XyloDrone, §7.12 Compostobot):

1. **Xylo Compostobot™** — AI-directed autonomous compost production system with BioBalanced Compliance rule engine, sensor-driven process management, third-party robot integration, and closed-loop microbial quality verification via the StagePilot imaging pipeline. Complete patent package prepared: `DeepSoilAI/Compostobot/patent/` (technical-description.md, invention-disclosure-statement.md, figures-descriptions.md, prior-art-summary.md).

2. **XyloDrone™** — Autonomous UAV soil sample collection system with GPS-referenced zone management replacing physical field markers, multi-depth subsurface biological mapping, and integrated StagePilot microscopy analysis pipeline. Complete patent package prepared: `DeepSoilAI/XyloDrone/patent/` (technical-description.md, invention-disclosure-statement.md, figures-descriptions.md, prior-art-summary.md).

**Filing strategy:** Both standalone provisionals provide independent patent priority for their respective innovations. The StagePilot provisional's §7.10 and §7.12 embodiments provide additional priority date coverage under the StagePilot filing date. Please advise on whether to file all three provisionals simultaneously or stagger filings.

**Entity status:** Both companion filings are also micro-entity ($160 each). Combined additional filing fees: $320.

### 4.10 Trademark Filings — Full Product Portfolio

We have prepared TEAS Plus trademark application worksheets for four marks. Self-filing is being considered given budget constraints (~$1,500 total IP budget). Application preparation documents are located in `DeepSoilAI/trademarks/`:

| Mark | Classes | TEAS Plus Fee | Priority |
|------|---------|---------------|----------|
| **XYLO** | Class 9 + Class 42 | $500 | Highest — umbrella AI agent brand |
| **COMPOSTOBOT** | Class 9 | $250 | High — distinctive coined product name |
| **STAGEPILOT** | Class 9 | $250 | High — founding product name |
| **XYLODRONE** | Class 9 | $250 | Lower — weakest mark (generic "drone" component) |

Please advise on: (a) whether self-filing is advisable or whether attorney filing is recommended for any of these marks; (b) descriptiveness risk for COMPOSTOBOT and XYLODRONE; (c) whether to defer XYLODRONE if budget is constrained.

### 4.11 Copyright Registrations — Compostobot and XyloDrone

Copyright registration packages have been prepared for both companion products:
- `DeepSoilAI/Compostobot/legal/copyright-registration-package.md`
- `DeepSoilAI/XyloDrone/legal/copyright-registration-package.md`

Each covers software source code, firmware, and written documentation. Group registration strategy targets $65 per product. Please advise on timing relative to provisional patent filings.

### 4.12 Platform-Level Provisional Patent — DeepSoilAI Integrated Platform

In addition to the three component-level provisionals (StagePilot, Compostobot, XyloDrone), MBG has prepared a **fourth provisional application** covering the DeepSoilAI platform itself as an integrated system. This platform filing captures novel innovations that are not present in any single component filing and that merit independent patent priority:

**Novel Platform-Level Inventions Covered:**

1. **Automated liquid amendment production** — The Xylo Compostobot Agent directing the same robotic platform that manages solid compost piles to also brew aerated compost tea and cold-press compost extract, with dissolved oxygen monitoring, food source metering, timing control, and temperature monitoring throughout each batch cycle.

2. **Equipment sanitation gate** — A software-enforced constraint requiring a cleaning completion record for the preceding liquid amendment production batch before any new batch is authorized. No existing agricultural platform enforces this constraint.

3. **B:F ratio-driven plant successional qualification** — Automatic computation of the bacterial-to-fungal biomass ratio from AI organism detection output, followed by mapping of the ratio against a multi-level plant successional application scale (pioneer → early successional → mid-successional → late successional → climax forest) to generate a QUALIFIED / OVERQUALIFIED / UNDERQUALIFIED / INCOMPATIBLE determination for the specific agricultural use context.

4. **End-to-end compliance certification** — A digital certification pipeline aggregating production recipe, sensor telemetry, compliance state machine history, robotic action log, biological analysis results, and B:F qualification into a multi-standard compliance certificate.

5. **Enterprise multi-producer compliance oversight** — Real-time monitoring of amendment producers across a managed network, with configurable non-compliance alerts (push/email/SMS) and regulatory export capability.

6. **Recipe-to-biology ML feedback loop** — Accumulating (recipe_inputs → B:F_outcome) data across production batches to train prediction models that optimize future input recipes for target B:F ratios.

**Complete package prepared:** `DeepSoilAI/platform/patent/` (technical-description.md, invention-disclosure-statement.md, figures-descriptions.md, prior-art-summary.md)

**Entity status:** $160 micro-entity filing fee

**Compostobot Filing Amendment:** The companion Compostobot standalone provisional (`DeepSoilAI/Compostobot/patent/technical-description.md`) has been updated to include §5.10 (Liquid Amendment Production — Compost Tea Brewing, Extract Production, and Equipment Cleaning) with two new claims (System Claim 4 and Method Claim 3). Please ensure both the platform provisional and the Compostobot provisional are filed before any public disclosure of these liquid amendment capabilities.

**Platform Copyright Registration Package:** A copyright registration package covering the platform-level backend, frontend, mobile, and database works has also been prepared at `DeepSoilAI/platform/legal/copyright-registration-package.md`. This covers 23 works across three proposed registration groups at $65/group ($195 total for all three groups; $130 for Groups A and B alone if budget constrains).

**Revised Total Filing Fees (all four provisionals + copyrights):**

| Item | Fee |
|------|-----|
| StagePilot provisional | $160 |
| Compostobot provisional | $160 |
| XyloDrone provisional | $160 |
| DeepSoilAI Platform provisional (new) | $160 |
| XYLO trademark (Class 9 + 42) | $500 |
| COMPOSTOBOT trademark | $250 |
| STAGEPILOT trademark | $250 |
| XYLODRONE trademark (optional — file last) | $250 |
| Copyright: StagePilot group | $65 |
| Copyright: Compostobot group | $65 |
| Copyright: XyloDrone group | $65 |
| Copyright: Platform group A + B | $130 |
| **Total (all marks, all copyrights)** | **$2,215** |
| **Without XYLODRONE mark, Groups A+B only** | **$1,805** |

### 4.8 Supplementary Legal Documents — EULA and Copyright Registration
In parallel with this patent application, we have prepared two additional IP protection documents that we would appreciate your review and guidance on:

1. **StagePilot Digital Design Plans — End User License Agreement (Draft)**: A EULA governing the sale of digital design plan files (STL, Gerbers, drawings) as a licensed digital product. Key questions noted for your review are included in the document header.
2. **Copyright Registration Package**: A structured list of all works to be registered with the US Copyright Office (firmware, drawings, 3D models, documentation), recommended form types, and group registration strategy to preserve statutory damages eligibility before product launch.

These documents are not enclosures to the provisional application but are part of our broader IP protection strategy. Please advise on any issues, particularly: (a) the useful articles doctrine limitation on 3D model file copyright; (b) whether copyright registration should precede or follow provisional filing; and (c) whether the EULA's patent-pending notice language is appropriate while the provisional is pending.

---

## Section 5 — Questions and Clarifications

Please contact me as soon as possible if you have any questions about the technical content. I am available by phone or email at any time this week given the urgency.

If there are any additional forms, declarations, or technical information you need from me to file the provisional this week, please send them immediately and I will respond same-day.

---

## Section 6 — Fee Authorization

Please provide your fee estimate for:
1. Provisional patent application preparation and filing (USPTO fee + attorney fee)
2. Inventor declaration preparation
3. Assignment document preparation
4. NDA form (if recommended)

Upon receipt of your estimate, I will authorize payment promptly.

---

## Section 7 — Timeline Request

| Action | Target Date |
|--------|------------|
| Your acknowledgment of this letter | March 13, 2026 |
| Your questions/requests for additional information | March 13–14, 2026 |
| My responses to any questions | Same day as received |
| USPTO Provisional Application Filed | **On or before March 15, 2026** (before Monday meeting) |
| NDA executed with ME team (if recommended) | March 16, 2026 (day of meeting) |
| Assignment executed | Concurrent with or immediately after filing |

---

Thank you, Mr. Fridman, for your continued representation of Micro Bio Grow LLC. I appreciate your attention to the urgency of this matter. This filing will protect an invention that is central to the commercial strategy of the DeepSoilAI platform, and securing our priority date before engaging the engineering team is essential to maintaining clean IP title.

I look forward to your prompt response.

Respectfully submitted,

---

**James Alfred Schmidt**
Inventor and Co-Managing Member
Micro Bio Grow LLC

5 Timber Drive
Caldwell, NJ 07006
973-865-6433
code@mbgai.io

*Date: March 12, 2026*

---

## Enclosures

**StagePilot Provisional Package:**
1. `patent/invention-disclosure-statement.md`
2. `patent/technical-description.md`
3. `patent/prior-art-summary.md`
4. `patent/figures-descriptions.md`
5. `design/hardware-specification.md`
6. `design/bill-of-materials.md`
7. `design/communication-protocol.md`

**Companion: Compostobot Provisional Package** (`DeepSoilAI/Compostobot/patent/`):
8. `technical-description.md` *(amended — §5.10 liquid amendments, System Claim 4, Method Claim 3)*
9. `invention-disclosure-statement.md`
10. `figures-descriptions.md`
11. `prior-art-summary.md`

**Companion: XyloDrone Provisional Package** (`DeepSoilAI/XyloDrone/patent/`):
12. `technical-description.md`
13. `invention-disclosure-statement.md`
14. `figures-descriptions.md`
15. `prior-art-summary.md`

**NEW: DeepSoilAI Platform Provisional Package** (`DeepSoilAI/platform/patent/`):
16. `technical-description.md`
17. `invention-disclosure-statement.md`
18. `figures-descriptions.md`
19. `prior-art-summary.md`

**Trademark Application Prep Docs** (`DeepSoilAI/trademarks/`):
20. `xylo-trademark-application.md`
21. `compostobot-trademark-application.md`
22. `stagepilot-trademark-application.md`
23. `xylodrone-trademark-application.md`

**Copyright Registration Packages:**
24. `DeepSoilAI/StagePilot/legal/copyright-registration-package.md`
25. `DeepSoilAI/Compostobot/legal/copyright-registration-package.md`
26. `DeepSoilAI/XyloDrone/legal/copyright-registration-package.md`
27. `DeepSoilAI/platform/legal/copyright-registration-package.md`

---

*Prepared by: Micro Bio Grow LLC — for transmission to Lawrence G. Fridman, Esq.*
*All enclosed materials constitute attorney-client privileged communication upon receipt by counsel.*
