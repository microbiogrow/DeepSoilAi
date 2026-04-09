# Invention Disclosure Statement

**Submitted to:** Lawrence G. Fridman, Esq.
**Submitting Entity:** Micro Bio Grow LLC, a New Jersey limited liability company ("MBG LLC")
**Submission Date:** March 12, 2026
**Confidential — Attorney-Client Privileged — Work Product**

---

## 1. Inventor Information

| Field | Information |
|-------|-------------|
| **Full Legal Name** | James Alfred Schmidt |
| **Title / Role** | Founder, Micro Bio Grow LLC |
| **Address** | 5 Timber Drive, Caldwell, NJ 07006 |
| **Citizenship** | United States |
| **Email** | code@mbgai.io |
| **Phone** | 201.247.5058 |

> **Note to attorney:** All rights in this invention are assigned to Micro Bio Grow LLC under work-for-hire and assignment provisions. Inventor is the sole named inventor at this time. If the mechanical engineering team (engaged under deferred payment + work-for-hire agreement) contributes patentable inventive concepts during prototype development, this disclosure should be updated to add co-inventors prior to non-provisional filing.

---

## 2. Assignee Information

**Assignee:** Micro Bio Grow LLC
**State of Organization:** New Jersey, United States
**Type:** Limited Liability Company
**Principal Place of Business:** 5 Timber Drive, Caldwell, NJ 07006

---

## 3. Date and Circumstances of Conception

| | |
|-|-|
| **Date of Conception** | March 2026 |
| **First Disclosure** | This document (attorney-client privileged) |
| **Reduction to Practice** | Partial (software components implemented and in commercial use; hardware design phase as of date of this disclosure) |

The invention was conceived by James Alfred Schmidt in the context of building the DeepSoilAI platform — a proprietary soil microbiology analysis system developed by MBG LLC. The specific need identified was eliminating manual, operator-dependent microscope stage movement and focus adjustment during soil sample captures, which represent the primary bottleneck in standardizing and scaling the sample processing workflow.

The software architecture supporting the invention's grid-based data model, image capture pipeline, database schema, and cloud synchronization system has been in active development and commercial use since at least August 2025, establishing dates of conception and partial reduction to practice. Specifically, the **multi-depth capture workflow** — in which the operator captures images at multiple discrete focal depths at each grid position, with each image stored against a `depth_level` metadata field in the production DeepSoilAI database — is already implemented and commercially operational in the manual version of the DSAI Desktop Application. This deployed, production-use multi-depth workflow constitutes direct partial reduction to practice of the z-stack capture methodology claimed in this disclosure; the StagePilot hardware automates what operators currently perform manually at each grid position.

---

## 4. Problem Statement — What Problem Does the Invention Solve?

### 4.1 The Manual Microscopy Problem

Compound light microscopy of biological samples (particularly soil microbiome samples) requires:

1. **Physical manipulation of the microscope stage** — The user must manually move the slide to each observation position, a process prone to positional drift, over/undershoot, and inability to reproducibly return to prior positions.
2. **Manual focus adjustment** — The operator must manually rotate fine-focus and coarse-focus knobs for each field of view. Focus accuracy is subjective and varies between operators.
3. **Manual image capture triggering** — The operator must decide when a field is in focus and manually trigger the camera.
4. **No standardized coverage protocol** — Without a predefined scanning pattern, operators routinely miss slide areas, re-image the same areas, or cannot guarantee uniform systematic coverage of the sample.

### 4.2 Consequences of the Manual Approach

- **Non-reproducibility:** Two operators analyzing the same slide may capture entirely different fields, making inter-lab comparison invalid.
- **Operator skill requirement:** The system requires trained microscopists; non-expert users cannot operate reliably.
- **Time cost:** A manual 25-position, multi-depth scan of a single slide requires 30–60 minutes of focused operator attention.
- **Data quality variance:** Manual focus decisions lead to inconsistent image sharpness within and across samples.
- **Incomplete organism population sampling:** Soil microbiome specimens prepared as wet mounts are three-dimensional; living organisms (ciliates, flagellates, amoebae, nematodes) are distributed at varying focal depths within the specimen thickness. At any single manually selected focal plane, organisms located above or below that plane are blurred below the detection threshold of the camera. A standard protocol requiring captures at 3–5 focal depths per position is therefore scientifically required — not merely preferable — to observe the complete organism population present at each field of view. Manual execution of this multi-depth requirement is error-prone and time-consuming; operators under time pressure routinely reduce depth captures or skip them entirely, systematically underestimating organism counts.
- **Scalability barrier:** High-throughput soil analysis (e.g., monitoring 100+ farm plots) becomes operationally impractical.

