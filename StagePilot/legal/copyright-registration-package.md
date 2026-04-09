# StagePilot by DeepSoil.AI — Copyright Registration Package

**Document Type:** Copyright Registration Preparation — Internal Reference  
**Entity:** Micro Bio Grow LLC, 5 Timber Drive, Caldwell, NJ 07006  
**Claimant / Author:** James Alfred Schmidt (individual works) and/or Micro Bio Grow LLC (works made for hire)  
**Prepared:** March 2026  
**Status:** Pending review by Lawrence G. Fridman Esq. before filing

> **Attorney note:** Please advise on (1) whether the individual works listed below should be registered separately or as a collection under a single application; (2) the correct authorship designation — James Schmidt as individual author vs. MBG LLC as employer/work-for-hire claimant; (3) the appropriate form type for 3D model files (STL/STEP) — whether these are best classified as visual arts (Form VA equivalent) or another category; and (4) whether registration should be done before or after the provisional patent application is filed.

---

## 1. Why Register — Quick Reference

| Protection | Automatic? | Registration Required? | Benefit of Registration |
|-----------|-----------|----------------------|------------------------|
| Copyright exists | ✅ Yes, upon creation | No | Basic protection exists without filing |
| Statutory damages (up to $150,000/infringement for willful) | ❌ No | ✅ Yes | Only available if registered **before** infringement occurs (or within 3 months of publication) |
| Attorney's fees recovery | ❌ No | ✅ Yes | Only available if registered timely |
| Public record of ownership | ❌ No | ✅ Yes | Creates presumption of validity in litigation |
| Customs recordation (block infringing imports) | ❌ No | ✅ Yes | Enables US Customs enforcement |

**Registration fee:** $65 per application (single work, online eCO system) or $85 (paper). Group registration of related unpublished works may cover multiple files under one application.

**Registration system:** US Copyright Office eCO (Electronic Copyright Office) at copyright.gov/registration

---

## 2. Works to Register

### 2.1 Firmware / Software Code

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| StagePilot Firmware — Arduino/AVR variant | C++ firmware for ATmega328P (Arduino Nano) implementing USB serial protocol, AccelStepper motor control, G-code-inspired command parser, homing routines, grid traversal, limit switch handling | .ino, .cpp, .h source files | TX (Computer Program) |
| StagePilot Firmware — RP2040 variant | MicroPython/C firmware for Raspberry Pi Pico implementing same protocol | .py / .c source files | TX (Computer Program) |
| StagePilot Firmware — Raspberry Pi variant | Python service for RPi GPIO motor control, local socket interface to DSAI Desktop | .py source files | TX (Computer Program) |
| DSAI Desktop — IStageController BYOH driver | TypeScript/JavaScript module implementing IStageController interface for BYOH serial protocol | .ts source files | TX (Computer Program) |

### 2.2 Technical Drawings and 2D Documentation

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| StagePilot assembly drawings — XY stage | Dimensioned 2D engineering drawings with tolerances, callouts, assembly notes | PDF / DXF | VA (Visual Arts — Technical Drawing) |
| StagePilot assembly drawings — Z bracket | Same | PDF / DXF | VA |
| StagePilot assembly drawings — universal clamp | Same | PDF / DXF | VA |
| StagePilot assembly drawings — slide holder | Same | PDF / DXF | VA |
| StagePilot PCB schematic | Full circuit schematic for Control Board | PDF / KiCad | VA |
| StagePilot PCB layout | Board layout (copper layers, silkscreen, drill) | PDF / KiCad | VA |

### 2.3 3D Model Files

| Work | Description | Format | Notes |
|------|-------------|--------|-------|
| StagePilot frame — XY carriage assembly | 3D-printable model | STL / STEP | Registration of 3D model files as pictorial/graphic works is accepted by USCO; useful articles doctrine limits functional feature protection but protects the expressive/design elements of the file |
| StagePilot Z-axis bracket | 3D-printable model | STL / STEP | Same note |
| StagePilot universal clamp body | 3D-printable model | STL / STEP | Same note |
| StagePilot slide holder | 3D-printable model | STL / STEP | Same note |

