# Communication Protocol Specification — microScope Controller

**Document Type:** Serial Communication Protocol Specification (Rev 0.1)
**Product**: DeepSoilAI microScope Controller
**Assignee:** Micro Bio Grow LLC
**Author:** James Alfred Schmidt
**Date:** March 12, 2026
**Classification:** Proprietary and Confidential — Do Not Distribute

---

## 1. Overview

This document specifies the bidirectional communication protocol between the **DeepSoilAI Desktop Application** (host, hereafter "Host") and the **microScope Controller Control Board** (device, hereafter "Device").

Communication occurs over a **USB CDC ACM (Virtual Serial Port)** link. The protocol is a text-based, line-oriented, ASCII command/response protocol inspired by the G-code standard used in CNC machining and 3D printing firmware (e.g., Marlin, Grbl). This design choice enables:
- Easy debugging with a serial terminal (PuTTY, screen, minicom)
- Compatibility with existing G-code parsing libraries if needed
- Human-readable command/response for development and troubleshooting
- A well-understood foundation that the ME team's firmware engineer can implement with established open-source libraries

---

## 2. Physical Layer

| Parameter | Value |
|-----------|-------|
| Interface | USB 2.0 Full Speed (12 Mbps) |
| USB Class | CDC ACM (Communications Device Class — Abstract Control Model) |
| Enumeration | Virtual COM port; no additional driver required on Windows 10+, macOS 12+, Linux 2.4+ |
| USB Product ID | [TBD — to be registered with USB-IF or use Arduino/Espressif PID] |
| USB Vendor ID | [TBD — Micro Bio Grow LLC or OEM partner VID] |
| Baud Rate | 115200 (application convention; CDC ACM does not depend on this, but drivers may) |
| Data bits | 8 |
| Parity | None |
| Stop bits | 1 |
| Flow control | None (XON/XOFF not used; hardware RTS/CTS not used) |

---

## 3. Transport Layer

### 3.1 Framing

- All messages (commands and responses) are **ASCII text**, terminated by a **newline character** (`\n`, byte value `0x0A`).
- Carriage return (`\r`, `0x0D`) before the newline is tolerated but not required (CR+LF accepted for Windows terminal compat).
- Maximum message length: **256 characters** (including terminator). Messages exceeding this length shall be silently truncated.
- Null characters (`0x00`) in messages are undefined behavior; firmware shall ignore them.

### 3.2 Encoding

All command parameters and response values use **ASCII decimal notation** for numeric values. Floating-point values use period (`.`) as the decimal separator. No scientific notation.

---

## 4. Command Set

Commands are sent from the **Host to the Device**. Commands are case-insensitive (`g28` = `G28`). Unrecognized commands receive an `{ "ok": false, "error": "UNKNOWN_CMD" }` response.

### 4.1 Motion Commands

#### `G28` — Home All Axes

```
Syntax:  G28
         G28 X
         G28 Y
         G28 Z
         G28 XY

Description:
  Drives the specified axis (or all axes if no parameter given) to its home
  limit switch, establishing the zero-point reference for that axis.
  
  Homing sequence (all axes):
    1. Z-axis homes first (retract focus to safe position)
    2. X-axis homes second
    3. Y-axis homes third
  
  During homing, the device state is HOMING. The command is blocking on the
  device side — no new motion commands are accepted until homing completes.
  The response is sent only after homing completes.

Response (success):
  { "ok": true, "cmd": "G28", "pos": { "x": 0.00, "y": 0.00, "z": 0 }, "state": "IDLE" }

Response (failure — limit not triggered within timeout):
  { "ok": false, "cmd": "G28", "error": "HOME_TIMEOUT", "axis": "X", "state": "FAULT" }
```

#### `G0` — Rapid Move (Absolute Position)