### 4.3 The Cost Barrier of Existing Motorized Solutions

Existing commercially available motorized microscope stage systems are designed for research institutions and pharmaceutical laboratories. These solutions are prohibitively expensive and inaccessible for the target market:

- Prior Scientific / Thorlabs motorized XY stages: **$2,000–$15,000+**
- Märzhäuser Wetzlar scan stages (OEM): **$5,000–$25,000**
- Fully integrated motorized compound microscopes (e.g., Nikon Ti2, Olympus IX83): **$30,000–$100,000+**
- These solutions require **proprietary closed software** with no API for third-party integration
- They are **designed for specific OEM microscopes** and are not retrofit-compatible with the broad universe of affordable generic trinocular compound microscopes ($300–$800 range) that represent the target customer's existing equipment

### 4.4 The Market Gap

There is no commercially available, affordable, universal retrofit solution that:
(a) Motorizes the XY stage and Z-focus of a **standard generic trinocular compound microscope**;
(b) Is **software-integrated** with a data management and AI analysis platform;
(c) Implements a **predefined scanning grid methodology** to ensure reproducible, systematic sample coverage;
(d) Can be operated by a **non-expert** user following automated prompts; and
(e) Is priced within reach of **small agricultural labs, soil consultants, and research programs** operating on limited equipment budgets.

This invention addresses all five gaps simultaneously.

---

## 5. Summary of the Invention

The invention is an **Automated Microscope Stage Controller System** (commercial product name: **StagePilot by DeepSoil.AI**) comprising:

### 5.1 Hardware Component — The Controller Device

A motorized adapter assembly that retrofits to the mechanical stage of a standard trinocular compound microscope. The device comprises:

- **XY Stage Motor Assembly**: Two stepper motors driving lead screws or rack-and-pinion mechanisms to translate the microscope slide in the X (left–right) and Y (forward–backward) directions relative to the objective
- **Z-Axis Focus Motor Assembly**: One stepper motor driving the microscope's existing coarse/fine focus knob shaft via a friction coupler, gear train, or direct drive adapter, enabling automated depth-of-focus adjustment
- **Universal Mounting System**: A clamp-based or screw-based adapter that attaches to the mechanical stage of a standard trinocular compound microscope without modification to the microscope body
- **Microcontroller Board**: An ESP32 or Arduino-class microcontroller with integrated motor driver circuits (e.g., TMC2209 or A4988), limit/home switches, and USB communication interface
- **Host Communication Interface**: USB serial (CDC) connection to the host computer running the DeepSoilAI Desktop Application

### 5.2 Software Component — The Automation Orchestration System

Software modules embedded within the existing **DeepSoilAI Desktop Application** (an Electron-based desktop application for Windows, macOS, and Linux) that:

- Communicate with the controller device via USB serial protocol
- Translate the existing alphanumeric grid coordinate system (positions A1 through E5 in a 5-column × 5-row matrix) into stepper motor step counts and XY calibrated coordinates
- Execute automated scanning sequences: systematically traversing all (or user-selected) grid positions in a serpentine or raster path
- At each grid position, execute a **multi-depth capture sequence**: driving the Z-axis through a user-configured range of focal depths, triggering camera capture at each depth level
- Store all captured images with metadata (grid position, depth level, microscope settings, timestamp, sample ID) in the existing DeepSoilAI database schema
- Present a simplified user interface requiring only: (1) load slide, (2) set scan parameters, (3) press Start — replacing the multi-step manual workflow

### 5.3 Method Component — The Grid-Based Automated Scanning Method

