# Hardware Design Specification — StagePilot Controller Device

**Document Type:** Engineering Requirements Specification (Rev 0.1)
**Product**: StagePilot by DeepSoil.AI
**Assignee:** Micro Bio Grow LLC
**Author:** James Alfred Schmidt
**Date:** March 12, 2026
**Status:** Draft — For Mechanical Engineering Team Review
**Classification:** Proprietary and Confidential — Do Not Distribute

> **Note:** This document is the primary engineering requirements input for the mechanical engineering team engagement. All design work product produced against this specification is assigned to Micro Bio Grow LLC per the executed ME Engagement Agreement. This document does not constitute a final design; dimensions and tolerances are targets for the ME team to validate, refine, and achieve.

---

## 1. Product Overview

### 1.1 Description

The **StagePilot Controller Device** is a retrofit motorized stage adapter system for standard trinocular compound microscopes. It provides automated XY lateral translation of the specimen slide and automated Z-axial control of the microscope's fine focus mechanism, enabling systematic grid-based image capture sequences commanded by the DeepSoilAI Desktop Application over a USB connection.

### 1.2 Design Philosophy

- **Affordable**: BOM cost must remain below $200 (mid-range version), enabling retail pricing at $300–$600
- **Universal**: Must fit the widest practical range of standard compound microscopes (generic lab microscopes in the $300–$800 retail segment)
- **Retrofit / Non-Destructive**: Zero permanent modification to the host microscope; fully reversible installation
- **Repeatable**: Positional accuracy and repeatability sufficient for automated 40× objective microscopy
- **Manufacturable**: Design for low-volume CNC + 3D printing manufacture (first 50–100 units); design for injection molding at volume
- **User-Installable**: Installation achievable by a non-engineer in under 30 minutes with standard tools

### 1.3 Tier Scope

This specification governs the **T3 Budget Kit** and **T4 Mid-Range Pro** manufactured units only. MBG supplies complete, tested hardware for both of these tiers. T1 BYOH and T2 DIY Plans + Board tier specifications (user-sourced hardware, 3D-print files, and MBG Control Board only) are defined in `design/product-tiers.md`.

## 2. Target Microscope Compatibility

The device shall be designed to fit the following reference microscope profile, which represents the dominant form factor in the target market segment:

### 2.1 Reference Microscope Parameters

| Parameter | Minimum | Target | Maximum |
|-----------|---------|--------|---------|
| Stage plate width (left-right) | 120 mm | 145 mm | 165 mm |
| Stage plate depth (front-back) | 90 mm | 120 mm | 140 mm |
| Stage plate thickness | 4 mm | 6 mm | 12 mm |
| Slide holder opening (standard) | 26 mm × 76 mm | 26 mm × 76 mm | 28 mm × 78 mm |
| Fine focus knob diameter | 25 mm | 32 mm | 45 mm |
| Fine focus knob clearance from body | 20 mm | 30 mm | 50 mm |
| Fine focus 360° rotation → Z travel | 1.5 µm/° | 2 µm/° | 4 µm/° (variable, calibrated in software) |

### 2.2 Verified Compatible Microscope Brands (Target)

The device should be verified as compatible (or with minor adapter variants) on:
- OMAX compound microscope series (40x–2000x, USB models)
- AmScope B and T series compound microscopes
- Swift SW380T trinocular compound microscope
- Labomed CxL / LX350
- Generic "lab microscope" class (white-label Chinese OEM) — the dominant market share brand in the $300–$600 segment

---

## 3. Mechanical Requirements

### 3.1 XY Stage Assembly

| Parameter | Requirement | Notes |
|-----------|-------------|-------|
| X-axis travel (lateral) | ≥ 75 mm | Cover full slide width |
| Y-axis travel (axial) | ≥ 50 mm | Cover 5-row grid height |
| Minimum step size (XY) | ≤ 10 µm full step | For 40× objective field stepping |
| Target step size (XY) | ≤ 2 µm (with microstepping) | 1/16 or 1/8 microstepping |
| Maximum positioning speed | ≥ 10 mm/sec | For fast grid traversal |
| Working load on stage | ≥ 500 g | Stage plate + slide + sample |
| Backlash | ≤ 50 µm (compensated in software) | Anti-backlash nut preferred |
| Repeatability (return to position) | ≤ 20 µm | After homing and repositioning |
| Frame flatness (stage plane parallelism to microscope stage) | ≤ 100 µm across full travel | Critical for focus uniformity |