```
Syntax:  G0 Xnnn Ynnn
         G0 Xnnn
         G0 Ynnn

Parameters:
  X<float>  — Target X position in millimeters (absolute, from home)
  Y<float>  — Target Y position in millimeters (absolute, from home)
  F<float>  — Optional feedrate override in mm/min (default: configured rapid rate)

Description:
  Moves the XY stage to the specified absolute position at maximum configured
  speed (or specified feedrate). X and Y may be specified together for
  simultaneous (diagonal) movement, or individually.
  
  Z-axis is not moved by G0. Use G1 Z for focus adjustments.
  
  If the target position exceeds configured soft limits, the command is rejected.
  
  This command returns immediately with an ACK; a separate "done" message
  is sent when motion completes (see Section 4.5 — Completion Notifications).

Response (accepted):
  { "ok": true, "cmd": "G0", "target": { "x": 12.50, "y": 8.75 }, "state": "MOVING" }

Response (rejected — out of bounds):
  { "ok": false, "cmd": "G0", "error": "SOFT_LIMIT", "axis": "X", "value": 95.0, "limit": 75.0, "state": "IDLE" }
```

#### `G1` — Linear Move (Absolute, with Feedrate)

```
Syntax:  G1 Xnnn Ynnn Fnnn
         G1 Znnn

Parameters:
  X<float>  — Target X position in mm (absolute)
  Y<float>  — Target Y position in mm (absolute)
  Z<int>    — Target Z offset in micrometers (RELATIVE from current Z, not absolute)
  F<float>  — Feedrate in mm/min

Description:
  Linear move at the specified feedrate. Primarily used for:
  - Slower, vibration-minimized XY moves at a configurable speed
  - Z-axis focus adjustment (Z parameter is RELATIVE to current focus position)
  
  Z-axis uses relative units (micrometers) because the focus has no absolute
  reference meaningful to the user; all Z moves are relative offsets from
  the current position or from a "base focus" established by the user.
  
  Same non-blocking behavior as G0; completion notification sent on finish.

Response (accepted):
  { "ok": true, "cmd": "G1", "target": { "x": 12.50, "y": 8.75, "z_rel": 25 }, "state": "MOVING" }
```

### 4.2 Status Commands

#### `M114` — Report Current Position

```
Syntax:  M114

Description:
  Returns the current commanded position of all axes. Position is the
  last confirmed target position (open-loop; no encoder feedback).

Response:
  { "ok": true, "cmd": "M114", "pos": { "x": 12.50, "y": 8.75, "z": 0 }, "state": "IDLE" }
  
  x, y: Absolute position in mm from home
  z:    Cumulative relative Z offset in micrometers from last Z home/zero
  state: Current device state (see Section 6)
```

#### `M119` — Report Limit Switch States

```
Syntax:  M119

Description:
  Returns the current triggered state of all limit switches.
  Useful for diagnostics and verifying homing switch function.

Response:
  {
    "ok": true,
    "cmd": "M119",
    "switches": {
      "x_home": false,
      "x_max":  false,
      "y_home": false,
      "y_max":  false,
      "z_home": false,
      "z_max":  false
    }
  }
  
  true = switch triggered (home limit reached), false = not triggered
```

#### `M503` — Report Current Settings

```
Syntax:  M503

Description:
  Returns all stored configuration settings.

Response:
  {
    "ok": true,
    "cmd": "M503",
    "settings": {
      "x_steps_per_mm": 80,
      "y_steps_per_mm": 80,
      "z_steps_per_um": 0.04,
      "x_max_speed_mm_s": 20.0,
      "y_max_speed_mm_s": 20.0,
      "z_max_speed_um_s": 500,
      "x_accel_mm_s2": 200.0,
      "y_accel_mm_s2": 200.0,
      "x_backlash_mm": 0.05,
      "y_backlash_mm": 0.05,
      "x_travel_mm": 75.0,
      "y_travel_mm": 50.0,
      "firmware_version": "1.0.0",
      "hardware_id": "MSCOPE-001"
    }
  }
```

### 4.3 Control Commands

