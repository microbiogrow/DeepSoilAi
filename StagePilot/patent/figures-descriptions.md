# Figures and Diagrams — Automated Microscope Stage Controller System

**Document Type:** Patent Figure Descriptions for Professional Illustration
**Assignee:** Micro Bio Grow LLC
**Inventor:** James Alfred Schmidt
**Date:** March 12, 2026
**Confidential — Attorney-Client Privileged — Work Product**

> **Note to illustrator / attorney:** The following descriptions specify 8 figures for the patent application. Each description is provided in both ASCII art form (for reference orientation) and detailed written specification. All figures should be rendered in clean black-and-white line art per USPTO requirements (37 C.F.R. § 1.84). Reference numerals are included and must be consistent across all figures.

---

## REFERENCE NUMERAL INDEX

| Numeral | Component |
|---------|-----------|
| 100 | Controller Device (complete assembly) |
| 110 | X-Axis Motor Assembly |
| 111 | X-Axis Stepper Motor |
| 112 | X-Axis Lead Screw |
| 113 | X-Axis Linear Rail(s) |
| 114 | X-Axis Carriage / Slide Platform |
| 115 | X-Axis Home Limit Switch |
| 116 | X-Axis Max Limit Switch |
| 120 | Y-Axis Motor Assembly |
| 121 | Y-Axis Stepper Motor |
| 122 | Y-Axis Lead Screw |
| 123 | Y-Axis Linear Rail(s) |
| 124 | Y-Axis Carriage |
| 125 | Y-Axis Home Limit Switch |
| 130 | Z-Axis Focus Motor Assembly |
| 131 | Z-Axis Stepper Motor |
| 132 | Focus Knob Coupler (friction wheel or shaft coupler) |
| 133 | Z-Motor Mounting Bracket / Clamp |
| 140 | Control Board |
| 141 | Microcontroller (ESP32-S3 or Arduino) |
| 142 | Motor Driver ICs (×3, one per axis) |
| 143 | USB-C Connector |
| 144 | Limit Switch Header Connectors |
| 145 | Motor Connector (JST, ×3) |
| 146 | Power Input Connector |
| 147 | Status LED (tri-color) |
| 148 | Control Board Enclosure |
| 150 | Universal Mounting Clamp Assembly |
| 151 | Base Clamp Body |
| 152 | Clamp Jaw (adjustable) |
| 153 | Clamp Tension Screw |
| 154 | Rubber Padding |
| 155 | Device Frame / Chassis |
| 160 | Slide Holder Platform |
| 161 | Standard Glass Microscope Slide |
| 162 | Slide Retaining Clip(s) |
| 163 | Grid Reference Marker (engraved or printed on platform) |
| 170 | USB Cable (Device to Host Computer) |
| 200 | Microscope Stage (existing, not part of invention) |
| 210 | Compound Trinocular Microscope (existing, not part of invention) |
| 211 | Microscope Objective (existing) |
| 212 | Fine Focus Knob (existing) |
| 213 | Stage Plate / Stage Body (existing) |
| 214 | Trinocular Port / Camera Port (existing) |
| 300 | Host Computer |
| 305 | USB Cable (Host to Device) |
| 310 | DeepSoilAI Desktop Application |
| 315 | Stage Orchestration Module (software) |
| 320 | Camera Driver Module (software) |
| 325 | Database Module (SQLite, software) |
| 330 | Media File Storage (local disk) |
| 400 | Digital Microscope Camera (existing, not part of invention) |
| 405 | USB Cable (Camera to Host) |
| 500 | Cloud Platform (DeepSoilAI Cloud) |
| 510 | AI Analysis Engine |
| 520 | Organism Detection Results |
| 600 | Grid Diagram (5×5 A1–E5) |
| 610 | Serpentine Traversal Path |
| 700 | Z-Stack Depth Sequence Diagram |
| 800 | User Workflow Flowchart |

---

## FIGURE 1 — System Overview Block Diagram