A method of systematically and reproducibly imaging a biological sample on a microscope slide comprising:
- Defining a predetermined grid of observation positions on the slide using alphanumeric coordinates
- Automatically driving an actuated microscope stage to each grid position in a defined traversal sequence
- At each position, automatically acquiring camera images at one or more focal depths
- Storing images with associated positional and depth metadata for downstream analysis
- Optionally transmitting acquired images to a cloud-based AI analysis pipeline for organism detection and quantification

---

## 6. Key Points of Novelty

The following aspects of the invention are believed to be novel and non-obvious over the known prior art:

1. **Universal Retrofit Architecture**: The device attaches to the mechanical stage of a standard, commercially available generic trinocular compound microscope without requiring any modification to the microscope itself, enabling a cost-effective upgrade path for existing equipment already owned by the target market.

2. **Integrated Software-Hardware System for Soil Microbiology**: The combination of the hardware controller with a proprietary soil sample analysis software platform specifically designed for soil microbiology (bacteria, fungi, nematodes, protozoa detection) is novel as an integrated product offering.

3. **Standardized Alphanumeric Grid Protocol**: The use of a predefined 5×5 alphanumeric grid schema (A1–E5) as the standard coverage unit for microscope slide imaging, with each position tracked in a relational database and linked to sample and slide metadata, is a novel methodology for systematic soil sample documentation.

4. **Multi-Depth Automated Z-Stack Capture at Each Grid Position**: The automatic execution of focus-depth sequences at each grid position, capturing a series of images through the focal plane of interest, combined with metadata tagging linking each image to its specific (grid position, depth level) coordinate pair.

5. **Deskilled Operation Interface**: The reduction of a complex multi-step manual microscopy workflow to a three-step automated process (load → configure → run) that can be executed by non-expert users without microscopy training.

6. **AI Analysis Pipeline Integration**: End-to-end integration of the hardware-controlled capture workflow with a cloud-based AI analysis pipeline for automated organism detection, quantification, and compliance scoring against agricultural standards (e.g., EAC Ubutaka organic certification requirements).

7. **Programmable Scan Path Algorithms**: A navigation algorithm engine supporting multiple traversal strategies over the grid, including: (a) serpentine (boustrophedon) — the default, minimizing total stage travel distance and reducing scan time and mechanical wear; (b) raster (row-by-row left-to-right); (c) spiral (inside-out or outside-in from grid center); (d) random/stochastic sampling — pseudo-random or quasi-random selection of N positions from the full grid, enabling statistically valid operator-independent sampling methodologies; and (e) user-defined custom position sequences. The scan path algorithm is selectable at scan configuration time without hardware changes.

8. **Variable and Configurable Grid Dimensions**: The scanning grid is not fixed at 5×5. The grid coordinate engine supports user-configurable dimensions (M rows × N columns, where M, N are integers bounded by slide travel limits and objective field of view), adjustable inter-position step distances calibrated in physical stage coordinates, and region-of-interest (ROI) subset selection within any defined grid. This enables the same device to support diverse slide sizes, sample spread characteristics, and analysis protocols — including both systematic full-slide surveys and sparse statistical sampling designs.

9. **Xylo AI Agentic Platform Integration**: The StagePilot system is designed to integrate with **Xylo**, MBG LLC's proprietary AI agent platform that serves as the core intelligence layer of the DeepSoilAI ecosystem. Xylo provides agentic orchestration of the full capture-to-analysis pipeline: directing scan configuration decisions, coordinating organism detection model execution, managing the AI analysis queue, interpreting results, and surfacing actionable outputs to the user. The StagePilot hardware and firmware implement a structured device API that Xylo agents consume, enabling Xylo to autonomously direct the StagePilot — issuing scan commands, adjusting scan parameters mid-scan based on preliminary detection results, and triggering video acquisition on organism detection — without requiring manual user intervention at each step. Additionally, the Control Board hardware is designed to accommodate a low-power edge inference co-processor — such as an ARM Cortex-M class NPU, a dedicated CNN accelerator, or equivalent — enabling lightweight Xylo inference models to run locally on the device for real-time capture-quality gating and preliminary organism detection at point of capture, without cloud round-trip latency. This architecture allows Xylo to operate in a hybrid cloud-edge mode, improving in capability over time through model updates delivered via OTA without hardware replacement.

