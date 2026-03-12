# OpenFlexure — Strategic Options Analysis
## StagePilot by DeepSoil.AI — Hardware Development Strategy

**Document Type:** Internal Strategy & Decision Reference  
**Entity:** Micro Bio Grow LLC  
**Date:** March 2026  
**Classification:** Confidential — Internal Use Only

> **Purpose:** This document evaluates the OpenFlexure open-source microscope stage project as a potential reference point, design inspiration, or build foundation for the StagePilot hardware development program. It covers licensing constraints, three viable strategic paths, financial implications, and recommended decision criteria.

---

## 1. What Is OpenFlexure?

**OpenFlexure** is an open-source, 3D-printable motorized microscope stage and full microscope system developed primarily by the Mechanical Engineering Research group at the University of Bath (UK), with contributions from a global open-source community. The project comprises:

- A **flexure-based XY and Z stage** machined from a single 3D-printed block using compliant flexure mechanisms (spring-like hinges printed in place) rather than traditional linear rails or lead screws
- A **delta-geometry motion system** that uses three motors to independently drive the Z and XY axes simultaneously through linked flexure elements
- A **Sangaboard control board** (also open-source) using a Raspberry Pi as the compute host and an Arduino-based motor controller
- Full **microscope kit designs** (OpenFlexure Microscope) designed for low-resource settings including field deployment in developing nations

**Key technical characteristics:**
| Feature | OpenFlexure | StagePilot (current design) |
|---------|-------------|----------------------------|
| Motion mechanism | Compliant flexures (3D-printed in place) | Traditional linear carriages + lead screws |
| Axis coupling | Delta-coupled XY+Z (3 motors control 3 axes simultaneously) | Independent axes (1 motor per axis) |
| Travel range | ~8mm XY, ~4mm Z (standard design) | 75×50mm XY, variable Z |
| Typical resolution | ~50nm theoretical (unloaded) | ≤10µm production spec |
| Intended use | High-precision point measurements | Broad-field systematic grid scanning |
| Slide coverage | Single fixed position | Full 5×5 grid (25 positions across slide) |

**Critical finding:** OpenFlexure's ~8mm XY travel range is **insufficient** for StagePilot's 5×5 grid scanning requirement, which demands approximately 60×40mm of coverage. OpenFlexure is optimized for high-resolution small-area imaging; StagePilot requires broader travel at working (rather than research) precision. These are different design points.

---

## 2. Licensing — What OpenFlexure's License Allows and Prohibits

OpenFlexure hardware files are licensed under the **CERN Open Hardware Licence Version 1.2 (CERN OHL v1.2)**. OpenFlexure software (Sangaboard firmware, Python control library) is licensed under **GNU General Public License v3.0 (GPL v3.0)**.

### 2.1 CERN OHL v1.2 — Hardware Files

| You Can | You Cannot |
|---------|-----------|
| Download, study, modify, and build the hardware for any purpose | Remove or obscure the CERN OHL notice and attribution |
| Use the design as inspiration without incorporating files | Distribute a modified version without making the modified source files publicly available under CERN OHL |
| Manufacture and sell products **based on** the design | Sell a closed-source modified version — any distributed derivative must release the full hardware source (CAD, schematics, BOM) |
| Use for internal prototyping | Claim ownership of the original design elements |

**The copyleft problem:** CERN OHL v1.2 is a **strong copyleft license**. If MBG incorporates OpenFlexure hardware files (STL, STEP, KiCad) into StagePilot and distributes the StagePilot product, MBG is **required** to release the StagePilot hardware files (including all modifications) under CERN OHL v1.2. This would make StagePilot's mechanical design publicly available to every competitor.

### 2.2 GPL v3.0 — Software/Firmware

GPL v3.0 is also a strong copyleft license. If StagePilot firmware incorporates GPL-licensed code (Sangaboard firmware, Python motor control library), the StagePilot firmware must also be released under GPL v3.0 — making it open source. Given that the StagePilot firmware is a key element of the patent application and the closed-platform authentication model, this is **not acceptable** for MBG's commercial strategy.