### ASCII Reference Layout

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        SYSTEM OVERVIEW (FIG. 1)                         │
│                                                                           │
│    ┌──────────────────────────────┐                                      │
│    │   Compound Microscope (210)  │                                      │
│    │  ┌─────────────────────────┐ │   ┌──────────────────────────────┐  │
│    │  │ Digital Camera (400)    │─┼───┤ USB-3 (405)                  │  │
│    │  │ (ToupCam/OMAX)          │ │   └───────────────┬──────────────┘  │
│    │  └─────────────────────────┘ │                   │                  │
│    │  ┌─────────────────────────┐ │                   ▼                  │
│    │  │ Controller Device (100) │─┼─── USB-C (170) ──►Host Computer (300)│
│    │  │ - X motor (110)         │ │                   │                  │
│    │  │ - Y motor (120)         │ │        ┌──────────┴──────────┐       │
│    │  │ - Z motor (130)         │ │        │ DeepSoilAI App (310)│       │
│    │  │ - Control Board (140)   │ │        │ ┌─────────────────┐ │       │
│    │  └─────────────────────────┘ │        │ │Stage Orch. (315)│ │       │
│    │  │ Microscope Stage (200)  │ │        │ ├─────────────────┤ │       │
│    └──┴─────────────────────────┴─┘        │ │Camera Drv (320) │ │       │
│                                            │ ├─────────────────┤ │       │
│                                            │ │Database   (325) │ │       │
│                                            │ └─────────────────┘ │       │
│                                            └──────────┬──────────┘       │
│                                                       │ HTTPS/TLS        │
│                                                       ▼                  │
│                                      ┌────────────────────────────┐      │
│                                      │  Cloud Platform (500)      │      │
│                                      │  AI Analysis Engine  (510) │      │
│                                      │  Organism Results    (520) │      │
│                                      └────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────────┘
```

### Written Description

FIG. 1 is a system overview block diagram showing the complete Automated Microscope Stage Controller System and its component relationships.

At the left is the **Compound Trinocular Microscope (210)**, depicted with its body, binocular/trinocular head, stage, and objective. The microscope is shown as an existing third-party instrument, not a component of the invention (shown with a dashed border and labeled "Existing Equipment"). Mounted onto the microscope stage (200) is the **Controller Device (100)**, shown as a separate block attached to the stage body (solid border). The Controller Device includes the X-Axis Motor Assembly (110), Y-Axis Motor Assembly (120), Z-Axis Focus Motor Assembly (130), and Control Board (140). The **Digital Microscope Camera (400)** is shown mounted in the trinocular port (214) of the microscope, also labeled "Existing Equipment."

From the Controller Device, a **USB Cable (170)** passes to the **Host Computer (300)**, shown as a desktop or laptop computer. From the Digital Camera (400), a **USB 3.0 Cable (405)** connects to the same Host Computer.

Inside the Host Computer, the **DeepSoilAI Desktop Application (310)** is shown as a layered software stack containing three internal modules: the **Stage Orchestration Module (315)** at top (communicates with Controller Device), the **Camera Driver Module (320)** in the middle (communicates with Camera), and the **Database Module (325)** at bottom (persists all media and metadata locally).

A vertical arrow from the Desktop Application points downward (or toward a network icon) to the **Cloud Platform (500)**, indicating the HTTPS/TLS data synchronization connection. Inside the Cloud Platform, the **AI Analysis Engine (510)** is shown processing images and returning **Organism Detection Results (520)**.

Bidirectional arrows between all connected components clearly show the direction of data and command flow.

---

## FIGURE 2 — Hardware Assembly Exploded View

### ASCII Reference Layout

```
                        FIG. 2 — EXPLODED ASSEMBLY VIEW

        Z-Motor Bracket (133)─────────────────────────────────► [attached at right of stage]
        Z-Motor (131)─────────────────────────────────────────►  [vertical, drives focus knob]
        Focus Coupler (132)───────────────────────────────────►  [engages fine focus knob 212]

                                        ┌──────────────────────┐
        Slide Platform (160)────────►   │  ▓ slide (161) ▓     │
        Slide Clips (162)───────────►   │ ◄►            ◄►     │
        Grid Markers (163)──────────►   │  A1..E5 markers      │
                                        └─────────┬────────────┘
                                                  │ (on X carriage 114)
        X Lead Screw (112)──────────►  ====[screw]══════════════
        X Linear Rails (113)────────►  ──────────────────────── (×2)
        X Motor (111)───────────────►  [M]══
                                                  │ (X assembly rides on Y carriage 124)
        Y Lead Screw (122)──────────►  ╔══════[screw]══════════╗
        Y Linear Rails (123)────────►  ║ ─────────────────── ║ (×2)
        Y Motor (121)───────────────►  ║[M]══                  ║
                                        ╚══════════════════════╝
                                                  │ (Y assembly on device frame 155)
        Mounting Clamp (150)────────►  ╔══════════╧════════════╗
        Clamp Jaw (152)─────────────►  ║ [jaw  ◄─────screw►]  ║
        Rubber Pads (154)───────────►  ║ ▓▓▓▓ pads ▓▓▓▓       ║ ← Stage plate edge (213)
                                        ╚══════════════════════╝
        Control Board (140)─────────►  ┌──────────────────────┐
        (mounted underneath/adjacent)   │[MCU][Drv][Drv][Drv]  │
                                        │[USB-C]  [PWR]  [LED] │
                                        └──────────────────────┘
