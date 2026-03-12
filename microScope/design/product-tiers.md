# StagePilot by DeepSoil.AI — Product Tier Planning Document

**Document Type:** Internal Product Strategy & Engineering Planning  
**Entity:** Micro Bio Grow LLC, 5 Timber Drive, Caldwell, NJ 07006  
**Date:** March 2026  
**Classification:** Confidential — Internal Use Only

---

## 1. Executive Summary

The StagePilot product family comprises four tiers designed to capture the entire addressable market for retrofit microscope stage automation — from the absolute-lowest-cost hobbyist to the professional laboratory. All four tiers share the same DeepSoilAI software platform, the same cloud AI analysis pipeline, and the same SaaS subscription model. The tiers differ only in hardware source, build quality, and who manufactures the physical components.

This document defines each tier's technical specification, user bill of materials, MBG deliverables, revenue model, and build sequence.

---

## 2. Four-Tier Overview

| Attribute | T1 — BYOH | T2 — DIY Plans + Board | T3 — Budget Kit | T4 — Mid-Range Pro |
|-----------|-----------|----------------------|-----------------|-------------------|
| **Who supplies hardware** | User (100%) | User (chassis) + MBG (board) | MBG (100%) | MBG (100%) |
| **Motor type** | 28BYJ-48 (user-sourced) | 28BYJ-48 (user-sourced) | 28BYJ-48 (MBG-sourced) | NEMA 17 |
| **Motor driver** | ULN2003 (user-sourced) | ULN2003 (user-sourced) | ULN2003 (MBG-sourced) | TMC2209 |
| **Controller** | Arduino Nano / Pi Pico / Raspberry Pi (user-sourced) | MBG Control Board (ESP32-S3) | MBG Control Board (ESP32-S3) | MBG Control Board (ESP32-S3) |
| **Chassis** | User-improvised or 3D-printed from own designs | User 3D-printed from MBG plans | MBG 3D-printed PLA/PETG | MBG CNC-cut 6061 aluminum |
| **Authentication** | Software license key | Hardware crypto token | Hardware crypto token | Hardware crypto token |
| **Est. user cost** | $30–$60 | $100–$150 | $249–$299 | $550–$650 |
| **MBG hardware shipped** | None | Control Board only | Complete unit | Complete unit |
| **MBG revenue sources** | Firmware license + SaaS | Plans license + Board + SaaS | Hardware margin + SaaS | Hardware margin + SaaS |

---

## 3. Tier 1 — BYOH (Bring Your Own Hardware)

### 3.1 Concept

The user supplies **all physical hardware** — computing platform, motors, driver boards, wiring, and mechanical mounting. MBG provides only software and firmware as a licensed digital product.

T1 ships in two deployment modes. **Mode A (Direct Workstation) is the flagship** — it is the fastest to test, easiest to demonstrate, and requires the least hardware. Mode B (Raspberry Pi Standalone) is the secondary mode for users who need a self-contained field workstation without a dedicated laptop at the microscope.

### 3.2 Deployment Mode A — Direct Workstation (Flagship)

The user's existing desktop or laptop runs DSAI Desktop and performs **all computation**. A commodity microcontroller (Arduino Nano, Pi Pico, or equivalent) acts only as a thin USB-connected pulse generator, translating step commands from the PC into GPIO pulses that drive the motors. This is the primary mode: fastest to set up, easiest to test, and requires the least new hardware.

```
┌─────────────────────────────────────────────────────────┐
│              Raspberry Pi 4/5/Zero 2W                   │
│                                                         │
│  ┌──────────────┐    ┌──────────────────────────────┐   │
│  │  StagePilot   │    │  DSAI Desktop Application    │   │
│  │  Firmware     │◄──►│  (Electron / Web UI)         │   │
│  │  (Python/C)   │    │                              │   │
│  └──────┬───────┘    └──────────┬───────────────────┘   │
│         │                       │                       │
│    GPIO Pins              USB Port                      │
│         │                       │                       │
└─────────┼───────────────────────┼───────────────────────┘
          │                       │
    ┌─────▼─────┐          ┌──────▼──────┐
    │ ULN2003   │          │  ToupCam /  │
    │ Driver ×3 │          │  USB Camera │
    │           │          └─────────────┘
    └─────┬─────┘
          │
    ┌─────▼─────┐
    │ 28BYJ-48  │
    │ Motors ×3 │
    │ (X, Y, Z) │
    └───────────┘
```