### 3.2 Z-Axis Focus Assembly

| Parameter | Requirement | Notes |
|-----------|-------------|-------|
| Z-axis control range | ≥ ± 500 µm from base | Covers typical z-stack range |
| Minimum Z step size | ≤ 5 µm full step | For multi-depth z-stack |
| Target Z step size | ≤ 1 µm (with microstepping) | For fine focus stacking |
| Z-drive mechanism | Friction wheel OR shaft coupler | Must not damage focus knob |
| Max applied torque to focus knob | ≤ 0.05 N·m | Protect fine focus gear train |
| Focus knob slip detection | Software speed monitoring | Trip error if slippage exceeds 20% |
| Coupling installation/removal | Tool-free or single-screw | For easy detachment |

### 3.3 Slide Holder Platform

| Parameter | Requirement |
|-----------|-------------|
| Slide compatibility | Standard 25 mm × 75 mm glass slide, 1–1.2 mm thick |
| Slide retention | Minimum 1 spring clip or compliant retainer; must hold slide during full XY traversal without movement |
| Slide loading direction | Top-loading (slide drops in from above) or side-loading; must not require stage removal to load slide |
| Reference markings | Engraved or printed grid reference (A1–E5 corner markers) on platform surface for visual alignment |
| Flatness under 500g load | ≤ 50 µm deflection | |

### 3.4 Mounting Clamp Assembly

| Parameter | Requirement |
|-----------|-------------|
| Adjustment range | Accommodates stage plate thicknesses 4–12 mm |
| Installation | No drilling, tapping, or permanent modification to microscope |
| Retention force | Shall not slip during XY rapid traverse (10 mm/sec, 500g load) |
| Contact surfaces | Rubber-padded; shall not scratch anodized or painted stage surfaces |
| Removal time | ≤ 5 minutes without tools (or with only a hex key) |
| Mounting points | Minimum 2 independent clamping points for stability |

### 3.5 Z-Motor Mounting Bracket

| Parameter | Requirement |
|-----------|-------------|
| Adjustment range | Accommodates focus knob diameters 25–45 mm |
| Attachment method | Clamp to microscope column or arm; no drilling |
| Angular adjustment | ± 30° rotation to align motor shaft with focus knob axis |
| Vibration isolation | Compliant rubber mounting point between bracket and motor mount |

---

## 4. Electrical Requirements

### 4.1 Motor Selection

**XY Axes (preferred)**:
- Type: NEMA 17 stepper motor
- Step angle: 1.8° (200 steps/rev)
- Holding torque: ≥ 40 N·cm
- Current rating: ≤ 2.0A per winding
- Shaft diameter: 5 mm D-shaft preferred
- Cable: ≥ 300 mm length, 4-wire, terminated in JST-PH or Dupont connector

**Z-Axis**:
- Type: NEMA 17 or NEMA 14 stepper (smaller preferred to reduce Z-bracket size)
- Step angle: 1.8°
- Holding torque: ≥ 25 N·cm (lighter load duty)
- Same wiring spec as XY

**Budget Alternative Motors** (28BYJ-48):
- 5V unipolar, 64× internal gear ratio
- Full step: 2048 steps/rev after reduction
- Holding torque: ~28 mN·m (suitable for Z-axis and slower XY if geared)
- Required for Budget BOM variant

### 4.2 Control Board

See [communication-protocol.md](communication-protocol.md) for firmware/protocol spec.

| Parameter | Requirement |
|-----------|-------------|
| Microcontroller | ESP32-S3 (preferred) or Arduino Mega 2560 (alternative) |
| Motor drivers | TMC2209 (preferred), A4988 or DRV8825 (alternative) |
| Motor driver current | ≥ 2.0A RMS per driver (for NEMA 17) |
| Microstepping | ≥ 1/16 resolution configurable in firmware |
| USB interface | USB-C (preferred) or USB-B (Arduino alt); CDC ACM enumeration |
| Limit switch inputs | 6 (2 per axis: home + max), 3.3V or 5V logic tolerant |
| Power input | 12–24V DC, 5A minimum, barrel jack (5.5/2.5mm standard) or JST-SM |
| Logic power | Self-supplied from onboard regulator (not from USB) |
| Operating temperature | 0°C to 50°C |
| Protection | Reverse polarity protection on power input; onboard fuse |
| PCB form factor | ≤ 100mm × 80mm (custom PCB); or standard Arduino shield stack (budget) |