```

### Written Description

FIG. 2 is an exploded perspective view of the Controller Device (100) showing all major components separated vertically from their assembled positions, with assembly arrows indicating insertion direction.

**Top of Figure — Z-Axis Focus Assembly (130)**:
The Z-axis stepper motor (131) is shown mounted to an adjustable bracket/clamp (133) that is depicted alongside the microscope column/arm, with the bracket clamp jaws and tension screw visible. The motor output shaft connects to the Focus Knob Coupler (132), shown as a friction wheel or spider coupler. An arrow shows the coupler's engagement with the Fine Focus Knob (212) of the microscope (shown in ghost/dashed outline to indicate it is an existing part).

**Upper-Middle — Slide Holder Platform (160)**:
The slide platform is shown as a rectangular platform with two retaining clips (162) visible at the left edge (spring-loaded or screw-type). Grid reference markings (163) are engraved or printed on the platform surface, showing the 5×5 grid overlay in miniature. A standard glass microscope slide (161) is shown in ghost outline positioned in the platform for reference. Dimensional arrows show 75mm (length) × 25mm (width) slide dimensions.

**Middle — X-Axis Assembly (110)**:
The slide platform mounts to the X-axis carriage (114). The X-axis is depicted as a horizontal assembly: the X lead screw (112) runs left-to-right, with the anti-backlash nut shown in the carriage. Two parallel linear rails (113) flank the lead screw above and below. The X-axis stepper motor (111) is shown at the left end of the assembly connected to the lead screw via a coupler. X-axis home limit switch (115) is visible at the motor end; max limit switch (116) at the opposite end.

**Lower-Middle — Y-Axis Assembly (120)**:
The Y-axis assembly (120) is shown below the X-axis. It is structurally identical to the X-axis (same lead screw + linear rail geometry) but oriented 90° perpendicular (front-to-back). The X-axis assembly sits on top of the Y-axis carriage (124). The Y-axis motor (121) and limit switch (125) are labeled. An assembly arrow shows the X assembly lowering onto the Y carriage.

**Bottom — Universal Mounting Clamp (150) and Device Frame (155)**:
The device frame / base plate (155) is shown at the bottom, with the Y-axis assembly mounted on top of it. The Universal Mounting Clamp Assembly (150) is shown attached to the underside and edges of the frame: the base clamp body (151), adjustable clamp jaw (152), tension screw (153), and rubber padding (154) are all labeled with callout lines. A detail inset circle shows the rubber pad (154) in contact with the microscope stage plate edge (213, shown in dashed outline).

**Side Panel — Control Board (140)**:
The Control Board is shown as a separate component to the right or bottom of the frame, in its enclosure (148). An expansion callout shows: Microcontroller (141), Motor Driver ICs (142, ×3), USB-C Connector (143), Limit Switch Headers (144), Motor Connectors (145), Power Input (146), and Status LED (147). Wiring harness arrows show connections from the board to each motor and each limit switch.

---

## FIGURE 3 — Control Board Electronic Block Schematic

### ASCII Reference Layout

```
                    FIG. 3 — CONTROL BOARD BLOCK SCHEMATIC

    [12-24V DC Input (146)]──►[Power Regulation]──►┬─[3.3V/5V: MCU]
                                                    └─[12-24V: Motor Power]

    [USB-C (143)]◄────────────────────────────────►[USB CDC / Serial]
                                                         │
                                                    ┌────┴─────────────────────────┐
                                                    │   Microcontroller (141)       │
                                                    │   ESP32-S3 / ATmega2560       │
                                                    │                               │
                                       STEP/DIR/EN  │  GPIO Bank A  ────────────►  │──► Motor Driver X (142a)──►[Motor 111]
                                       STEP/DIR/EN  │  GPIO Bank B  ────────────►  │──► Motor Driver Y (142b)──►[Motor 121]
                                       STEP/DIR/EN  │  GPIO Bank C  ────────────►  │──► Motor Driver Z (142c)──►[Motor 131]
                                                    │                               │
                                        UART (opt.) │  GPIO Bank D  ◄────────────  │◄── Limit Switches (144) ×6
                                                    │                               │
                                        Status LED  │  GPIO Single  ────────────►  │──► RGB LED (147)
                                                    │                               │
                             I²C header (expansion) │  I²C (SDA/SCL)               │
                                                    └───────────────────────────────┘