**Compatible Pi Models:**
- Raspberry Pi 4 Model B (2GB+ RAM) — recommended
- Raspberry Pi 5 (4GB+ RAM) — best performance
- Raspberry Pi Zero 2W — minimum viable (headless/VNC operation recommended)

**GPIO Pin Allocation (Mode B):

| Function | GPIO Pins | Notes |
|----------|-----------|-------|
| X motor (IN1–IN4) | GPIO 17, 18, 27, 22 | Via ULN2003 board 1 |
| Y motor (IN1–IN4) | GPIO 5, 6, 13, 19 | Via ULN2003 board 2 |
| Z motor (IN1–IN4) | GPIO 12, 16, 20, 21 | Via ULN2003 board 3 |
| X limit switch | GPIO 23 | Normally open, pulled high |
| Y limit switch | GPIO 24 | Normally open, pulled high |
| Z limit switch | GPIO 25 | Normally open, pulled high |
| 5V power | Pin 2, 4 | Powers ULN2003 boards |
| Ground | Pin 6, 9, 14 | Common ground |

### 3.6 User BOM — Mode B (Raspberry Pi Standalone)

```
┌────────────────────────────────────┐
│     User's Desktop / Laptop        │
│                                    │
│  ┌──────────────────────────────┐  │
│  │  DSAI Desktop Application    │  │
│  │  (full motion planning,      │  │
│  │   grid orchestration,        │  │
│  │   camera control)            │  │
│  └──────┬──────────┬────────────┘  │
│         │          │               │
│      USB-C       USB               │
│      Cable 1     Cable 2           │
└─────────┼──────────┼───────────────┘
          │          │
    ┌─────▼─────┐  ┌─▼───────────┐
    │ Arduino   │  │  ToupCam /  │
    │ Nano /    │  │  USB Camera │
    │ Pi Pico   │  └─────────────┘
    │ (pulse    │
    │ generator)│
    └─────┬─────┘
          │
    ┌─────▼─────┐
    │ ULN2003   │
    │ Driver ×3 │
    └─────┬─────┘
          │
    ┌─────▼─────┐       Cable 3: Microscope
    │ 28BYJ-48  │       illumination power
    │ Motors ×3 │       cord (wall outlet)
    └───────────┘
```

**Three cables:**
1. USB-C from workstation → Arduino/Pico (data + bus power for motors)
2. USB from workstation → microscope camera
3. Microscope illumination power cord (wall outlet)

**Compatible Microcontrollers (Mode A):**
- Arduino Nano (ATmega328P) — $3–$5, proven, extensive community
- Raspberry Pi Pico (RP2040) — $4–$6, dual-core, native USB
- Arduino Nano Every (ATmega4809) — $5–$8, pin-compatible Nano upgrade
- Seeed XIAO RP2040 — $5, ultra-compact form factor

### 3.4 User BOM — Mode A (Direct Workstation) ⭐ Flagship

| Component | Qty | Est. Cost | Source |
|-----------|-----|-----------|--------|
| Arduino Nano (clone) | 1 | $3–$5 | Amazon, AliExpress |
| 28BYJ-48 stepper motor + ULN2003 driver board | 3 | $2–$3 each ($6–$9 total) | Amazon, AliExpress |
| USB-C cable (workstation → Arduino) | 1 | $3–$5 | Amazon |
| Dupont jumper wires (F-F, 20-pack) | 1 | $2–$3 | Amazon |
| Limit switches (microswitch, NO) | 3 | $0.50 each ($1.50 total) | Amazon, AliExpress |
| **Total** | | **$16–$23** | |