10. **Organism-Group-Specific Modular Detection Architecture**: A modular ML model deployment system in which separate, independently trained and independently updatable detection models are assigned to distinct soil organism taxonomic groups, including but not limited to: flagellates, amoebae, ciliates, nematodes, fungal hyphae, fungal spores, bacterial microcolonies, and arthropod fragments. Each model is optimized for the characteristic morphology, size range, and optical signature of its target group. Models are individually updateable via OTA software update, enabling continuous improvement of any single organism group's detection accuracy without modifying the hardware or the models for other groups.

11. **Motile Organism Video Capture and Movement Pattern Classification**: A video acquisition mode in which the system — upon detection of motile organisms in a field of view (either by operator trigger or automated organism-presence detection) — automatically captures a short video sequence (duration configurable, default 3–10 seconds) at the current grid position and focal depth. A downstream motion analysis module classifies organism movement patterns to aid in organism identification by behavioral signature, including: (a) helical whip-driven propulsion characteristic of flagellates; (b) cilia-driven rotation and translational motion characteristic of ciliates; (c) pseudopodal extension and cytoplasmic streaming characteristic of amoebae; (d) sinusoidal undulatory locomotion characteristic of nematodes. Video sequences and movement classification metadata are stored in the DeepSoilAI database alongside still capture frames and transmitted to the cloud AI analysis pipeline for species-level identification augmentation.

12. **Automated Image Quality Optimization Pipeline**: An image preprocessing and quality optimization pipeline executing either on the Control Board's embedded processor, within the DSAI Desktop Application's capture module, or as a combination of both, that automatically adjusts image quality parameters including: (a) automatic contrast and brightness normalization based on per-frame histogram analysis; (b) white balance correction optimized for both stained (e.g., direct-count staining with fluorescent dyes) and unstained wet-mount specimens; (c) sharpness-based focus quality scoring across z-stack frames to automatically select or rank optimal focal planes; (d) background illumination non-uniformity compensation (flat-field correction) using a stored dark-field and bright-field calibration reference; and (e) dynamic range optimization for objectives at different magnification levels. The optimization pipeline parameters are tunable per objective, stain protocol, and organism group.

13. **OTA Firmware Updates and Closed Platform Architecture**: The Control Board firmware architecture supports over-the-air (OTA) updates delivered through the StagePilot connection to the DSAI Desktop Application, enabling MBG LLC to continuously deploy capability improvements, new organism detection models, new scan path algorithms, and hardware compatibility updates post-deployment without device recall or manual re-flashing. The system is designed as a **closed platform**: full StagePilot functionality — including all automation features, ML inference modules, grid orchestration, video capture, and image optimization pipelines — is accessible exclusively through the DeepSoilAI platform. This architecture ensures product integrity, data security, and ongoing feature delivery as a managed service, and constitutes a novel integration of embedded hardware with a proprietary SaaS platform delivery model in the microscopy instrument category.

14. **Self-Print Design Plans Distribution Model — Electronic Mechanical Plans as Licensed Intellectual Property**: A tiered product distribution model in which MBG LLC licenses the StagePilot mechanical design files — including 3D-printable CAD files, dimensioned assembly drawings, printed circuit board (PCB) fabrication files (Gerbers), and bill of materials — directly to end users as a standalone digital product purchase. Under this model, the end user independently fabricates the mechanical chassis and purchases commodity electronic components; MBG LLC separately sells a pre-programmed, authenticated **Control Board module** (or firmware-loaded microcontroller) required to operate StagePilot functionality within the DeepSoilAI platform. This architecture: (a) allows users to fully customize the mechanical assembly to fit non-standard microscope configurations not addressed by MBG's stock mounting system; (b) eliminates mechanical component manufacturing costs from MBG's supply chain for the DIY segment; (c) creates a digital plans revenue stream independent of physical product; (d) preserves MBG's platform IP by maintaining the Control Board and platform authentication as the non-replicable component of the system; and (e) enables a community-driven ecosystem of custom mounting adapters, slide holders, and accessory designs while the core electronic and software IP remains protected.