```

### Written Description

FIG. 3 is an electronic block diagram of the Control Board (140) showing all functional subsystems and their interconnections.

**Power Supply Block** (top-left): The DC power input connector (146) receives 12–24V DC from the wall adapter. A small power regulation block shows: (a) a buck converter or LDO producing 3.3V (for ESP32) or 5V (for Arduino) for the microcontroller logic supply, and (b) the motor power rail (12–24V) feeding directly to the motor driver ICs. A polarity protection diode and a blade fuse are shown in the input rail.

**USB Interface** (top-center): The USB-C connector (143) connects to the Microcontroller's (141) built-in USB transceiver (for ESP32-S3 with native USB) or, in the Arduino alternative, to a USB-Serial bridge IC (CH340 or FT232RL) that connects to the MCU's hardware UART. The USB interface provides both power (5V, logic only) and bidirectional data (CDC ACM / virtual COM port enumeration).

**Microcontroller (141)** (center block): The MCU is shown as the central block. Three sets of GPIO signals exit from the MCU toward the right, each labeled STEP, DIR, and EN (Enable) — these are the standard stepper driver control signals. Each set connects to one of the three motor driver ICs (142a for X-axis, 142b for Y-axis, 142c for Z-axis). An optional UART connection (dashed arrow) from the MCU to the drivers is shown for TMC2209 UART configuration mode.

**Motor Driver ICs (142a, 142b, 142c)** (right side): Three identical motor driver blocks are shown arranged vertically. Each driver receives STEP/DIR/EN from the MCU and outputs 4-wire full-bridge motor current to the corresponding motor connector (145a, 145b, 145c — JST or Dupont connectors). Current sensing resistors are noted on each driver output. The drivers also receive motor power rail (12–24V).

**Limit Switch Inputs (144)** (bottom-right): Six limit switch connections (two per axis: home and max) are shown as inputs to the MCU GPIO Bank D. Each input has a pull-up resistor shown, and an optional hardware debounce capacitor.

**Status Outputs** (bottom-left): A Tri-color status LED (147) connects to a single GPIO with current-limiting resistors. An optional piezo buzzer is shown in dashed outline (populated in some bill-of-materials variants).

**Expansion Header** (bottom): An I²C expansion header is shown at the bottom of the board for optional accessories (OLED display, RTC module).

All power and ground planes are labeled. Bypass capacitors on power rails are noted. PCB dimensions are indicated (approximately 80mm × 60mm for the custom PCB variant).

---

## FIGURE 4 — 5×5 Grid with Serpentine Traversal Path

### ASCII Reference Layout

```
                    FIG. 4 — GRID SCANNING PATTERN

        COLUMN:    1      2      3      4      5
                ┌──────┬──────┬──────┬──────┬──────┐
        ROW A:  │  A1 ─┼─► A2 ─┼─► A3 ─┼─► A4 ─┼─► A5 │  ─── Row 1: LEFT → RIGHT
                ├──────┼──────┼──────┼──────┼──────┤         │
        ROW B:  │  B1 ◄┼── B2 ◄┼── B3 ◄┼── B4 ◄┼── B5 │  ◄──┘ Row 2: RIGHT → LEFT
                ├──────┼──────┼──────┼──────┼──────┤         │
        ROW C:  │  C1 ─┼─► C2 ─┼─► C3 ─┼─► C4 ─┼─► C5 │  ───┘ Row 3: LEFT → RIGHT
                ├──────┼──────┼──────┼──────┼──────┤         │
        ROW D:  │  D1 ◄┼── D2 ◄┼── D3 ◄┼── D4 ◄┼── D5 │  ◄──┘ Row 4: RIGHT → LEFT
                ├──────┼──────┼──────┼──────┼──────┤         │
        ROW E:  │  E1 ─┼─► E2 ─┼─► E3 ─┼─► E4 ─┼─► E5 │  ───┘ Row 5: LEFT → RIGHT
                └──────┴──────┴──────┴──────┴──────┘

         START: A1     ●──────────────────────────────────► END: E5

         Physical slide orientation:
         ┌─────────────────────────────────────────┐
         │        Standard 75mm × 25mm Slide        │
         │  [A1][A2][A3][A4][A5]  ◄── Row A         │
         │  [B1][B2][B3][B4][B5]  ◄── Row B         │
         │  [C1][C2][C3][C4][C5]  ◄── Row C         │
         │  [D1][D2][D3][D4][D5]  ◄── Row D         │
         │  [E1][E2][E3][E4][E5]  ◄── Row E         │
         └─────────────────────────────────────────┘
         Coverage area: ~40mm × 30mm (at 40× objective)
