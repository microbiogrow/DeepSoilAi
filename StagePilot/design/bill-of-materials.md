# Bill of Materials — StagePilot (T3 Budget, T4 Mid-Range)

**Document Type:** Bill of Materials (BOM) — Rev 0.1
**Product**: StagePilot by DeepSoil.AI
**Assignee:** Micro Bio Grow LLC
**Author:** James Alfred Schmidt
**Date:** March 12, 2026
**Classification:** Proprietary and Confidential — Do Not Distribute

> **Note:** All prices are approximate USD, sourced from US distributor or Alibaba/AliExpress pricing as of Q1 2026. Prices subject to change. Production quantities of 50+ units will achieve lower per-unit pricing through volume discounts. Target retail pricing: Budget tier ~$250–350; Mid-range tier ~$450–650.
>
> **Scope:** This BOM covers T3 (Budget Kit) and T4 (Mid-Range Pro) — MBG-manufactured complete units. For T1 BYOH and T2 DIY Plans + Board user hardware lists, see `design/product-tiers.md`.

---

## BUDGET TIER BOM — Target: $120–180 per unit (small batch)

*Design philosophy: Maximize use of commodity hobbyist components, 3D-printed structural parts. Functional but noisier; suitable for 40× and below objective magnifications. Intended for the hobbyist/entry-level user.*

### Section B1 — Mechanical Structure

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| B1.1 | Printed XY Frame Assembly | 3D-printed PETG, ~650g material | In-house print | $8.50 | 1 set | $8.50 | ~$0.013/g PETG |
| B1.2 | Printed Z-Motor Bracket | 3D-printed PETG, ~80g | In-house print | $1.00 | 1 | $1.00 | |
| B1.3 | Printed Slide Holder Platform | 3D-printed PETG, ~60g | In-house print | $0.80 | 1 | $0.80 | Includes grid markings |
| B1.4 | Printed Mounting Clamp Body | 3D-printed PETG, ~120g | In-house print | $1.60 | 1 set | $1.60 | 2-piece clamping body |
| B1.5 | M8 Lead Screw | Threaded rod M8 × 100mm, stainless | Amazon/local | $2.50 | 2 | $5.00 | X and Y axes |
| B1.6 | M8 Hex Nut (Brass) | M8 threaded brass nut | Local hardware | $0.30 | 4 | $1.20 | 2 per axis, anti-backlash pair |
| B1.7 | M8 Flanged Bearing | 608ZZ 8mm ID radial bearing | Aliexpress | $0.60 | 4 | $2.40 | 2 per axis screw end support |
| B1.8 | M3 × 10mm Cap Screw | Socket head, stainless (pack) | Amazon | $0.05 | 30 | $1.50 | Assembly fasteners |
| B1.9 | M3 Hex Nut | Standard M3, stainless (pack) | Amazon | $0.03 | 20 | $0.60 | Assembly fasteners |
| B1.10 | M5 × 20mm Cap Screw | Socket head, stainless | Amazon | $0.07 | 8 | $0.56 | Clamp assembly |
| B1.11 | Neoprene Rubber Pad | 3mm thick, 30A Shore, cut to size | Aliexpress | $1.00 | 1 sheet | $1.00 | 4 contact pad pieces |
| B1.12 | Shaft Coupler 5mm-8mm | Flexible spider coupler | Aliexpress | $1.20 | 2 | $2.40 | Motor shaft to lead screw |
| B1.13 | Friction Wheel (Z-axis) | Silicone O-ring 32mm OD, press-fit | Local hardware | $0.50 | 2 | $1.00 | Focus knob engagement |
| **B1 Subtotal** | | | | | | **$28.16** | |

### Section B2 — Linear Motion

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| B2.1 | Smooth Rod 8mm × 120mm | Case-hardened steel, ground | Aliexpress | $2.00 | 4 | $8.00 | 2 rods per axis (XY) |
| B2.2 | LM8UU Linear Bearing | 8mm ID, 15mm OD, 24mm length | Aliexpress | $1.00 | 8 | $8.00 | 4 per axis (2 per rod) |
| **B2 Subtotal** | | | | | | **$16.00** | |

### Section B3 — Motors and Limit Switches

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| B3.1 | 28BYJ-48 Stepper Motor | 5V unipolar, 64:1 gearbox, 4-wire | Aliexpress | $1.20 | 3 | $3.60 | X, Y, Z axes |
| B3.2 | ULN2003 Driver Board | For 28BYJ-48, 5V | Aliexpress | $0.60 | 3 | $1.80 | One per motor |
| B3.3 | Mechanical Microswitch | V-153-1C25 type, 3-pin, PCB mount | Aliexpress | $0.25 | 6 | $1.50 | 2 per axis (home + max) |
| B3.4 | Switch Lever Extension | 3D-printed flag arm, ~5g PETG | In-house print | $0.10 | 6 | $0.60 | Actuator arm for switch |
| **B3 Subtotal** | | | | | | **$7.50** | |