### 4.3 Limit / Home Switches

| Parameter | Requirement |
|-----------|-------------|
| Type | Optical endstop (preferred) or mechanical microswitch |
| Count | 2 per axis × 3 axes = 6 minimum (home limit required; max limit preferred) |
| Interface | 3-wire (VCC, GND, SIGNAL); normally open (NO) on mechanical, or Open Collector on optical |
| Mounting | Must be adjustable for trigger point setting during installation |

### 4.4 Power Supply

| Parameter | Requirement |
|-----------|-------------|
| Output voltage | 12V DC (24V for high-performance variant) |
| Output current | ≥ 5A (3× 1.5A motor + logic overhead) |
| Connector | 5.5mm × 2.5mm barrel jack (included); IEC 320 C8 or C14 mains |
| Safety certifications | UL/CE/FCC target for production (UL listed wall adapter preferred) |
| Included in package | Yes — device ships with appropriate wall adapter for target market region |

---

## 5. Software Interface Requirements

The Control Board firmware shall implement the serial command protocol as specified in [communication-protocol.md](communication-protocol.md). Key software-hardware interface constraints:

- **USB Enumeration**: Device must enumerate within 3 seconds of USB connection
- **Command Latency**: Time from receiving a valid command to beginning execution ≤ 100ms
- **Position Report Accuracy**: Reported position shall match actual stepper position to within 1 full step (no encoder, open-loop only)
- **Emergency Stop Response**: M112 command shall halt all motor motion within one step pulse interval (≤ 5ms at maximum speed)
- **Homing Reliability**: Home sequence shall complete successfully on 99%+ of attempts; if limit switch is not triggered within 2× travel range, firmware shall emit FAULT and report error
- **Persistent Settings**: Axis speeds, acceleration, and backlash values shall survive power cycle (stored in EEPROM/NVM)

---

## 6. Physical Form Factor and Packaging

### 6.1 Assembled Dimensions (Targets)

| Configuration | Width (X) | Depth (Y) | Height (Z) | Weight |
|---------------|-----------|-----------|------------|--------|
| Mid-range (Al frame) | ≤ 200 mm | ≤ 180 mm | ≤ 80 mm (stage) + 60mm (bracket) | ≤ 1.5 kg |
| Budget (3D-printed) | ≤ 210 mm | ≤ 190 mm | ≤ 90 mm (stage) + 70mm (bracket) | ≤ 1.2 kg |

### 6.2 Enclosure / Frame Materials

| Tier | Material | Finish |
|------|----------|--------|
| Mid-range | Aluminum 5052-H32 sheet metal, 2mm | Anodized black Type II |
| Budget | PETG or ABS, FDM 3D-printed | Black; no surface treatment required |

### 6.3 Cable Management

- All motor and switch cables should run within the device chassis or through a fabric braided sleeve to a single exit point
- The external cable to host computer shall be USB-C (1.5m, coiled preferred)
- The external power cable shall terminate at the power supply brick; a cable tie-point should be provided on the device frame

### 6.4 Labeling

- Product label on device underside: "StagePilot by DeepSoil.AI"
- Regulatory marks (CE, FCC) on label
- Serial number and MAC/hardware ID (for software device identification)
- QR code linking to online setup guide

---

## 7. Safety and Reliability Requirements

| Requirement | Specification |
|-------------|---------------|
| Hardware over-travel protection | 2× limit switches per axis OR mechanical travel hard stops |
| Software travel limits | Configurable soft limits in firmware (default: 5mm inside hard stops) |
| Over-current protection | TMC2209 current limiting per driver; fuse on power input |
| Thermal protection | TMC2209 thermal shutdown; no exposed hot surfaces |
| Cable strain relief | All connectors to have strain relief or cable management |
| Drop test (informal) | Device shall not be damaged by a 500mm drop onto hard surface (packaging spec) |
| Microscope protection | Device shall not contact optical path; shall not block eyepiece or trinocular port; rubber pads on all microscope-contact surfaces |
| User safety | No exposed mains voltage; all accessible voltages ≤ 24V DC; motor heat dissipation via device frame |