```

### Written Description

FIG. 4 is a diagram showing two related views.

**Upper View — Traversal Path Grid**: A 5×5 matrix of cells is drawn with clean borders. Rows are labeled A–E on the left vertical axis; columns are labeled 1–5 on the top horizontal axis. Each cell contains its alphanumeric designation (A1–E5). Within the grid, a continuous traversal path is drawn using arrows:
- Row A: horizontal arrow from A1 rightward through A2, A3, A4, to A5
- Transition: vertical arrow from A5 downward to B5
- Row B: horizontal arrow from B5 leftward through B4, B3, B2, to B1
- Transition: vertical arrow from B1 downward to C1
- Row C: horizontal arrow from C1 rightward through C2, C3, C4, to C5
- (pattern continues serpentine to E5)

A legend at the right side labels alternating rows as "LEFT → RIGHT" (odd rows) and "RIGHT → LEFT" (even rows). A heavy dot marks the START position (A1) and a flag-style marker indicates the END position (E5).

**Lower View — Physical Slide Overlay**: A rectangle representing the standard 75mm × 25mm glass microscope slide is drawn. Within the usable area of the slide, the 5×5 grid cell boundaries are overlaid. Dimensional callouts show the approximate physical dimensions of each grid cell at 40× objective (approximately 8mm × 6mm per cell, consistent with the field of view at that magnification). A double-headed arrow spanning the full slide shows 75mm width; a double-headed arrow on the side shows 25mm height.

A note below the figure reads: "Grid cell dimensions are calibrated to objective magnification during initial setup. Physical cell size varies with objective power."

---

## FIGURE 5 — Multi-Depth Capture Sequence (Z-Stack at Single Grid Position)

### ASCII Reference Layout

```
                    FIG. 5 — MULTI-DEPTH CAPTURE SEQUENCE

    STAGE MOVES TO GRID POSITION (e.g., C3)
         │
         ▼
    ┌────────────────────────────────────────────────────────────────┐
    │                       TIME AXIS ───────────────────────────►  │
    │                                                                │
    │  Stage     │→ MOVING →│    SETTLED    │    SETTLED   │ HOME   │
    │  State:    │          │               │              │        │
    │                                                                │
    │  Z Pos:    ┌──────────┐               ┌──────────────┐        │
    │  (µm)      │ move to  │  base (0µm)   │ move +25µm   │ move   │
    │            │ base     │               │              │ +50µm  │
    │            └──────────┘               └──────────────┘        │
    │                                                                │
    │  Settle:              │←500ms→│      │←200ms→│      │←200ms→│ │
    │  Timer:                                                        │
    │                                                                │
    │  Capture   ──────────────────── ●IMG1 ──────────────● IMG2 ──●IMG3
    │  Events:                        (depth=0)           (+25µm) (+50µm)
    │                                                                │
    │  DB Write: ──────────────────── ■REC1 ─────────────── ■REC2 ──■REC3
    │                                                                │
    └────────────────────────────────────────────────────────────────┘

    Grid position metadata: { gridPosition: "C3", slideId: "...", sampleId: "..." }
    Image 1 metadata: { depthLevel: 0,    mediaNumber: 1, focus: "base" }
    Image 2 metadata: { depthLevel: 25,   mediaNumber: 2, focus: "+25µm" }
    Image 3 metadata: { depthLevel: 50,   mediaNumber: 3, focus: "+50µm" }