> **Note on 3D models and the useful articles doctrine:** Copyright in a 3D model file of a functional part protects the file (and its expressive design elements) but not the functional features of the part itself. This means copyright will prevent someone from copying and distributing the STL file, but won't prevent them from independently designing a bracket that performs the same function. The patent covers the functional protection. Register the files anyway — file copying is the most common infringement vector for digital plans products.

### 2.4 Written Documentation

| Work | Description | Format | Recommended Form Type |
|------|-------------|--------|----------------------|
| StagePilot Plans Package — Assembly Instructions | Step-by-step illustrated assembly guide | PDF / MD | TX (Literary Work) |
| StagePilot Plans Package — Calibration Procedure | Calibration and setup guide | PDF / MD | TX |
| StagePilot Plans Package — Microscope Compatibility Reference | Tested microscope models and adapter notes | PDF / MD | TX |
| StagePilot BYOH Setup Guide | Wiring diagrams, firmware flash instructions, troubleshooting | PDF / MD | TX |

---

## 3. Registration Information for Each Application

### 3.1 Applicant / Claimant Information

```
Claimant Name:     Micro Bio Grow LLC
                   (OR: James Alfred Schmidt — see attorney note on authorship)
Address:           5 Timber Drive, Caldwell, NJ 07006
Email:             code@mbgai.io
Phone:             201.247.5058
```

### 3.2 Authorship / Work Made for Hire

- If MBG LLC is registering as claimant for works created by James Schmidt as the sole member/owner, the standard approach is: **Author = James Alfred Schmidt; Claimant = Micro Bio Grow LLC** (transferred by assignment or work-for-hire agreement between Schmidt and MBG LLC).
- Alternatively, if a work-for-hire agreement exists making all works authored in the course of business automatically owned by MBG, then **Author = Micro Bio Grow LLC (employer for hire)**.
- Raise this question with attorney before filing — the answer affects chain-of-title documentation.

### 3.3 Year of Creation

All works: **2025–2026** (use the year the specific work was completed)

### 3.4 Publication Status

- All works listed above are currently **unpublished** (not publicly distributed as of March 2026).
- Unpublished works can be registered before publication. **Recommended: register before the Plans Package product is launched.**
- Once the Plans Package is sold publicly, the works become "published" for copyright purposes, and the 3-month window for timely registration (to preserve statutory damages eligibility) begins.

---

## 4. Filing Instructions — US Copyright Office eCO System

1. Go to **copyright.gov/registration** and log in or create an account
2. Select **"Register a Work"** → **"Standard Application"** (covers most work types)
3. For software/firmware: select **"Work of the Performing Arts"** → **"Computer Program"** (Form TX equivalent)
4. For drawings and visual files: select **"Work of the Visual Arts"** (Form VA equivalent)
5. For written documentation: select **"Literary Work"** (Form TX equivalent)
6. Fill in:
   - Title of work
   - Author name and nationality
   - Claimant name and address
   - Year of creation
   - Publication status (unpublished)
   - Brief description of the work
7. Upload a deposit copy of the work (the actual file — for unpublished software, upload source code; for drawings, upload PDF)
8. Pay the filing fee ($65 online per application)
9. Receive registration certificate by mail (typically 3–12 months, but rights are effective from the date of filing)

### 4.1 Group Registration Option

The Copyright Office allows **group registration of unpublished works** under 37 C.F.R. § 202.4(c) — multiple unpublished works by the same author can be registered in a single application for a single fee, provided they are all unpublished and all by the same author/claimant. This can reduce filing costs significantly if all Plans Package files are registered together before first publication.

**Recommended approach:** Register the complete Plans Package (all files: STLs, Gerbers, drawings, firmware, documentation) as a single group of unpublished works in one application before the product launches. This is the most cost-efficient path and preserves statutory damages eligibility from a single filing date.

---

## 5. Copyright Notices to Place on All Files and Documentation