*Note: Mode A has the absolute lowest hardware cost. Users with an Arduino in a parts drawer can be operational for under $10 in new parts. This is also the fastest mode for James to test internally — no Pi setup required.*

### 3.5 Deployment Mode B — Raspberry Pi Standalone Field Workstation (Secondary)

The Raspberry Pi runs both the StagePilot firmware (motor control service) and the DSAI Desktop Application simultaneously, creating a self-contained workstation — useful for field use where no laptop is present at the microscope.

```
┌─────────────────────────────────────────────────────────┐
│              Raspberry Pi 4/5/Zero 2W                   │
│                                                         │
│  ┌──────────────┐    ┌──────────────────────────────┐   │
│  │  StagePilot   │    │  DSAI Desktop Application    │   │
│  │  Firmware     │◄──►│  (Electron / Web UI)         │   │
│  │  (Python/C)   │    │                              │   │
│  └──────┬───────┘    └──────────┬───────────────────┘   │
│         │                       │                       │
│    GPIO Pins              USB Port                      │
│         │                       │                       │
└─────────┼───────────────────────┼───────────────────────┘
          │                       │
    ┌─────▼─────┐          ┌──────▼──────┐
    │ ULN2003   │          │  ToupCam /  │
    │ Driver ×3 │          │  USB Camera │
    │           │          └─────────────┘
    └─────┬─────┘
          │
    ┌─────▼─────┐
    │ 28BYJ-48  │
    │ Motors ×3 │
    │ (X, Y, Z) │
    └───────────┘
```

**Compatible Pi Models:**
- Raspberry Pi 4 Model B (2GB+ RAM) — recommended
- Raspberry Pi 5 (4GB+ RAM) — best performance
- Raspberry Pi Zero 2W — minimum viable (headless/VNC operation recommended)

| Component | Qty | Est. Cost | Source |
|-----------|-----|-----------|--------|
| Raspberry Pi 4 Model B 2GB | 1 | $35–$45 | Adafruit, SparkFun, PiShop |
| 28BYJ-48 stepper motor + ULN2003 driver board | 3 | $2–$3 each ($6–$9 total) | Amazon, AliExpress |
| Micro SD card (32GB+) | 1 | $5–$8 | Amazon |
| USB-C power supply for Pi (5V 3A) | 1 | $8–$10 | Official RPi PSU |
| USB cable (Pi → camera) | 1 | $3–$5 | Amazon |
| Dupont jumper wires (F-F, 20-pack) | 1 | $2–$3 | Amazon |
| Limit switches (microswitch, NO) | 3 | $0.50 each ($1.50 total) | Amazon, AliExpress |
| **Total** | | **$60–$80** | |

*Note: Many users will already own a Raspberry Pi and SD card, reducing effective cost to $10–$20.*

### 3.7 Bus Power Analysis

| Component | Current @ 5V | Power |
|-----------|-------------|-------|
| 28BYJ-48 motor × 3 | 240mA × 3 = 720mA | 3.6W |
| Arduino Nano | ~30mA | 0.15W |
| **Total** | **~750mA** | **~3.75W** |

| USB Standard | Max Current @ 5V | Max Power | Sufficient? |
|-------------|------------------|-----------|-------------|
| USB 2.0 | 500mA | 2.5W | ❌ (need powered hub) |
| USB 3.0 | 900mA | 4.5W | ✅ (with margin) |
| USB-C (default) | 1500mA | 7.5W | ✅ (ample margin) |
| USB-C (3A) | 3000mA | 15W | ✅ (4× headroom) |

**Conclusion:** Single-cable bus-powered operation is feasible on any USB 3.0 or USB-C port. USB 2.0 requires a powered hub.

### 3.7 Software Authentication Architecture

Since no MBG hardware is present in the BYOH tier, authentication is software-only:

1. User purchases StagePilot BYOH license from DeepSoilAI platform
2. User downloads firmware image and flashes to their device
3. On first boot, firmware contacts MBG licensing server with:
   - License key (from purchase)
   - Hardware fingerprint (MAC address, CPU serial, or board unique ID)