#### `M17` — Enable Motors

```
Syntax:  M17
Description:  Energizes all stepper motors (holds position). 
              Motors are auto-enabled on any move command.
Response: { "ok": true, "cmd": "M17", "state": "IDLE" }
```

#### `M18` — Disable Motors

```
Syntax:  M18
Description:  De-energizes all stepper motors. Stage may drift when de-energized.
              Use before long idle periods to reduce heat.
Response: { "ok": true, "cmd": "M18", "state": "IDLE" }
```

#### `M0` — Pause (Wait for Resume)

```
Syntax:  M0
Description:  Pauses execution of any queued moves. Device enters PAUSED state.
              Resume with M1.
Response: { "ok": true, "cmd": "M0", "state": "PAUSED" }
```

#### `M1` — Resume

```
Syntax:  M1
Description:  Resumes from PAUSED state.
Response: { "ok": true, "cmd": "M1", "state": "IDLE" }
```

#### `M112` — Emergency Stop

```
Syntax:  M112
Description:  IMMEDIATELY halts all motor motion. Disables motor drivers.
              Device enters FAULT state. A firmware reset (power cycle or
              M999 command) is required to resume operation.
              
              This command has HIGHEST priority and is processed even if other
              commands are queued or being executed.
              
Response: { "ok": true, "cmd": "M112", "state": "FAULT" }
```

#### `M999` — Reset from Fault

```
Syntax:  M999
Description:  Clears FAULT state and returns to IDLE. Re-enables motor drivers.
              Note: Position may be unknown after emergency stop; re-homing
              is strongly recommended after M999.
Response: { "ok": true, "cmd": "M999", "state": "IDLE", "warning": "REHOME_RECOMMENDED" }
```

### 4.4 Configuration Commands

#### `M92` — Set Steps Per Unit

```
Syntax:  M92 Xnnn Ynnn Znnn
Parameters:
  X<float>  — Steps per millimeter for X axis
  Y<float>  — Steps per millimeter for Y axis
  Z<float>  — Steps per micrometer for Z axis

Description:
  Sets the motion scaling factors. Default values depend on lead screw pitch
  and microstepping setting. For T8 lead screw (2mm pitch) at 1/16 microstepping
  with NEMA 17 (200 steps/rev): steps/mm = (200 × 16) / 2 = 1600 steps/mm.
  
  These values are typically set once during factory calibration and stored
  via M500. The Desktop Application may also set them during calibration.

Response: { "ok": true, "cmd": "M92", "state": "IDLE" }
```

#### `M201` — Set Max Acceleration

```
Syntax:  M201 Xnnn Ynnn
Parameters: X/Y acceleration in mm/s²
Response: { "ok": true, "cmd": "M201", "state": "IDLE" }
```

#### `M203` — Set Max Feedrate

```
Syntax:  M203 Xnnn Ynnn Znnn
Parameters: X/Y in mm/s, Z in µm/s
Response: { "ok": true, "cmd": "M203", "state": "IDLE" }
```

#### `M500` — Save Settings to Non-Volatile Memory

```
Syntax:  M500
Description:  Saves all current settings (M92, M201, M203, soft limits, backlash)
              to EEPROM or NVM. Settings survive power cycle.
Response: { "ok": true, "cmd": "M500", "state": "IDLE" }
```

### 4.5 Completion Notifications (Unsolicited Messages)

For non-blocking motion commands (G0, G1), the device sends an unsolicited notification message when the move completes, in addition to the initial ACK:

```json
{ "event": "MOVE_DONE", "pos": { "x": 12.50, "y": 8.75, "z": 25 }, "state": "IDLE" }
```

For faults occurring during motion (e.g., limit switch triggered mid-move):
```json
{ "event": "FAULT", "error": "LIMIT_TRIGGERED", "axis": "X", "pos": { "x": 74.98, "y": 8.75, "z": 0 }, "state": "FAULT" }
```