### Section B4 — Electronics / Control Board

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| B4.1 | Arduino Nano (clone) | ATmega328P, pre-soldered headers | Aliexpress | $3.50 | 1 | $3.50 | Main MCU |
| B4.2 | Stepper Driver Shield | CNC V3 shield for Arduino Uno/Nano | Amazon | $5.00 | 1 | $5.00 | Or 3× individual A4988 modules |
| B4.3 | A4988 Driver Module | 1/16 microstepping, socketed | Aliexpress | $1.20 | 3 | $3.60 | For each axis on shield |
| B4.4 | Prototype PCB 70×90mm | Double-sided FR4 perf board | Aliexpress | $1.00 | 1 | $1.00 | For limit switch wiring |
| B4.5 | USB-B to USB-A/C Cable | 1.5m, Arduino-style | Amazon | $2.50 | 1 | $2.50 | Host communication cable |
| B4.6 | 12V 3A Power Supply | Wall adapter, barrel jack 5.5/2.5mm | Amazon | $7.00 | 1 | $7.00 | Motor power |
| B4.7 | Jumper Wires | Female-female, 20cm (pack of 40) | Aliexpress | $2.00 | 1 pack | $2.00 | Motor + switch wiring |
| B4.8 | JST-XH Connectors | 4-pin, 2.54mm, male/female pairs | Aliexpress | $0.20 | 10 pairs | $2.00 | Motor connections |
| B4.9 | Braided Cable Sleeve | 8mm diameter, 300mm | Aliexpress | $0.50 | 2 | $1.00 | Cable management |
| B4.10 | Cable Ties | 100mm nylon (pack) | Local hardware | $0.50 | 1 pack | $0.50 | |
| **B4 Subtotal** | | | | | | **$28.10** | |

### Section B5 — Hardware / Packaging

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| B5.1 | Cardboard Box | 250mm × 200mm × 100mm, single-wall | Local supplier | $1.00 | 1 | $1.00 | |
| B5.2 | Foam Insert | Cut foam, 25mm thick | Local supplier | $1.50 | 1 | $1.50 | |
| B5.3 | Quick Start Card | Printed 4×6, two-sided | Local print | $0.25 | 1 | $0.25 | |
| B5.4 | Label | Product label (printed) | In-house | $0.15 | 1 | $0.15 | |
| **B5 Subtotal** | | | | | | **$2.90** | |

### BUDGET TIER — TOTAL BOM COST SUMMARY

| Section | Cost |
|---------|------|
| B1 — Mechanical Structure | $28.16 |
| B2 — Linear Motion | $16.00 |
| B3 — Motors and Switches | $7.50 |
| B4 — Electronics / Control Board | $28.10 |
| B5 — Hardware / Packaging | $2.90 |
| **TOTAL BOM (component cost)** | **$82.66** |
| Assembly labor (est. 3 hrs × $25/hr) | $75.00 |
| **Total fully-loaded unit cost (small batch)** | **$157.66** |

**Recommended retail price**: **$249–$299**
**Gross margin at $275 retail / $158 cost**: ~43%

---

## MID-RANGE TIER BOM — Target: $200–280 per unit (small batch)

*Design philosophy: Aluminum frame for rigidity, NEMA 17 steppers for performance, TMC2209 drivers for silent operation and quality. Suitable for 40×–100× objectives. This is the primary commercial product.*