15. **Bring-Your-Own-Hardware (BYOH) SBC and Direct Workstation Control Embodiment — Zero MBG Hardware Deployment**: A further reduced-cost deployment embodiment in which the end user supplies **all hardware** — including the single-board computer or microcontroller functioning as the motor pulse generator and the commodity stepper motors — and MBG LLC provides **only software and firmware** (licensed StagePilot firmware image, DSAI Desktop Application, and cloud platform access) as the deliverable. Two deployment modes are disclosed: **(a) Raspberry Pi Standalone Mode**, in which a user-supplied Raspberry Pi (Model 4, 5, or Zero 2W) runs both the StagePilot firmware (motor control, homing, grid traversal) and the DSAI Desktop Application simultaneously, with GPIO pins driving stepper motors directly through commodity ULN2003 driver boards, creating a self-contained field workstation requiring only the Pi, motors, a display, and the microscope; and **(b) Direct Workstation Three-Cable Mode**, in which a user-supplied Arduino Nano, Raspberry Pi Pico, or equivalent commodity microcontroller acts as a thin USB-connected pulse generator while the DSAI Desktop Application running on the user's existing computer performs all motion planning, grid orchestration, and camera control — the three cables being USB-C to the microcontroller, USB to the microscope camera, and the microscope power cord. The BYOH embodiment is enabled by the power budget of three 28BYJ-48 stepper motors (approximately 240mA × 5V × 3 = 3.6W total) plus the microcontroller (approximately 0.15W), totaling under 4W — well within USB 3.0 bus power limits (4.5W at 900mA) and far below USB-C limits (15W at 3A) — eliminating the need for any external power supply. Platform authentication in the BYOH tier is implemented as a **software-only license key** validated against MBG's cloud licensing server at firmware activation, replacing the hardware cryptographic token used in dedicated Control Board tiers while preserving platform gating and SaaS subscription revenue. This embodiment: (a) reduces the end-user's total hardware cost to approximately $30–$60 (commodity motors, driver boards, and a microcontroller the user may already own); (b) eliminates **all** MBG hardware manufacturing, inventory, and shipping costs for this tier; (c) creates a pure software/firmware licensing revenue stream; (d) serves as a proof-of-concept and market validation vehicle — users who validate the system at the BYOH tier become natural upgrade candidates for higher-tier StagePilot hardware offering superior precision, build quality, and plug-and-play convenience; and (e) positions MBG to capture the absolute-lowest-cost segment of the microscope automation market where no competitor currently operates.

---

## 7. Description of the Invention's Operation

### 7.1 Setup

1. User installs the StagePilot device onto the mechanical stage of their trinocular compound microscope by attaching the universal clamp assembly to the stage body.
2. User connects the Z-axis motor coupler to the fine focus knob shaft.
3. User connects the USB cable from the controller board to the host computer.
4. User launches the DeepSoilAI Desktop Application on the host computer.
5. The application detects the controller device via USB serial enumeration and confirms connectivity.
6. User performs a one-time calibration: the software homes all axes (drives to limit switches), then prompts the user to center a reference slide, establishing the grid origin point.

### 7.2 Standard Scan Operation

1. **Sample Setup**: User creates or selects a Sample and Slide record in the DeepSoilAI application.
2. **Slide Loading**: User places the prepared microscope slide on the stage and locks it in the standard slide holder.
3. **Scan Configuration**: User selects:
   - Grid positions to capture (defaults to all 25; can be a subset)
   - Depth levels per position (e.g., 3 depths: 0µm, +25µm, +50µm from base focus)
   - Images per depth level (defaults to 1)
   - Objective magnification (sets scale factor for motor step calculations)
4. **Automated Scan Execution**: User presses "Start Scan." The software:
   a. Commands the controller to home (if not already homed)
   b. Moves to grid position A1 (top-left of grid)
   c. Waits for settle time (configurable, default 500ms)
   d. Executes Z-stack capture sequence (move Z to each depth level, trigger camera, store image)
   e. Advances to A2, A3, A4, A5 (end of row)
   f. Advances to B5 (serpentine reversal), then B4, B3, B2, B1
   g. Continues until all selected positions are captured
   h. Returns stage to home position