```

### Written Description

FIG. 5 is a timing diagram showing the sequence of events at a single grid position during an automated multi-depth (z-stack) capture procedure. Multi-depth capture is a scientifically required element of the method, not an optional enhancement: soil and biological specimens prepared as wet mounts are three-dimensional, and live organisms (ciliates, flagellates, amoebae, nematodes) are distributed at varying focal depths within the specimen thickness. At any single focal plane, organisms above or below that plane are blurred below the camera's detection threshold. The depicted multi-depth capture sequence ensures that all organisms present at a grid position are captured at adequate sharpness in at least one image of the z-stack, enabling accurate organism detection, counting, and morphological classification across the full depth extent of the specimen.

The **horizontal axis** represents time flowing left to right. Five **horizontal swim lanes** (stacked vertically) show simultaneous events:

**Lane 1 — Stage State**: Shows state transitions as labeled boxes on a horizontal timeline: MOVING (x-axis carriage driving to the grid position's XY coordinates) → SETTLING (stage stationary, vibration damping delay) → READY → second MOVING (Z-axis driving to depth +25µm) → SETTLING → READY → third MOVING (Z-axis to +50µm) → SETTLING → READY.

**Lane 2 — Z Position**: A step-function waveform (staircase) showing the Z-axis position as a function of time. Three steps are shown at 0µm (base), +25µm, and +50µm. The vertical rises of the staircase correspond to the MOVING intervals.

**Lane 3 — Settle Timer**: Shows a countdown bar during each SETTLING interval. The initial XY settle time is shown longer than the subsequent Z settle times (500ms vs. 200ms, labeled with dimensional callout brackets).

**Lane 4 — Capture Events**: Vertical dashed lines at the moment of each capture trigger, each labeled with the image number (IMG1, IMG2, IMG3) and depth level (0µm, +25µm, +50µm).

**Lane 5 — Database Write Events**: Solid vertical bars slightly after each capture event, labeled DB REC1, DB REC2, DB REC3 (representing the SQLite write latency following each capture).

A metadata table at the bottom of the figure shows the key metadata fields stored with each image: gridPosition, depthLevel, mediaNumber, sampleId, slideId.

A note indicates that the number of depth levels (3 shown) and the depth interval (25µm shown) are user-configurable parameters.

---

## FIGURE 6 — Software Architecture Diagram

### ASCII Reference Layout

```
              FIG. 6 — SOFTWARE ARCHITECTURE LAYERS

    ┌──────────────────────────────────────────────────────────────┐
    │             USER INTERFACE LAYER (Electron Renderer)          │
    │  ┌──────────────────┐  ┌────────────────┐  ┌─────────────┐  │
    │  │ Scan Config Panel│  │Live Grid View  │  │Progress UI  │  │
    │  │ (grid, depth, ×) │  │(A1–E5 + live  │  │(pos/depth/  │  │
    │  │                  │  │ camera preview)│  │ timer/stop) │  │
    │  └────────┬─────────┘  └───────┬────────┘  └──────┬──────┘  │
    └───────────┼────────────────────┼──────────────────┼──────────┘
                │ IPC (contextBridge)│                  │
    ┌───────────┼────────────────────┼──────────────────┼──────────┐
    │           ▼    ORCHESTRATION LAYER (Electron Main)           │
    │  ┌────────────────────────────────────────────────────────┐  │
    │  │              Stage Orchestration Module (315)           │  │
    │  │  ┌─────────────────┐     ┌────────────────────────┐   │  │
    │  │  │ Grid→Physical   │     │ Scan State Machine      │   │  │
    │  │  │ Coordinate Map  │     │ (IDLE/SCANNING/PAUSED/  │   │  │
    │  │  │ (calibration)   │     │  COMPLETE/ERROR)        │   │  │
    │  │  └─────────────────┘     └────────────────────────┘   │  │
    │  └─────────────────────────────────────────┬──────────────┘  │
    │                                            │                  │
    │  ┌─────────────────────┐   ┌───────────────┴──────────────┐  │
    │  │ Camera Driver (320) │   │  Stage Controller HAL (new)  │  │
    │  │ (ToupCam SDK /      │   │  IStageController interface   │  │
    │  │  ICameraDriver.ts)  │   │  (SerialStageDriver impl.)   │  │
    │  └──────────┬──────────┘   └───────────────┬──────────────┘  │
    └─────────────┼────────────────────────────────┼────────────────┘
                  │ USB 3.0 (405)                  │ USB-C Serial (170)
    ┌─────────────▼──────────┐      ┌──────────────▼───────────────┐
    │ Digital Camera (400)   │      │ Control Board Firmware (MCU) │
    │ (OMAX / ToupCam)       │      │ - Command Parser             │
    │                        │      │ - Motion Controller          │
    └────────────────────────┘      │ - Limit Switch ISR           │
                                    │ - USB CDC Serial             │
                                    └──────────────────────────────┘
                                              │ Motor Drive Signals
                                    ┌─────────▼──────────────────┐
                                    │  Stepper Motors (110,120,130)│
                                    └─────────────────────────────┘