4. Server validates license, binds to fingerprint, returns activation token
5. Firmware stores token; periodic re-validation on configurable interval (default: 30 days)
6. Offline grace period: device continues operating for N days without connectivity (configurable, suggested: 7 days)

**License tiers within BYOH:**
- BYOH Standard: single-device firmware activation + DSAI Hobbyist subscription
- BYOH Pro: single-device firmware activation + DSAI Pro subscription + all scan patterns + Xylo AI analysis

### 3.8 Software Deliverables Required for T1 Launch

| Deliverable | Description | Effort |
|-------------|-------------|--------|
| StagePilot Firmware — Arduino variant | Thin pulse generator firmware (AccelStepper-based) for Nano/Pico | Medium |
| StagePilot Firmware — Raspberry Pi variant | Full firmware service with GPIO motor control (RPi.GPIO or pigpio) | Medium |
| DSAI Desktop — BYOH driver module | IStageController implementation for BYOH serial protocol | Medium |
| DSAI Desktop — Raspberry Pi local loopback driver | IStageController implementation for local socket connection | Low |
| License server — BYOH activation endpoint | Cloud endpoint for license validation and hardware binding | Medium |
| Firmware flasher / installer script | One-click setup script for Pi (apt packages, service install, GPIO config) | Low |
| Documentation — BYOH setup guide | Step-by-step wiring diagrams, firmware flash instructions, troubleshooting | Low |

---

## 4. Tier 2 — DIY Plans + Control Board

### 4.1 Concept

User purchases **(a)** a digital plans package containing all mechanical design files and **(b)** a pre-programmed, authenticated MBG Control Board. User self-fabricates the mechanical chassis from the plans (3D printing, laser cutting, etc.) and assembles the system.

### 4.2 Comparison: T1 BYOH vs. T2 DIY+Board

| Feature | T1 — BYOH | T2 — DIY Plans + Board |
|---------|-----------|----------------------|
| Controller | User-supplied Arduino/Pi | MBG ESP32-S3 Control Board |
| Authentication | Software license key | Hardware crypto token (ATECC608A) |
| Motor control quality | Basic (AccelStepper / GPIO) | Full TMC or ULN2003 via dedicated board |
| OTA firmware updates | Manual re-flash | Automatic OTA via DSAI Desktop |
| Xylo AI edge inference | Not available (no NPU) | Available (ESP32-S3 with TFLite Micro) |
| Mechanical design | User-improvised | MBG-designed, tested, documented |
| Support level | Community / knowledge base | Standard MBG support |
| MBG hardware shipped | None | Control Board module only |

### 4.3 MBG Control Board BOM (Cost to MBG)

| Component | Qty | Unit Cost | Extended |
|-----------|-----|-----------|----------|
| ESP32-S3-WROOM-1 module | 1 | $3.50 | $3.50 |
| ATECC608A crypto IC | 1 | $0.80 | $0.80 |
| ULN2003A Darlington array | 3 | $0.25 | $0.75 |
| USB-C connector | 1 | $0.30 | $0.30 |
| 3.3V LDO regulator | 1 | $0.20 | $0.20 |
| 5V buck converter (USB-C PD) | 1 | $1.50 | $1.50 |
| Limit switch connectors (3-pin JST) | 3 | $0.15 | $0.45 |
| Motor connectors (5-pin JST) | 3 | $0.20 | $0.60 |
| Status LEDs + resistors | 4 | $0.05 | $0.20 |
| PCB fabrication (JLCPCB, qty 100) | 1 | $1.50 | $1.50 |
| SMD assembly (JLCPCB, qty 100) | 1 | $3.00 | $3.00 |
| Conformal coating + test | 1 | $0.50 | $0.50 |
| **Total per board** | | | **~$13.30** |
| **Packaging + shipping materials** | | | **~$2.00** |
| **Total landed cost** | | | **~$15.30** |