---

## 5. Response Format

All responses are JSON objects terminated by `\n`. Mandatory fields:

| Field | Type | Description |
|-------|------|-------------|
| `ok` | boolean | `true` = command accepted and executed (or queued); `false` = error |
| `cmd` | string | Echo of the command that triggered this response |
| `state` | string | Current device state after processing this command |

Optional fields (present when relevant):

| Field | Type | Description |
|-------|------|-------------|
| `pos` | object | Current or target position `{ x: float (mm), y: float (mm), z: int (µm) }` |
| `target` | object | Target position for non-blocking moves (same format as pos) |
| `error` | string | Error code (present when `ok: false`) |
| `warning` | string | Warning code (present when applicable, `ok` may still be `true`) |
| `axis` | string | Affected axis for axis-specific errors |
| `event` | string | Event type for unsolicited notifications |
| `settings` | object | Settings data (for M503 response) |
| `switches` | object | Limit switch states (for M119 response) |

### 5.1 Error Codes

| Code | Meaning |
|------|---------|
| `UNKNOWN_CMD` | Command not recognized |
| `SOFT_LIMIT` | Target position exceeds configured soft travel limit |
| `HARD_LIMIT` | Hardware limit switch triggered (unexpected) |
| `HOME_TIMEOUT` | Homing failed: limit switch not triggered within expected travel |
| `MOTOR_FAULT` | Motor driver reported fault (stall or over-current on TMC2209) |
| `LIMIT_TRIGGERED` | Limit switch triggered during a move |
| `NOT_READY` | Command received while in HOMING or FAULT state |
| `PARAM_ERROR` | Missing or invalid command parameter |
| `OVERTEMP` | Motor driver temperature exceeded threshold |

### 5.2 Warning Codes

| Code | Meaning |
|------|---------|
| `REHOME_RECOMMENDED` | Position may be unknown; homing recommended |
| `NOT_HOMED` | Move accepted but axes have not been homed since power-on |
| `BACKLASH_APPLIED` | Backlash compensation was applied to this move |

---

## 6. Device State Machine

The device operates as a state machine with the following states:

```
            Power On
               │
               ▼
           ┌──────┐
           │ BOOT │ ← Hardware init, USB CDC init, NVM load
           └──┬───┘
              │ (init complete)
              ▼
           ┌──────┐
    ┌──────┤ IDLE │◄──────────────────────────────────────┐
    │  G28 └──┬───┘ ◄── M1 (resume)  M999 (fault reset)  │
    │         │                                            │
    │     G0/G1 commands                                  │
    │         ▼                                            │
    │     ┌────────┐      Limit switch trigger            │
    │     │MOVING  │──────────────────────────────────►┌───────┐
    │     │        │◄──────────────────────────── M1   │ FAULT │◄── M112 (E-stop)
    │     └────┬───┘                                   └───┬───┘
    │          │ Move done                                  │
    │          └────────────────────────────────────────────┘
    │                      ▲
    ▼                      │ Homing complete
┌─────────┐                │
│ HOMING  │────────────────┘
│         │
└─────────┘ ← Homing fault → FAULT
```

| State | Description | Accepted Commands |
|-------|-------------|-------------------|
| `BOOT` | Initializing firmware | None (responds after init) |
| `IDLE` | Ready for commands | All |
| `HOMING` | Executing home sequence | M112 only |
| `MOVING` | Executing a move command | M0 (pause), M112 (emergency stop) |
| `PAUSED` | Paused mid-operation | M1 (resume), M112 |
| `FAULT` | Fault state; motion disabled | M999 (reset), M114 (status), M119 |

---

## 7. Connection Establishment Protocol

On USB connection and host application startup, the following handshake should be performed:

1. **Host opens serial port** (any baud rate, CDC ACM ignores baud in practice)
2. **Device sends startup message** (unsolicited, within 2 seconds of USB enumeration):
   ```json
   { "event": "READY", "firmware": "1.0.0", "hardware_id": "MSCOPE-001", "state": "IDLE" }
   ```