```

### Written Description

FIG. 6 is a layered software architecture diagram showing the structure of the DeepSoilAI Desktop Application's automation components and their interfaces to hardware.

The diagram is divided into three horizontal zones separated by dashed lines:

**Zone 1 — User Interface Layer** (top): Three UI component boxes represent renderer-process (browser context) components: Scan Config Panel, Live Grid View (showing the 5×5 grid with camera preview overlay), and Progress/Control UI (with emergency stop). A downward arrow labeled "IPC (contextBridge)" bridges to Zone 2.

**Zone 2 — Orchestration Layer** (middle): The Stage Orchestration Module (315) is the central block, containing two internal sub-blocks: the Grid-to-Physical Coordinate Mapper (left, using calibration data) and the Scan State Machine (right, showing states: IDLE, SCANNING, PAUSED, COMPLETE, ERROR). 

Below the orchestration module, two side-by-side driver blocks are shown: the existing Camera Driver (320) on the left (referencing the existing `ICameraDriver.ts` interface and ToupCam SDK) and the new Stage Controller HAL (right), showing the `IStageController` interface and its `SerialStageDriver` implementation. An interface description box notes that the stage driver follows the same pluggable driver pattern as the camera driver.

**Zone 3 — Hardware Layer** (bottom): Two hardware blocks at the bottom, connected by labeled arrows representing physical USB connections. The Digital Camera (400) connects via USB 3.0 cable (405) to the Camera Driver. The Control Board Firmware block connects via USB-C Serial cable (170) to the Stage Controller HAL. The Control Board Firmware block shows internal components: Command Parser, Motion Controller, Limit Switch ISR, USB CDC Serial. Below the Control Board, a final block shows the three Stepper Motors (110, 120, 130) driven by motor drive signals from the firmware.

---

## FIGURE 7 — Universal Clamp Mounting Cross-Section

### ASCII Reference Layout

```
         FIG. 7 — UNIVERSAL CLAMP MOUNTING (CROSS-SECTION)

              MICROSCOPE SIDE         DEVICE SIDE
                    │                      │
         ───────────┼──────────────────────┼───────────
          Stage     │    ▓ Rubber  ▓       │  Clamp
          Plate     │    ▓  Pad    ▓       │  Jaw
          (213)     │    ▓ (154)   ▓  ◄────┤  (152)
         ───────────┼──────────────────────┼───────────
                    │     ← gap →                       
                    │                                   
                              ║ Tension Screw (153)
                              ║     │
                ╔═════════════╩═════▼════════════╗
                ║         Clamp Body (151)         ║
                ║      (aluminum or PETG)          ║
                ║                                  ║
                ╚═══════════════════════════════════╝
                              │
                    Device Frame (155)
                    (Y-axis assembly mounts here)

         DETAIL VIEW — Rubber Pad Contact:
              Stage Plate Edge ───► │▓▓▓│ ◄─── Rubber Pad (154)
              (hardened steel)      │▓▓▓│      (neoprene, 3mm thick)
              thickness: ~4mm       │▓▓▓│      Shore hardness: 60A