### Section M1 — Mechanical Structure

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| M1.1 | Aluminum Chassis Assembly | Bent 2mm 5052-H32 aluminum, anodized black. Include all tapped holes. Flat pattern + CNC bend. | CNC shop | $35.00 | 1 set | $35.00 | ~3 pieces: base, side panel, Z-bracket |
| M1.2 | Aluminum Slide Platform | CNC-machined 6061 Al, 2mm, grid markings etched | CNC shop | $12.00 | 1 | $12.00 | |
| M1.3 | Clamp Body Assembly | CNC-machined 6061 Al, anodized | CNC shop | $15.00 | 1 set | $15.00 | 2-jaw assembly |
| M1.4 | T8 Lead Screw 8mm × 150mm | 2mm pitch, stainless steel | Aliexpress | $3.50 | 2 | $7.00 | X and Y axes |
| M1.5 | T8 Anti-Backlash Brass Nut | POM spring-tensioned nut | Aliexpress | $2.50 | 2 | $5.00 | One per axis |
| M1.6 | KFL08 Bearing Block | 8mm pillow block bearing, aluminum | Aliexpress | $2.50 | 4 | $10.00 | 2 per axis (screw end support) |
| M1.7 | Flexible Coupling 5mm-8mm | Spider jaw coupler, 19mm OD | Aliexpress | $2.00 | 2 | $4.00 | Motor to lead screw |
| M1.8 | M3 × 10mm Cap Screw (SS) | Socket head, stainless | Amazon | $0.05 | 40 | $2.00 | Primary assembly fasteners |
| M1.9 | M5 × 20mm Cap Screw (SS) | Socket head, stainless | Amazon | $0.08 | 12 | $0.96 | Clamp + frame fasteners |
| M1.10 | M3 × M5 Threaded Inserts | Heat-set brass inserts for 3D-printed panels | Aliexpress | $0.05 | 20 | $1.00 | Any 3D-printed covers |
| M1.11 | Neoprene Rubber Pad | 3mm, 60A Shore, adhesive-backed | Amazon | $1.50 | 1 sheet | $1.50 | Clamp contact surfaces |
| M1.12 | Silicone Friction Wheel | 32–40mm OD, 10mm wide, 5mm bore | Custom / 3D-print + silicone | $3.00 | 1 | $3.00 | Z-axis focus coupler |
| M1.13 | Z-Motor Clamp Bracket | 3D-printed PETG (articulated arm, clamps to microscope column) | In-house print | $2.00 | 1 | $2.00 | |
| **M1 Subtotal** | | | | | | **$98.46** | |

### Section M2 — Linear Motion

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| M2.1 | MGN12 Linear Rail × 150mm | 12mm carriage rail, C-grade | Aliexpress | $6.00 | 4 | $24.00 | 2 per axis |
| M2.2 | MGN12H Carriage Block | Standard carriage for MGN12 | Aliexpress | $5.00 | 4 | $20.00 | 1 per rail |
| **M2 Subtotal** | | | | | | **$44.00** | |

### Section M3 — Motors and Limit Switches

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| M3.1 | NEMA 17 Stepper Motor | 40 N·cm, 1.7A, 1.8°/step, dual shaft | Aliexpress | $6.00 | 3 | $18.00 | X, Y, Z axes |
| M3.2 | Optical Endstop Module | 3-wire, 5V, LED indicator | Aliexpress | $0.80 | 6 | $4.80 | 2 per axis |
| M3.3 | Endstop Mounting Bracket | 3D-printed PETG, adjustable | In-house print | $0.30 | 6 | $1.80 | |
| **M3 Subtotal** | | | | | | **$24.60** | |

### Section M4 — Electronics / Control Board

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| M4.1 | ESP32-S3 DevKit Module | 4MB Flash, integrated USB, 38-pin | Aliexpress | $5.50 | 1 | $5.50 | Main MCU |
| M4.2 | TMC2209 Stepper Driver Module | UART + StealthChop, 2.8A, heat sink | Aliexpress | $3.50 | 3 | $10.50 | One per axis |
| M4.3 | Custom PCB (Control Board) | 2-layer FR4, ENIG, 100×80mm, includes power regulation, connectors, driver sockets | JLCPCB / PCBWay | $8.00 | 1 | $8.00 | Min order 5pcs ~$8/ea at qty 5 |
| M4.4 | Power Regulator Component Kit | LDO 3.3V, capacitors, diodes, fuse, resistors for PCB | Mouser / LCSC | $3.00 | 1 kit | $3.00 | SMT components for PCB |
| M4.5 | JST-PH 6-pin Connectors | Motor connectors, right-angle PCB mount | Digikey | $0.40 | 3 pairs | $1.20 | Motor harness connectors |
| M4.6 | JST-XH 3-pin Connectors | Limit switch connectors | Digikey | $0.20 | 6 pairs | $1.20 | |
| M4.7 | USB-C Connector (PCB) | Receptacle, SMT, 24-pin | LCSC | $0.50 | 1 | $0.50 | |
| M4.8 | DC Barrel Jack (PCB) | 5.5/2.5mm, panel mount or PCB | Aliexpress | $0.40 | 1 | $0.40 | |
| M4.9 | RGB Status LED (PCB) | WS2812B mini, or through-hole RGB | LCSC | $0.30 | 1 | $0.30 | |
| M4.10 | 12V 5A Power Supply | UL-listed wall adapter, 5.5/2.5mm barrel | Amazon | $10.00 | 1 | $10.00 | Motor power supply |
| M4.11 | USB-C Cable 1.5m Coiled | Host communication | Amazon | $5.00 | 1 | $5.00 | |
| M4.12 | Motor Cable Harness | Pre-terminated 4-wire, 500mm, JST-PH both ends | Custom / Aliexpress | $2.00 | 3 | $6.00 | One per motor |
| M4.13 | Braided Cable Sleeve 10mm | 400mm per axis run | Aliexpress | $0.80 | 3 | $2.40 | |
| M4.14 | Enclosure for Control Board | 3D-printed PETG or bent aluminum | In-house | $3.00 | 1 | $3.00 | |
| **M4 Subtotal** | | | | | | **$57.00** | |