### 2.3 Bottom Line on Licensing

**MBG cannot incorporate OpenFlexure hardware files or software into a closed commercial product without triggering the copyleft obligation to release StagePilot's own hardware and firmware designs publicly.**

This does not prevent MBG from:
- Reading the OpenFlexure design files for education and learning
- Understanding the design principles and applying them in a **clean-room redesign**
- Citing OpenFlexure in the patent's prior art section (it is already cited in `prior-art-summary.md`)
- Participating in the OpenFlexure community to understand the technology

---

## 3. Three Strategic Paths

### Path A: Clean-Room Inspired Design (RECOMMENDED — Current Approach)

**What it means:** The ME team designs StagePilot from scratch, informed by the same general engineering principles visible in the open-source community but not copying any OpenFlexure source files. The team may study OpenFlexure and other open-source designs to understand what works, but all CAD, schematics, and firmware are original MBG work product.

**Legal status:** Clean and defensible. No copyleft contamination. All StagePilot hardware and firmware IP remains exclusively owned by MBG.

**Financial cost:** Full ME team design hours. This is the path already costed in `me-engagement-terms.md`. No savings from reusing open-source files.

**Time to prototype:** Full design cycle — estimated 10–14 weeks per `me-engagement-terms.md` Deliverable timeline.

**What MBG can borrow without legal risk:**
- General architectural concepts (flexure-based motion is in the public domain as a concept; specific OpenFlexure geometry and files are not)
- Standard lead screw + carriage geometry (ubiquitous prior art; not OpenFlexure-specific)
- Standard control board topologies
- Community-validated component choices (motor types, driver ICs, MCU families)

---

### Path B: Open-Source Contribution Model (STRATEGIC OPTION — Future)

**What it means:** MBG contributes to the OpenFlexure project under its license terms — potentially submitting a new high-travel stage variant to the project that addresses the scan-coverage gap. In exchange, MBG builds credibility in the academic/research community and has access to community contributions.

**Legal status:** Compatible with CERN OHL — if you contribute hardware under CERN OHL, you are publicly releasing that hardware design. Compatible with MBG's strategy **only for hardware that MBG chooses to make public** (e.g., a simplified version of the chassis) while keeping the firmware, authentication, and software closed.

**When this makes sense:**
- If MBG wants to build a research/academic market segment alongside the commercial product
- If MBG wants to generate inbound community interest and developer contributions to the chassis design
- As a long-term brand building strategy after the product is established and the non-provisional patent is filed

**What stays closed even under this model:**
- StagePilot firmware (authentication, protocol engine, grid orchestration) — not contributed to OpenFlexure; remains proprietary
- DSAI Desktop Application — remains closed-source commercial software
- AI analysis models — remain proprietary

---

### Path C: OpenFlexure Platform Certification / Compatibility Layer (FUTURE OPTION)

**What it means:** Rather than competing with OpenFlexure, MBG develops a **StagePilot compatibility layer for OpenFlexure-based systems**: a firmware module and DSAI Desktop driver that makes OpenFlexure-based microscopes controllable by the DSAI platform. OpenFlexure users gain access to the DSAI ecosystem (AI analysis, grid scanning software, cloud platform); MBG gains access to the established OpenFlexure user base (thousands of deployed devices in research institutions globally).

**Legal status:** This is a **software interoperability** play — MBG writes a new driver to communicate with OpenFlexure's Sangaboard over its existing USB serial protocol. MBG does not incorporate GPL code; it writes a new communicating program at arm's length. This is legally analogous to writing a printer driver — the existence of the GPL-licensed device driver does not contaminate the calling application. Consult Fridman on GPL interoperability boundaries before proceeding.

**Financial model:** OpenFlexure users who subscribe to DSAI are a software-only revenue stream — no hardware cost to MBG, 100% margin on the SaaS subscription. The `IStageController` interface in the existing DSAI Desktop codebase already supports this architecture; an OpenFlexure driver would be one more implementation.