At a $49–$69 retail price for the standalone Control Board module, MBG achieves approximately 70–78% gross margin on the board itself, with additional revenue from plans license ($29–$49) and SaaS subscription.

### 4.4 Plans Package Contents

- 3D-printable STL and STEP source files: frame, XY carriage, Z-bracket, slide holder, universal clamp
- Dimensioned 2D engineering drawings with critical tolerances and assembly notes
- PCB Gerber files for Control Board (for advanced users who self-fabricate)
- Bill of materials with sourcing links
- Assembly instructions with step-by-step photographs
- Calibration procedure guide
- Microscope compatibility reference table (tested models + community-reported)

---

## 5. Tier 3 — Budget Kit

### 5.1 Concept

MBG manufactures and ships a complete, pre-assembled StagePilot unit using budget components. Plug-and-play experience — user attaches to microscope, connects USB, launches DSAI Desktop.

### 5.2 Specifications

| Attribute | Specification |
|-----------|--------------|
| Motors | 28BYJ-48 × 3 (5V unipolar) |
| Motor drivers | ULN2003A Darlington array × 3 |
| Controller | MBG Control Board (ESP32-S3) |
| Chassis | 3D-printed PLA or PETG |
| XY resolution | ~0.088mm per half-step (5.625°/64 gear ratio) |
| XY travel | 75mm × 50mm (standard slide) |
| Z resolution | Dependent on focus knob coupling ratio |
| Connectivity | USB-C (data + bus power) |
| Authentication | Hardware crypto token (ATECC608A) |
| Target retail | $249–$299 |
| Target COGS | $80–$110 |
| Gross margin | ~60–68% |

### 5.3 What's in the Box

- StagePilot unit (fully assembled: chassis + motors + Control Board)
- Universal microscope clamp (adjustable, fits most stages)
- Z-axis focus knob coupler (universal rubber coupling + set screws)
- USB-C cable (1.5m)
- Quick start guide
- Microscope compatibility card

---

## 6. Tier 4 — Mid-Range Pro

### 6.1 Concept

Premium StagePilot unit with superior motors, silent drivers, and a rigid aluminum chassis. Targets professional labs and users who need higher precision, quieter operation, and long-term durability.

### 6.2 Specifications

| Attribute | Specification |
|-----------|--------------|
| Motors | NEMA 17 × 3 (bipolar, 1.8°/step) |
| Motor drivers | TMC2209 × 3 (silent StealthChop, 256 microstep interpolation) |
| Controller | MBG Control Board (ESP32-S3) |
| Chassis | CNC-machined 6061 aluminum, black anodized |
| XY resolution | ~0.003mm per microstep (1.8°/200 steps × 1/16 microstep × lead screw) |
| XY travel | 75mm × 50mm (standard slide), extendable to 110mm × 75mm |
| Z resolution | ~0.001mm per microstep (with fine-pitch lead screw coupling) |
| Z travel | 10mm (fine focus range) |
| Connectivity | USB-C (data) + 12V DC barrel jack (motor power) |
| Authentication | Hardware crypto token (ATECC608A) |
| Target retail | $550–$650 |
| Target COGS | $180–$230 |
| Gross margin | ~60–67% |

### 6.3 What's in the Box

- StagePilot Pro unit (fully assembled: aluminum chassis + NEMA 17 motors + TMC2209 drivers + Control Board)
- Universal microscope clamp (machined aluminum, adjustable)
- Z-axis precision focus coupler (machined aluminum, universal fit)
- USB-C cable (1.5m)
- 12V DC power supply
- Carrying case (padded nylon)
- Quick start guide + calibration certificate

---

## 7. Build Sequence and Timeline

The tiers should be developed and released in order, with each tier building on the software platform validated by the previous tier:

| Phase | Tier | Key Milestone | Dependency |
|-------|------|---------------|------------|
| **Phase 1** | T1 — BYOH | Internal proof-of-concept: 3× 28BYJ-48 controlled by Arduino via DSAI Desktop, completing a full 5×5 grid scan | None (software-only + commodity parts) |
| **Phase 2** | T1 — BYOH | Public BYOH launch: firmware images, license server, setup docs | Phase 1 validated |
| **Phase 3** | T2 — DIY Plans + Board | Control Board v1 PCB design, fabrication, firmware port from Arduino to ESP32 | Phase 1 firmware, ME team engagement |
| **Phase 4** | T3 — Budget Kit | Mechanical design finalized with ME team, 3D-printed chassis tooling, assembly process | Phase 3 board, ME deliverables |
| **Phase 5** | T4 — Mid-Range Pro | NEMA 17 + TMC2209 integration, aluminum chassis CNC tooling, precision calibration | Phase 3 board (shared), ME deliverables |

**Critical path insight:** T1 (BYOH) can begin development **immediately** with no ME team involvement — it requires only software/firmware work and commodity hardware. This means MBG can have a working proof-of-concept (and potentially a shippable product) before the ME team engagement produces deliverables.

---

## 8. Shared Platform Architecture

All four tiers share the same software platform, ensuring that a customer's data, samples, and analysis history are preserved across tier upgrades:

| Platform Layer | Shared Across All Tiers | Tier-Specific |
|---------------|------------------------|---------------|
| DSAI Desktop Application | ✅ Same app | IStageController driver varies per tier |
| Grid system (A1–E5, M×N) | ✅ Same logic | — |
| Camera integration (ToupCam SDK) | ✅ Same driver | — |
| Cloud AI analysis pipeline | ✅ Same API | Token allocation varies by subscription |
| Xylo AI agent orchestration | ✅ Same platform | Edge inference only on ESP32-S3 tiers (T2–T4) |
| SQLite local database | ✅ Same schema | — |
| SaaS subscription billing | ✅ Same plans | Bundled differently per tier |
| Communication protocol | Mostly shared | T1/Arduino: simplified subset; T1/Pi: local socket; T2–T4: full USB CDC ACM |
| OTA firmware updates | T2–T4 only | T1: manual re-flash |

---

## 9. Proof of Concept Value

The T1 BYOH tier serves multiple strategic purposes beyond direct revenue:

1. **Technical validation**: Proves the entire software stack (DSAI Desktop → firmware → motor control → camera capture → cloud analysis) works end-to-end before committing to hardware manufacturing
2. **Market validation**: Measures real demand and willingness-to-pay before investing in ME team engagement, PCB fabrication, and manufacturing tooling
3. **Community building**: Early BYOH adopters become evangelists, beta testers, and a source of microscope compatibility data across dozens of models MBG cannot test internally
4. **Firmware iteration**: Rapid firmware development cycle (flash → test → iterate) on cheap Arduino hardware before porting to production ESP32 board
5. **Content generation**: BYOH users produce setup photos, videos, wiring guides, and microscope compatibility reports that become T2/T3/T4 marketing content
6. **Upgrade funnel**: Users who validate with $30 in hardware and find value in the platform become the highest-converting leads for $250–$650 hardware upgrades

---

## 10. Open Questions for T1 Development

1. **Firmware language for Arduino variant**: C++ (Arduino IDE, AccelStepper library) vs. MicroPython (Pi Pico)? Recommendation: C++ for Arduino Nano, MicroPython for Pi Pico, Python for Raspberry Pi — three firmware variants sharing the same command protocol.

2. **License pricing for BYOH tier**: One-time firmware license fee ($19–$29?) vs. included in SaaS subscription vs. freemium model (limited grid positions free, full grid requires license)?

3. **Mechanical mounting in BYOH**: Should MBG provide a recommended 3D-printable clamp STL for free (to reduce BYOH friction), or keep all mechanical designs behind the T2 paywall?

4. **Camera requirement**: The DSAI Desktop already registers both `ToupCamDriver` (ToupTek/OMAX SDK) and `GenericCameraDriver` (generic USB camera native addon) via the `ICameraDriver` abstraction, with a three-engine fallback in `Camera.tsx`: `sdk` → `native` → `webapi`. BYOH users with any UVC-class USB camera (including cheap $20–$50 webcams) can use the `GenericCameraDriver` path without any additional driver development. **Remaining task**: test and document which USB cameras work with the generic driver; determine minimum viable camera spec for acceptable image quality at 10x–40x with an eyepiece adapter.