5. **Results**: All 25 positions × N depths are now in the DeepSoilAI database, organized by grid position and depth level, ready for AI analysis submission.

### 7.3 AI Analysis Pipeline

1. User reviews captured images in the DeepSoilAI grid browser interface.
2. User submits sample for AI analysis via the cloud platform.
3. The cloud AI pipeline processes each grid position image, detecting and quantifying organisms (bacteria, fungi, nematodes, protozoa).
4. Results are returned to the desktop application and displayed as organism counts, density maps, and compliance scores.

---

## 8. Commercial Applications and Target Markets

### 8.1 Primary Markets

- **Soil microbiology laboratories** serving commercial agriculture: regenerative farms, vineyards, organic operations
- **University agricultural research programs**: soil science, agronomy, plant pathology departments
- **Environmental consulting firms**: land remediation, ecological baseline surveys
- **Agricultural certification bodies**: testing labs supporting organic, GlobalG.A.P., EAC Ubutaka, or similar standard compliance
- **Soil health service providers**: consultants who travel to farms and analyze samples on-site

### 8.2 Secondary Markets

- **Any compound microscopy application** requiring systematic, reproducible grid imaging of biological slides (not limited to soil): water quality testing, beverage microbiology, food safety, clinical microbiology education
- **Research applications**: any lab performing manual slide scanning that cannot afford institutional-grade motorized stages

### 8.3 Revenue Model

- **Direct hardware sales**: StagePilot device unit sales via DeepSoilAI platform or agricultural equipment distributors
- **Bundled system sales**: Controller + DeepSoilAI software subscription sold as complete "automated soil microscopy workstation" bundle
- **SaaS platform subscription**: DeepSoilAI subscription plans (Hobbyist $29/mo → Pro $99/mo → Business $299/mo) tethered to device purchase
- **AI analysis token credits**: per-sample AI analysis charges layered on top of subscription
- **Enterprise systems integration**: custom deployments for high-throughput labs
- **Digital design plans licensing**: sale of StagePilot mechanical design file packages (3D-printable STL/STEP files, PCB Gerbers, dimensioned drawings, BOM) as a digital product — enabling a self-print DIY tier for ultra-budget users and a recurring revenue stream independent of physical unit sales
- **Control Board module sales (DIY channel)**: standalone sale of the pre-programmed, platform-authenticated StagePilot Control Board to DIY builders who self-fabricate the mechanical chassis from purchased plans, preserving platform IP and authentication revenue while eliminating mechanical manufacturing cost from MBG's cost structure for this segment
- **BYOH firmware license + subscription (zero-hardware channel)**: licensed StagePilot firmware image and DSAI Desktop activation sold as a digital-only product to users who supply all their own hardware (Raspberry Pi, Arduino, motors, drivers) — MBG ships nothing physical; revenue is pure software licensing fee plus ongoing SaaS subscription

### 8.4 Competitive Positioning

The StagePilot product family targets the **"prosumer and small lab" segment** currently unserved by high-end motorized stages: customers who own a $300–$800 generic laboratory microscope (readily available from OMAX, AmScope, Swift, Labomed, and similar brands) and need to add systematic automation without replacing their equipment. The four-tier product family ensures every customer segment — from the absolute-lowest-cost hobbyist to the professional lab — has an entry point:

| Tier | Description | Est. User Cost | MBG Revenue Source |
|------|-------------|---------------|--------------------|
| **T1 — BYOH** | User supplies all hardware (Pi/Arduino + commodity motors); MBG provides firmware license + DSAI platform access only | $30–$60 hardware + software license | Firmware license fee + SaaS subscription |
| **T2 — DIY Plans + Board** | User purchases digital design plans + MBG-provisioned Control Board; self-prints mechanical chassis | $100–$150 total | Plans license + Control Board sale + SaaS subscription |
| **T3 — Budget Kit** | MBG-manufactured complete StagePilot unit with 28BYJ-48 motors, 3D-printed chassis, pre-assembled | $249–$299 | Hardware margin + SaaS subscription |
| **T4 — Mid-Range Pro** | MBG-manufactured StagePilot unit with NEMA 17 motors, TMC2209 silent drivers, CNC-cut aluminum chassis | $550–$650 | Hardware margin + SaaS subscription |