### Section M5 — Hardware / Packaging

| # | Part | Description | Source | Unit Cost | Qty | Ext. Cost | Notes |
|---|------|-------------|--------|-----------|-----|-----------|-------|
| M5.1 | Retail Box | Printed cardboard, 300mm × 250mm × 120mm | Custom print | $3.50 | 1 | $3.50 | |
| M5.2 | Molded Foam Insert | Cut foam or thermoformed tray | Supplier | $4.00 | 1 | $4.00 | |
| M5.3 | Quick Start Guide | Printed, saddle-stitched, 8-page | Print shop | $0.75 | 1 | $0.75 | |
| M5.4 | Product Label | Serialized, includes QR code, regulatory marks | Print shop | $0.25 | 1 | $0.25 | |
| M5.5 | Warranty Card | | Print shop | $0.15 | 1 | $0.15 | |
| **M5 Subtotal** | | | | | | **$8.65** | |

### MID-RANGE TIER — TOTAL BOM COST SUMMARY

| Section | Cost |
|---------|------|
| M1 — Mechanical Structure | $98.46 |
| M2 — Linear Motion | $44.00 |
| M3 — Motors and Switches | $24.60 |
| M4 — Electronics / Control Board | $57.00 |
| M5 — Hardware / Packaging | $8.65 |
| **TOTAL BOM (component cost)** | **$232.71** |
| Assembly labor (est. 4 hrs × $30/hr) | $120.00 |
| **Total fully-loaded unit cost (small batch)** | **~$353** |

**Recommended retail price**: **$550–$650**
**Gross margin at $600 retail / $353 cost**: ~41%

---

## Cost Reduction Projections (Volume Scale)

| Volume | Budget BOM | Mid-Range BOM | Notes |
|--------|-----------|---------------|-------|
| 1–10 units | $83 | $233 | Prototype/pilot pricing |
| 10–50 units | $70 | $195 | Bulk Aliexpress + PCB panels at 5-pcs |
| 50–100 units | $60 | $170 | Custom PCB PCBA partial assembly; aluminum CNC volume discount |
| 100–500 units | $45 | $130 | volume discounts; partial injection molding |
| 500–1000+ units | $30 | $90 | Injection molded enclosure; volume PCB + PCBA |

**At 500 units mid-range**: $90 BOM + $40 labor = $130 cost; $550 retail = 76% gross margin

---

## Component Sourcing Notes

### Primary Suppliers (small batch)

| Supplier | Category | Notes |
|----------|----------|-------|
| **Aliexpress** | Motors, rails, lead screws, basic electronics | Low cost, 2–4 week shipping; verify with sample before bulk order |
| **Amazon** | Power supplies, cables, fasteners | Fast delivery; more expensive per unit |
| **JLCPCB / PCBWay** | Custom PCBs | $8–15 for 5pcs, 7–14 day turnaround in US |
| **LCSC** | PCB components (SMT) | Sister company to JLCPCB; one-stop PCB + BOM sourcing |
| **Mouser / DigiKey** | Quality electronic components | Higher cost but guaranteed authentic, fast US shipping |
| **McMaster-Carr** | Fasteners, hardware, rubber stock | Premium pricing but immediate local availability |

### Critical Components to Sample-Test Before Production

1. **T8 Anti-backlash nut (M1.5)**: Backlash performance varies significantly by supplier — test and measure before committing to volume order
2. **MGN12 Rails (M2.1, M2.2)**: Japanese (Hiwin brand) vs. Chinese OEM quality differs dramatically; for prototype use Japanese, evaluate Chinese for production
3. **TMC2209 Modules (M4.2)**: Counterfeit TMC2209 chips exist on Aliexpress — request top-mark inspection photos; prefer known-good suppliers (BigTreeTech, FYSETC)
4. **NEMA 17 Motors (M3.1)**: Test holding torque with dynamometer before bulk order; 40N·cm spec is frequently misrepresented

---

*This document is confidential and proprietary to Micro Bio Grow LLC.*
*Revision history: Rev 0.1 — March 12, 2026 (initial draft)*