**When this makes sense:**
- After the core StagePilot product is launched and stable
- As a market expansion play into academic/research institutions (OpenFlexure's primary deployment context)
- If an OpenFlexure driver can be built without GPL contamination (confirm with counsel)

---

## 4. Financial Scenarios — Build Cost Impact

| Scenario | ME Design Cost | Time to Prototype | IP Risk | Notes |
|----------|---------------|-------------------|---------|-------|
| Path A — Full clean-room design | High (full ME hours as quoted) | 10–14 weeks | None | Current plan; patent-safe |
| Path A + OpenFlexure community components | Medium (reduce chassis design time by ~20–30% by referencing open hardware patterns) | 8–12 weeks | Low if files not copied | ME team studies community work, designs independently |
| Path B — Open-source contribution | Lower (community contributes to chassis) | Longer (community timelines unpredictable) | Medium (chassis becomes public) | Only viable post-launch |
| Path C — Compatibility layer only | Software only (~2–4 weeks of developer time) | Immediate (no new hardware) | Low | Not a hardware product; a driver |

**Near-term financial relief option:** If Fridman's $3K legal fee and ME team costs are creating cash pressure simultaneously, Path C (OpenFlexure compatibility driver) generates **zero hardware manufacturing cost and zero ME engagement cost** — it is purely a software deliverable that an existing developer could build. It would not replace the StagePilot hardware product, but it could generate early SaaS revenue from the OpenFlexure community while the hardware development cycle proceeds.

---

## 5. What OpenFlexure Can Teach Us (Without Legal Risk)

Even under Path A, studying OpenFlexure is valuable engineering research. Key learnings applicable to StagePilot design without copying any files:

1. **Flexure geometry for Z-axis coupling** — OpenFlexure demonstrates that 3D-printed compliant mechanisms can achieve sub-micron repeatability. For StagePilot's Z-axis focus knob engagement, a flexure-based friction wheel mount (instead of a rigid clamp) may reduce knob-size sensitivity and improve coupling consistency across the 25–45mm diameter range in the hardware spec.

2. **Motor current profiles** — OpenFlexure community documentation discusses optimal microstepping profiles for 28BYJ-48 motors that reduce vibration. This is community knowledge (not copyrightable) applicable to StagePilot's T3 budget tier.

3. **Backlash compensation in software** — OpenFlexure's firmware includes a software backlash compensation algorithm. The **concept** and **approach** are in the public domain once published in research papers or documentation. MBG can implement its own version in StagePilot firmware without copying OpenFlexure code.

4. **Universal clamp geometry approaches** — OpenFlexure community members have built many microscope stage adapters. Studying the variety of clamp geometries (without copying any specific design) informs MBG's ME team of what has and hasn't worked in the field.

---

## 6. Recommended Decision

For the current build cycle:

1. **Proceed with Path A** — clean-room design by ME team. This is already the plan, protects all IP, and is consistent with the patent application.
2. **Authorize ME team to study OpenFlexure documentation and research papers** as engineering background, but **not to copy or incorporate any source files** (CAD, STL, firmware). Document this instruction in the ME Engagement Agreement.
3. **Add Path C to the product roadmap** as a post-launch software initiative. Assign a developer to evaluate OpenFlexure's Sangaboard protocol and confirm GPL interoperability boundaries with Fridman.
4. **Add Path B to the long-term strategy** (12–18 months post-launch) as a potential academic market play after the non-provisional patent is filed and the product is established.

---

## 7. Action Items

| Action | Who | Priority | Notes |
|--------|-----|----------|-------|
| Add explicit "no source file copying" instruction to ME Engagement Agreement | James Schmidt + attorney | High — before ME kickoff | Protects clean-room status |
| Confirm GPL interoperability boundary for Path C with Fridman | James Schmidt | Medium | Before assigning developer to OpenFlexure driver |
| Add OpenFlexure as prior art reference in patent application (already done) | Done — see `prior-art-summary.md` | Complete | |
| Evaluate Sangaboard protocol spec for Path C compatibility driver | Developer TBD | Low — post-launch | Requires GPL counsel clearance first |

---

*This document is confidential and proprietary to Micro Bio Grow LLC.*  
*Draft Rev 0.1 — March 12, 2026*