5. **Raspberry Pi OS image**: Should MBG distribute a pre-configured Raspberry Pi OS image with all dependencies pre-installed (firmware, DSAI Desktop, camera drivers) for one-flash setup?

6. **Offline operation**: What is the maximum offline grace period before re-validation? Field users (farms, remote sites) may have intermittent connectivity.

7. **Motor upgrade path within BYOH**: Should the BYOH firmware support NEMA 17 + A4988/TMC2209 drivers (in addition to 28BYJ-48 + ULN2003) for users who want better motors but still want to self-source?

8. **Community contribution model**: How should user-contributed microscope adapters, wiring guides, and compatibility reports be managed? GitHub repo? DeepSoilAI community forum? Both?

---

## 11. Build Notes — Imaging Result Quality Across Tiers

### 11.1 Key Finding: Chassis Material Does Not Drive Result Quality

A 3D-printed chassis does not produce worse scientific results than an ME-manufactured one. Chassis rigidity only needs to be sufficient to hold motor alignment during a capture — PLA/PETG satisfies this requirement for all DeepSoilAI use cases. **T1 through T3 are expected to produce essentially identical scientific results** at the magnifications most StagePilot users will operate at (10x–40x soil organism imaging).

### 11.2 What Actually Drives Result Quality

| Driver | What it affects | T1 / T2 / T3 (28BYJ-48) | T4 (NEMA 17 + TMC2209) |
|--------|----------------|--------------------------|------------------------|
| **Motor precision** | Grid position repeatability, Z-stack accuracy | ~0.088mm XY per half-step | ~0.003mm XY per microstep |
| **Motor backlash** | Return-to-position error | Moderate (plastic gear train) | Very low (metal, microstepped) |
| **Chassis rigidity** | Vibration during capture | Good enough (PLA holds alignment) | Excellent |
| **Camera + optics** | Actual image quality | Same across all tiers | Same across all tiers |

The scientific result ceiling for T1–T3 is set by the **camera and objective quality**, not the hardware tier.

### 11.3 The 28BYJ-48 Backlash Caveat — Critical Firmware Requirement

The 28BYJ-48's plastic gear train has measurable rotational play (approximately 1–3° equivalent), which translates to small XY position error when reversing direction. **This must be compensated in firmware.** Mitigation: always approach each grid position from the same physical direction (directional approach / backlash pre-load). When implemented correctly, a T1 Mode A system running on a $5 Arduino can produce grid scans essentially indistinguishable from T3.

> **Build note for firmware development:** Backlash compensation (always approach from the same axis direction) must be implemented before any imaging quality testing is considered valid. Test without it first to measure the raw error, then with it to confirm compensation. Document the measured backlash value per axis during calibration and store it in the device's config.

### 11.4 Where T4 Actually Earns Its Price

T4 (NEMA 17 + TMC2209) is not about better results at typical magnifications — it is about:
- **100x oil immersion**: at this magnification, Z-stack precision matters significantly and 28BYJ-48 gear backlash becomes visible in Z-depth accuracy
- **High-throughput labs**: NEMA 17 moves faster; TMC2209 StealthChop eliminates motor vibration during capture (no vibration-induced blur)
- **Sub-10µm optical sections**: fine Z-slice captures need the ~0.001mm Z resolution that NEMA 17 + fine-pitch lead screw provides
- **Long-term durability**: metal gear train handles continuous daily use without wear degradation

### 11.5 Practical Takeaway for Product Positioning

Do not market T3 as "lesser results" than T4. Market T3 as the right tool for 10x–40x soil organism work, and T4 as the tool for high-magnification / high-throughput / professional lab environments. The upgrade from T3 to T4 is about **speed, silence, and precision at extreme magnification** — not about getting correct organism counts at 40x.