This tiered structure positions MBG to capture the entire addressable market — from the $30 hobbyist to the $650 professional lab — while maintaining SaaS subscription revenue across every tier. The BYOH tier in particular occupies a price point where **no existing microscope automation product operates**, creating a new market category.

---

## 9. Prior Public Disclosures

To inventor's knowledge as of the date of this disclosure:

- The DeepSoilAI software platform has been in active development and internal testing since 2024.
- The overall software system (grid capture, database schema, camera integration) has been in development for commercial use but **has not been the subject of any public patent disclosure, published patent application, academic publication, trade show demonstration, or public sale** as of the date of this document.
- The specific hardware retrofit device described herein **has not been reduced to practice (no prototype built)**, **has not been demonstrated publicly**, and **has not been offered for sale** as of the date of this disclosure.
- A meeting with a **mechanical engineering team to discuss hardware development** is scheduled for the week of March 16, 2026. **The provisional application should be filed before or concurrent with this meeting to ensure no inventor-created prior art issues arise from technical disclosures in that meeting.**

> **Note to attorney:** Please advise on whether an NDA should be executed with the ME team before the Monday meeting as an additional precaution, and confirm whether the meeting constitutes a potential § 102(b)(1)(A) grace period trigger.

---

## 10. Related Prior Art Known to Inventor

The inventor is aware of the following categories of prior art, none of which is believed to anticipate or render obvious the claimed invention in its specific combination:

- High-end commercial motorized XY/Z microscope stages from Prior Scientific, Thorlabs, Märzhäuser Wetzlar, Applied Scientific Instrumentation (ASI)
- The OpenFlexure project (open-source 3D-printed microscope platform — a complete microscope replacement, not a retrofit adapter)
- Generic Alibaba/AliExpress motorized XY translation stages ($200–$800) — these exist but are not integrated with any biological sample analysis software, do not implement a grid-scan methodology, and are not designed as microscope retrofit devices
- No prior art is known that combines: (a) universal retrofit mounting for generic microscopes + (b) grid-based scanning protocol + (c) soil microbiology software integration + (d) AI analysis pipeline integration

> **Note to attorney:** A full prior art search is requested as part of the non-provisional prosecution process. Inventor requests advisement on whether a preliminary search is warranted before provisional filing.

---

## 11. Supporting Documentation Attached

The following documents are submitted alongside this Disclosure Statement as part of the provisional patent package:

1. **Technical Description** — Detailed specification of hardware, software, and method embodiments (`technical-description.md`)
2. **Figures and Diagrams** — Descriptions of 8 figures for professional illustration (`figures-descriptions.md`)
3. **Prior Art Summary** — Expanded survey of known prior art with differentiation analysis (`prior-art-summary.md`)
4. **Hardware Design Specification** — Engineering requirements for the controller device (`design/hardware-specification.md`)
5. **Communication Protocol Specification** — Serial protocol defining software–hardware interface (`design/communication-protocol.md`)
6. **Bill of Materials** — Component lists and cost estimates for budget and mid-range embodiments (`design/bill-of-materials.md`)

---

## 12. Inventor Declaration

I, **James Alfred Schmidt**, declare that:

- I am the original inventor of the subject matter described in this Invention Disclosure Statement.
- I have reviewed this disclosure and believe it to be accurate and complete to the best of my knowledge.
- I have not made any public disclosure of this invention that would bar patentability under 35 U.S.C. § 102.
- I assign all right, title, and interest in this invention, including any resulting patent applications and patents, to **Micro Bio Grow LLC**, a New Jersey limited liability company.
- I authorize Lawrence G. Fridman, Esq. to prepare and file a provisional patent application in the United States Patent and Trademark Office on behalf of Micro Bio Grow LLC based on this disclosure.

**Inventor Signature:** ___________________________
**Printed Name:** James Alfred Schmidt
**Date:** ___________________________

---

*This document is confidential and protected by attorney-client privilege and work product doctrine. Do not distribute outside of MBG LLC and its retained patent counsel.*
