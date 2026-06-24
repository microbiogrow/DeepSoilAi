# Multi-Platform Build Quick Reference

**Date:** June 24, 2026

## Current Status at a Glance

### ✅ macOS — PRODUCTION
- **Status**: Production ready, fully tested
- **CI**: `build-mac` job in `.github/workflows/desktop-release.yml`
- **Command (local)**: `npm run build:mac`
- **Output**: `release/DeepSoilAI-Desktop-[version].dmg` (universal x64/arm64)
- **Code signing**: Enabled (Apple notarization)

### ✅ Windows — READY (CI + Local)
- **Status**: Configured, native addon implemented (DirectShow)
- **CI**: `build-win` job in `.github/workflows/desktop-release.yml`
- **Command (local, on Windows)**: `npm run build:win`
- **Output**: `release/DeepSoilAI-Desktop-Setup-[version].exe` (NSIS, x64)
- **Code signing**: Deferred (unsigned — SmartScreen warning, click "More info" → "Run anyway")

### ✅ Linux — READY (CI + Local)
- **Status**: Configured, native addon implemented (V4L2)
- **CI**: `build-linux` job in `.github/workflows/desktop-release.yml`
- **Command (local, on Linux)**: `npm run build:linux`
- **Output**: `release/DeepSoilAI-Desktop-[version].AppImage` (x64)
- **Code signing**: Deferred (unsigned)

---

## CI: Automated Builds (Recommended)

Push a version tag (e.g., `v1.0.2`) or trigger manually via Actions UI (`workflow_dispatch`).
All three platform jobs run in parallel:

| Platform | Runner | Artifact |
|----------|--------|----------|
| 🍎 macOS | `macos-latest` | `macos-dmg` → `*.dmg` |
| 🪟 Windows | `windows-latest` | `windows-exe` → `*.exe` |
| 🐧 Linux | `ubuntu-latest` | `linux-appimage` → `*.AppImage` |

**Tag format**: `v[0-9]*` (e.g., `v1.0.2`, `v2.0.0-beta.1`)

Artifacts are uploaded to both:
1. The **GitHub Release** (via `electron-builder --publish always`)
2. The **Actions run page** (30-day retention, downloadable `.zip`)

---

## What We Implemented (June 2026)

1. ✅ **Windows DirectShow addon** — `native/generic-camera-addon/src/win/dshow_camera.{h,cpp}` — Full camera enumeration (ICreateDevEnum), RGB24 streaming via SampleGrabber, `uv_async` dispatch to JS, matching macOS API
2. ✅ **Linux V4L2 addon** — `native/generic-camera-addon/src/linux/v4l2_camera.{h,cpp}` — /dev/video enumeration, MJPEG (libjpeg) + YUYV→RGB24 conversion, mmap streaming, dedicated capture thread
3. ✅ **Updated binding.gyp** — Platform-specific source files, libs, and compiler flags for all three platforms
4. ✅ **Updated entry point** — `generic_camera_addon.mm` now registers `AVFCamera` on macOS, Windows (`_WIN32`), and Linux (`__linux__`)
5. ✅ **CI pipeline** — Added `build-win` and `build-linux` jobs to `desktop-release.yml`
6. ✅ **Verified Mac build** — No regressions on macOS

---

## Local Builds: Windows

### One-Time Setup (~1-2 hours)
```powershell
# 1. Install Node.js 20.x from https://nodejs.org/
# 2. Install Python 3.11+ from https://www.python.org/ (check "Add to PATH")
# 3. Install Visual Studio 2022 Build Tools with "Desktop development with C++"
```

### Every Build (~10-20 minutes)
```powershell
cd path\to\DeepSoilAI\desktop
npm ci
npm run rebuild-native
npm run build:win
```

### Result
- Installer: `release\DeepSoilAI-Desktop-Setup-[version].exe`
- Will show SmartScreen warning (unsigned — click "More info" → "Run anyway")

---

## Local Builds: Linux

### One-Time Setup (~15-30 minutes)
```bash
sudo apt update
sudo apt install -y nodejs npm python3 build-essential \
  libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev \
  librsvg2-dev pkg-config libv4l-dev
```

### Every Build (~10-20 minutes)
```bash
cd ~/DeepSoilAI/desktop
npm ci
npm run rebuild-native
npm run build:linux
```

### Result
- Installer: `release/DeepSoilAI-Desktop-[version].AppImage`
- Run with: `chmod +x *.AppImage && ./DeepSoilAI-Desktop-[version].AppImage`

---

## Why Can't We Cross-Compile from macOS?

Two native C++ Node addons must be compiled on the target OS:
- **`toupcam-addon`** — Wraps ToupCam microscope camera SDK
- **`generic-camera-addon`** — Platform-specific camera (AVFoundation/DirectShow/V4L2)

| Platform | Compiler | Camera API | Output |
|----------|----------|------------|--------|
| macOS | Apple Clang | AVFoundation | `.dylib` |
| Windows | MSVC | DirectShow | `.dll` + `.lib` |
| Linux | GCC | V4L2 | `.so` |

---

## Quick Troubleshooting

### Windows Issues
- **"Python not found"**: Install Python 3.11+ and add to PATH
- **"MSBuild not found"**: Install Visual Studio Build Tools with C++ workload
- **SmartScreen warning**: Expected for unsigned apps — click "More info" → "Run anyway"
- **Camera not detected**: Ensure webcam drivers are installed; check Device Manager

### Linux Issues
- **"Permission denied" for camera**: Add udev rules or run with `sudo` (dev only)
- **Missing libraries**: Run `sudo apt install libglib2.0-dev libcairo2-dev`
- **AppImage won't run**: Try `./app.AppImage --no-sandbox`
- **`mmap` failed**: Check `/dev/video*` permissions; user must be in `video` group
- **No cameras found**: Verify V4L2 driver loaded: `ls /dev/video*` and `v4l2-ctl --list-devices`

---

## Files Changed (Git)

### New files
- `native/generic-camera-addon/src/win/dshow_camera.h` — Windows camera class
- `native/generic-camera-addon/src/win/dshow_camera.cpp` — DirectShow implementation
- `native/generic-camera-addon/src/linux/v4l2_camera.h` — Linux camera class
- `native/generic-camera-addon/src/linux/v4l2_camera.cpp` — V4L2 implementation

### Modified files
- `native/generic-camera-addon/binding.gyp` — Added Win/Linux build configs
- `native/generic-camera-addon/src/generic_camera_addon.mm` — Multi-platform Init
- `.github/workflows/desktop-release.yml` — Added `build-win` + `build-linux` jobs

### Unchanged (already cross-platform)
- `scripts/rebuild-native.js`
- `package.json`
- `native/toupcam-addon/binding.gyp`
- `src/main/services/camera.ts`