---

## 8. Manufacturing and Production Targets

### 8.1 Initial Production Run (Prototype / Pilot)

| Phase | Quantity | Method | Target Cost/Unit (BOM) |
|-------|----------|--------|------------------------|
| Prototype | 1–3 units | Hand-built, 3D-printed | $150–250 |
| Pilot run | 10–25 units | Mixed: CNC + 3D-print + assembly | $180–320 |
| Initial production | 50–100 units | ME-managed assembly, custom PCB | $150–250 |

### 8.2 Production Design Goals

- Minimize unique fastener sizes (target: M3 and M5 only)
- Maximize 3D-printable components at prototype stage; transition to injection molded at 500+ units
- Custom PCB designed for automated PCB assembly (PCBA) with standard SMT components
- All firmware updates delivered via USB DFU (Device Firmware Update) through the desktop application; no hardware programmer required after initial flash
- **T2 DIY Plans constraint**: All 3D-printable chassis files released to T2 customers must be consumable by a standard consumer FDM printer (bed size ≥220×220mm, no supports required for structural parts where avoidable); STEP source files and dimensioned drawings must be included in the T2 plans package

### 8.3 Intellectual Property

All design work product produced by the mechanical engineering team, including CAD models, drawings, BOM refinements, firmware modifications, and assembly procedures, is **work-for-hire** assigned to Micro Bio Grow LLC per the ME Engagement Agreement. The ME team shall label all files with "© Micro Bio Grow LLC — Proprietary and Confidential."

---

## 9. Certification and Regulatory (Target at Volume)

| Standard | Requirement | Priority |
|----------|-------------|----------|
| FCC Part 15 Class B | EMI emissions (unintentional radiator) | Required for US market |
| CE Mark (EU) | EMC Directive 2014/30/EU + LVD 2014/35/EU | Required for EU market |
| RoHS | Lead-free and restricted substance compliance | Required |
| UL/ETL | Power supply safety listing | Power adapter only |
| ISO 9001 | Quality management (aspirational) | Future |

---

## 10. Open Questions for ME Team

The following items require the ME team's expert input and are presented as discussion points for the kickoff meeting:

1. **Z-axis coupling mechanism**: Friction wheel vs. shaft coupler — which provides better torque consistency across the range of focus knob sizes (25–45mm diameter)?
2. **XY stage geometry**: Stacked carriage (nested XY, like a lab stage) vs. crossed-roller approach — what is the tradeoff at this price point?
3. **Frame material at prototype stage**: Full 3D-print vs. aluminum extrusion (20mm × 20mm V-slot) + 3D-printed brackets — what provides adequate rigidity at lowest cost?
4. **Backlash numbers**: Can we achieve ≤ 50µm backlash with a simple brass anti-backlash nut on T8 lead screw, or do we need a double-nut or spring-loaded nut approach?
5. **NEMA 14 vs. NEMA 17 for Z-axis**: NEMA 14 reduces the bracket size and weight significantly — is the lower torque adequate for friction-wheel focus driving?
6. **Limit switch placement**: Optical endstop vs. mechanical microswitch — which is more production-friendly at our volumes?
7. **Cable routing**: How do we route motor cables as the XY stage moves through its full range without binding? (Flex loom, cable chain, or spiral wrap?)
8. **Microscope stage hole spacing**: Many microscope stages have standardized mounting holes (VICI standard). Should we optionally support bolt-through mounting instead of only clamping?
9. **Cross-tier Control Board interoperability**: The MBG Control Board (ESP32-S3 module) is sold standalone in T2 and pre-installed in T3/T4. Should the T3/T4 chassis designs include a standardized board mounting interface (connector footprint, screw pattern) so that a T2 board can be installed in a T3/T4 chassis for repair/upgrade without new tooling?

---

*This document is confidential and proprietary to Micro Bio Grow LLC.*
*Revision history: Rev 0.1 — March 12, 2026 (initial draft)*