All Plans Package files and documentation should include the following notice:

```
© 2026 Micro Bio Grow LLC. All rights reserved.
StagePilot by DeepSoil.AI — Patent Pending.
Licensed under the StagePilot Digital Design Plans End User License Agreement.
Unauthorized copying, distribution, or commercial use is prohibited.
```

For firmware source code files, add as a comment block at the top of each file:

```
/*
 * StagePilot Firmware
 * © 2026 Micro Bio Grow LLC. All rights reserved.
 * StagePilot by DeepSoil.AI — Patent Pending.
 * Licensed under the StagePilot BYOH Firmware License Agreement.
 * Unauthorized copying or redistribution is prohibited.
 * https://deepsoil.ai/legal
 */
```

---

## 6. Additional IP Protections to Consider

### 6.1 Trademark — "StagePilot" and "DeepSoil.AI"

Copyright and patent do not protect brand names. The names **"StagePilot"** and **"DeepSoil.AI"** as product/company identifiers should be protected by trademark registration.

| Mark | Class | Description |
|------|-------|-------------|
| STAGEPILOT | Class 9 | Scientific instruments; laboratory apparatus; automated microscope stage controllers |
| DEEPSOIL.AI | Class 9, 42 | Scientific instruments (Class 9); Software as a service, scientific and technological services (Class 42) |

**Raise with attorney:** Whether trademark applications should be filed now or after product launch, and whether a clearance search is needed first.

### 6.2 Trade Secrets

The specific design optimizations, calibration parameters, and firmware tuning choices embedded in the Plans Package may qualify as trade secrets if kept confidential. Once the Plans Package is sold, these are no longer secret. This is not a concern for the Plans Package product (public by design) but is relevant for any internal manufacturing specifications, assembly quality tolerances, and firmware calibration data kept back from the public plans.

---

## 7. Action Items Summary

| Action | Responsible | Priority | Notes |
|--------|-------------|----------|-------|
| Review this document with Lawrence G. Fridman Esq. | James Schmidt | High — before product launch | Confirm authorship structure, group registration strategy |
| Resolve work-for-hire / authorship question (Schmidt vs. MBG LLC) | James Schmidt + attorney | High | Affects all registrations |
| Register Plans Package as group of unpublished works (eCO) | James Schmidt or attorney | High — before launch | $65 single filing; protects statutory damages |
| Add copyright + patent pending notices to all Plans Package files | James Schmidt | Medium — before any file is shared | Even in beta/preview context |
| Draft StagePilot Plans EULA and attach to checkout flow | James Schmidt + attorney | High — before launch | See digital-plans-license-agreement.md |
| Evaluate trademark applications for STAGEPILOT and DEEPSOIL.AI | James Schmidt + attorney | Medium | Class 9 + 42 |
| Register firmware code separately (if not covered by group reg) | James Schmidt or attorney | Medium | TBD based on attorney guidance |

---

## 8. Companion Copyright Registrations

The following companion copyright registration packages have been prepared for MBG's other product lines. These are separate registrations but share the same claimant (Micro Bio Grow LLC) and should follow the same authorship/work-for-hire resolution:

| Product | Registration Package Location | Estimated Fee |
|---------|------------------------------|---------------|
| **Xylo Compostobot** | `DeepSoilAI/Compostobot/legal/copyright-registration-package.md` | $65 (group of unpublished works) |
| **XyloDrone** | `DeepSoilAI/XyloDrone/legal/copyright-registration-package.md` | $65 (group of unpublished works) |

**Cross-registration notes:**
- The Compostobot's BioBalanced Compliance Rule Engine (`compostTurnLogic.ts`) is already deployed in the production DeepSoilAI platform — this code should be registered promptly to preserve statutory damages eligibility.
- The XyloDrone's GPS zone management module shares cloud platform infrastructure with the StagePilot system but is independently authored software.
- All three copyright registrations (StagePilot + Compostobot + XyloDrone) should use the same authorship designation — resolve the work-for-hire question once and apply uniformly.