3. **Host sends M503** to retrieve current settings and verify communication:
   ```
   M503\n
   ```
4. **Device responds** with settings JSON
5. **Host sends G28** to home all axes (or deferred to user action)
6. **System is operational**

If the host does not receive the `READY` message within 5 seconds, it should close and reopen the port.

---

## 8. Calibration Protocol

Before the first scan on a new microscope/objective combination, the Desktop Application performs a calibration sequence to determine the physical mm/step scaling and the grid origin position:

### Step 1 — Axis Scaling (Factory / First-Use)

1. Set theoretical steps/mm via M92 (calculated from motor + lead screw specs)
2. Command a 10mm move: `G1 X10.00`
3. Prompt user to measure actual travel with a calibrated ruler or stage micrometer
4. Calculate correction factor: `actual_steps_per_mm = theoretical × (10 / measured)`
5. Apply via `M92 X<corrected>` and save via `M500`

### Step 2 — Grid Origin Calibration (Per Objective / Per Microscope Setup)

1. Home all axes: `G28`
2. Home position becomes position (0,0) in motor coordinates
3. Application moves stage to first calibration point (motor coordinates 5,5 mm)
4. User centers a reference target (e.g., stage micrometer 0 mark) in the field of view and confirms
5. Application records this as the A1 grid origin physical coordinate
6. Application moves to a second calibration point (motor coordinates estimated as A5 position based on step size calculation for current objective FOV)
7. User centers the same reference target and confirms
8. Application calculates actual step-size-per-grid-cell from the two confirmed positions
9. Calibration data saved to database, linked to objective magnification

---

## 9. Implementation Notes for Firmware Engineer

The following recommendations are provided to accelerate firmware development:

### 9.1 Open-Source Foundations

The firmware is NOT required to be based on Marlin or Grbl, but both are well-tested references that implement the G-code command set this protocol is based on. Relevant open-source references:

- **Marlin firmware** (github.com/MarlinFirmware/Marlin) — full-featured, Arduino-based, can be ported to ESP32
- **Grbl** (github.com/gnea/grbl) — simpler, 3-axis CNC, Arduino AVR-based
- **Smoothieware** (smoothieware.org) — 32-bit ARM-based, more powerful
- **ESP3D-WEBUI** — if ESP32 with web interface is desired for wireless variant

For our application, we recommend writing a **minimal custom firmware** against this spec rather than porting a full CNC firmware, since our motion requirements are much simpler than CNC machining (no toolpath, no G-code file interpolation needed — just absolute position commands).

### 9.2 TMC2209 UART Configuration

TMC2209 drivers support UART configuration for precise current setting and microstepping:
- Use hardware UART or SoftwareSerial (one UART line shared among all drivers using device addresses 0–3)
- Initialize with `StealthChop` mode for quiet operation
- Set run current to 70% of motor rated current for this application's duty cycle
- Enable `stallGuard` threshold for sensorless homing (reduces limit switch wiring)

### 9.3 USB CDC on ESP32-S3

ESP32-S3 has native USB hardware. Use `arduino-esp32` library ≥ 2.0.5 with `ARDUINO_USB_CDC_ON_BOOT=1` to get the USB CDC serial as the default `Serial` object. No external USB-serial chip needed.

### 9.4 Motion Planning

Use a simple trapezoidal velocity profile (accelerate → constant speed → decelerate). For each axis:
- `max_speed` (mm/s), `acceleration` (mm/s²), `jerk_limit` (mm/s³)
- Minimum step pulse width: 1µs (sufficient for all common stepper drivers)
- Use hardware timer interrupts for step generation, not delay loops, to avoid USB polling interference

---

*This document is confidential and proprietary to Micro Bio Grow LLC.*
*Revision history: Rev 0.1 — March 12, 2026 (initial draft)*
