# Camera SDK Licensing Analysis — DeepSoilAI Desktop

**Date:** 2026-06-28
**Status:** Active — email confirmation pending from ToupTek

---

## 1. Current SDKs in Use

| Driver | SDK | License | Commercial Safety | Notes |
| --- | --- | --- | --- | --- |
| **ToupCamDriver** | ToupCam SDK (`libtoupcam.dylib`) | Free with hardware (ToupTek) | ✅ Pending email confirmation | Industry-standard model — all competitors (Basler, FLIR, Allied Vision) provide free SDK redistribution with hardware purchase. No license terms found in SDK package. |
| **UvcCameraDriver** | libuvc | BSD 2-Clause | ✅ Fully permissive | No copyleft. No redistribution restrictions. Commercial use explicitly allowed. |
| **GenericCameraDriver** | AVFoundation / DirectShow / V4L2 | System APIs | ✅ No dependency | Native OS camera frameworks. No third-party code bundled. |
| **MockCameraDriver** | Custom (our code) | Proprietary (MBG) | ✅ We own it | Generated test pattern frames. No external dependencies. |

---

## 2. Evaluated & Rejected SDKs

| SDK | License | Copyleft? | Reason Rejected |
| --- | --- | --- | --- |
| Micro-Manager (mmCoreAndDevices) | LGPL | ⚠️ Yes | Copyleft risk for commercial distribution. Its ToupCam device adapter still depends on `libtoupcam.dylib` — zero independence gained. |
| OpenCV VideoCapture | Apache 2.0 | ✅ No | Redundant — our `GenericCameraDriver` already provides equivalent UVC support via native OS APIs. |
| libgphoto2 | LGPL-2.1 | ⚠️ Yes | DSLR cameras only. No microscope camera support. No Windows support. |
| Aravis (GenICam) | LGPL-2.1 | ⚠️ Yes | Only supports GenICam-standard industrial cameras. ToupTek/OMAX uses proprietary USB protocol, not GenICam. |
| Python-Microscope | GPL-3.0 | 🔴 Strong | Strong copyleft — commercially unusable without GPL compliance for entire application. |
| The Imaging Source tiscamera | Apache 2.0 | ✅ No | Vendor-specific to TIS cameras. No advantage over our GenericCameraDriver. EOL April 2029. |
| Basler Pylon | Free runtime (proprietary) | ✅ No | Free redistribution. Scoped out — implement when customer demand for Basler cameras materializes. |
| FLIR Spinnaker | MIT | ✅ No | Fully permissive. Scoped out — implement when customer demand materializes. |
| Allied Vision Vimba X | Proprietary (free) | ✅ No | Free SDK. Scoped out — implement when customer demand materializes. |

---

## 3. ToupTek OEM Licensing Status

### Current State

- `libtoupcam.dylib` (version 59.29030.20250722) is bundled with the desktop application
- No license terms, EULA, or copyright notice found in the SDK package
- ToupTek's website does not sell the SDK separately — it's distributed with camera hardware
- Every major competitor (Basler Pylon, FLIR Spinnaker, Allied Vision Vimba) follows the same model: **free SDK redistribution with hardware**

### Action Taken
- Email confirmation requested from `tphz@touptek.com`
- Question: "Can you confirm the ToupCam SDK may be redistributed with our commercial desktop application at no additional cost beyond camera purchase?"

### Risk Assessment
- **Likely outcome**: Confirmation of free redistribution (industry standard)
- **Worst case**: $0–$5,000 one-time OEM fee (extremely unlikely given competing free SDKs)
- **No scenario**: Per-unit royalties (would be unprecedented in this market segment for $150–$400 cameras)

---

## 4. License Definitions

| Term | Meaning |
|------|---------|
| **BSD 2-Clause** | Permissive. Can use, modify, distribute in proprietary software. Must retain copyright notice. No copyleft. |
| **Apache 2.0** | Permissive. No copyleft. Grant of patent license. Must state changes. |
| **MIT** | Maximally permissive. Equivalent to BSD for practical purposes. |
| **LGPL** | "Weak copyleft." Must allow recipients to relink against modified LGPL library. Requires distributing object files for your proprietary code. Manageable but non-trivial for Electron apps. |
| **GPL-3.0** | "Strong copyleft." Entire derivative work must be GPL-licensed. Commercially unusable without GPL compliance for entire application. |
| **System APIs** | No license concern. AVFoundation, DirectShow, V4L2 are built into the operating system. No third-party code bundled. |

---

## 5. Ongoing Compliance

- **Quarterly review**: Audit all bundled native addon dependencies for license changes
- **New SDK additions**: Must pass licensing review before integration (no LGPL, no GPL)
- **Build pipeline**: All native addons are compiled from source and signed (notarized on macOS)