```

### Written Description

FIG. 7 is a cross-sectional detail view of the Universal Mounting Clamp Assembly (150) showing how it attaches to the existing microscope stage plate (213) without modification.

**Main Cross-Section**: The figure shows a horizontal cross-section through the clamp and stage edge. The Microscope Stage Plate (213) is shown as a hatched rectangle at center-left. On the left face of the stage plate, the clamp jaw (152) is shown on the upper side, the clamp body/base (151) wraps around the bottom edge of the stage plate, and the right face (device-interior side) is open to the device frame (155).

Between the clamp jaw (152) and the stage plate face, a rubber pad (154) is shown in cross-section (filled with a soft-material hatch pattern). An identical rubber pad is shown on the clamp body bottom interface with the stage plate bottom edge.

The tension screw (153) is shown in cross-section running vertically through the clamp body, with the screw head at bottom (accessible from below the device) and the screw tip engaging the clamp jaw from below, driving the jaw upward when tightened to apply clamping force.

**Dimensional Callouts**:
- Clamp jaw opening range: "6–12mm (adjustable)" to accommodate different stage plate thicknesses
- Rubber pad thickness: 3mm
- Screw size: M5 × 0.8mm thread

**Compatibility Note** (text block in figure): "Compatible with stage plate thicknesses from 4mm to 10mm. Fits stage body widths from 120mm to 160mm. No holes, drilling, or permanent modification required."

**Detail Inset**: A zoomed circle at the rubber pad interface shows the rubber compression pattern, with arrows indicating how the rubber pad conforms to minor surface irregularities on the stage plate to provide stable, non-slip contact.

---

## FIGURE 8 — User Workflow Flowchart

### ASCII Reference Layout

```
                    FIG. 8 — USER WORKFLOW FLOWCHART

                    ┌──────────────────────────────┐
                    │         START                 │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  1. CONNECT HARDWARE          │
                    │  - Attach device to stage     │
                    │  - Plug USB to computer       │
                    │  - Launch DeepSoilAI App      │
                    │  - App detects controller     │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  2. SELECT / CREATE SAMPLE    │
                    │  - Choose existing sample     │
                    │    or create new one          │
                    │  - Select/create slide        │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  3. LOAD SLIDE                │
                    │  - Place slide on stage       │
                    │  - Clip slide retainer        │
                    │  - Select objective lens      │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  4. CONFIGURE SCAN            │
                    │  - Select grid positions      │
                    │    (default: all 25)          │
                    │  - Set depth levels           │
                    │  - Set images per depth       │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  5. HOME STAGE                │
                    │  [HOME STAGE] button          │
                    │  Controller homes all axes    │
                    └──────────────┬───────────────┘
                                   │
                    ┌──────────────▼───────────────┐
                    │  6. START AUTOMATED SCAN      │
                    │  [START SCAN ▶] button        │
                    │  - App traverses grid         │
                    │  - Captures images at each    │
                    │    position + depth           │
                    │  - Live progress display      │
                    └───┬──────────────────────┬───┘
                        │                      │
               ┌────────▼────────┐    ┌────────▼────────┐
               │  EMERGENCY STOP  │    │   SCAN COMPLETE │
               │  (any time)      │    │   25 pos × N    │
               │  Stage halts     │    │   depths done   │
               │  immediately     │    └────────┬────────┘
               └─────────────────┘             │
                                   ┌────────────▼───────────┐
                                   │  7. REVIEW CAPTURES    │
                                   │  - Browse grid view    │
                                   │  - Zoom each position  │
                                   │  - Check focus quality │
                                   └────────────┬───────────┘
                                                │
                                   ┌────────────▼───────────┐
                                   │  8. SUBMIT TO AI       │
                                   │  - Click "Analyze"     │
                                   │  - Cloud processes     │
                                   │    organism detection  │
                                   └────────────┬───────────┘
                                                │
                                   ┌────────────▼───────────┐
                                   │  9. VIEW RESULTS       │
                                   │  - Organism counts     │
                                   │  - Density heatmap     │
                                   │  - Compliance score    │
                                   └────────────────────────┘
```

### Written Description

FIG. 8 is a user workflow flowchart showing the complete end-to-end process from hardware connection to AI analysis results, demonstrating the deskilled nature of the automated system.

The flowchart uses a vertical layout with rectangular process boxes connected by downward arrows. Nine numbered steps are shown:

**Step 1 — Connect Hardware**: Three sub-items listed inside the box: attach device to stage, plug USB to computer, launch DeepSoilAI App with confirmation indicator.

**Step 2 — Select/Create Sample**: Describes the sample and slide database record selection/creation step.

**Step 3 — Load Slide**: Physical slide placement step, including objective selection.

**Step 4 — Configure Scan**: Shows the configuration parameters (grid positions, depth levels, images per depth) with defaults noted.

**Step 5 — Home Stage**: A discrete step for axis homing, shown as a single user action (press button).

**Step 6 — Start Automated Scan**: The main automated execution block. This box is shown with a slightly thicker border to indicate it represents system automation. A live progress indicator is referenced. From this box, two branches exit: an **Emergency Stop** branch (left, dashed border, labeled "any time") leading to a HALT state, and a **Scan Complete** branch (right) continuing to Step 7.

**Step 7 — Review Captures**: The grid browser review step.

**Step 8 — Submit to AI**: Cloud analysis submission.

**Step 9 — View Results**: Results display including organism counts, spatial heatmap, and compliance scores.

A **total elapsed time callout** on the right side of the flowchart shows approximate time per step, with a note that Steps 1–5 represent manual setup (~5–10 minutes) and Step 6 (automated scan) represents ~10–60 minutes depending on configuration, compared to 30–150 minutes for manual microscopy.

---

*This document is confidential and protected by attorney-client privilege and work product doctrine.*
*Micro Bio Grow LLC — March 12, 2026*
