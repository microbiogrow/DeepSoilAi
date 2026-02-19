# Multi-Platform Build Quick Reference

**Date:** February 15, 2026

## Current Status at a Glance

### ✅ macOS - DONE
- **Status**: Production ready, fully tested
- **Command**: `npm run build:mac`
- **Output**: `release/DeepSoilAI-Desktop-[version].dmg`
- **Built**: Yes, working perfectly

### 🟡 Windows - READY BUT NOT BUILT
- **Status**: Configured, awaiting Windows machine
- **Command**: `npm run build:win` (run on Windows)
- **Output**: `release/DeepSoilAI-Desktop-Setup-[version].exe`
- **Built**: No - requires Windows machine for native compilation

### 🟡 Linux - READY BUT NOT BUILT
- **Status**: Configured, awaiting Linux machine
- **Command**: `npm run build:linux` (run on Linux)
- **Output**: `release/DeepSoilAI-Desktop-[version].AppImage`
- **Built**: No - requires Linux machine for native compilation

---

## What We Did Today

1. ✅ Updated [native/toupcam-addon/binding.gyp](native/toupcam-addon/binding.gyp) - Added Windows/Linux build configs
2. ✅ Updated [src/main/services/camera.ts](src/main/services/camera.ts) - Added platform detection (.dll, .so)
3. ✅ Created [scripts/rebuild-native.js](scripts/rebuild-native.js) - Cross-platform rebuild script
4. ✅ Updated [package.json](package.json) - Added Windows/Linux SDK resources to electron-builder
5. ✅ Verified Mac build still works - No regressions

---

## What You Need to Do on Windows

### One-Time Setup (~1-2 hours)
1. Install **Node.js 18.x** from https://nodejs.org/
2. Install **Python 3.11+** from https://www.python.org/ (check "Add to PATH")
3. Install **Visual Studio 2022 Build Tools** with "Desktop development with C++"

### Every Build (~10-20 minutes)
```powershell
cd path\to\DeepSoilAI-Desktop
npm install
npm run rebuild-native
npm run build:win
```

### Result
- Installer: `release\DeepSoilAI-Desktop-Setup-[version].exe`
- Will show SmartScreen warning (unsigned - click "More info" → "Run anyway")

---

## What You Need to Do on Linux

### One-Time Setup (~15-30 minutes)
```bash
sudo apt update
sudo apt install -y nodejs npm python3 build-essential
```

### Every Build (~10-20 minutes)
```bash
cd ~/DeepSoilAI-Desktop
npm install
npm run rebuild-native
npm run build:linux
```

### Result
- Installer: `release/DeepSoilAI-Desktop-[version].AppImage`
- Run with: `chmod +x *.AppImage && ./DeepSoilAI-Desktop-[version].AppImage`

---

## Why Can't We Build Windows/Linux from Mac?

**The ToupCam camera addon is C++ code** that must be compiled natively:
- **macOS**: Uses Apple's Clang compiler → Links to `.dylib`
- **Windows**: Uses Microsoft's MSVC compiler → Links to `.dll` + `.lib`
- **Linux**: Uses GCC compiler → Links to `.so`

You cannot cross-compile C++ native Node.js addons reliably, especially with platform-specific SDKs.

**electron-builder CAN create installers for other platforms**, but only for pure JavaScript apps. Since we have native code, we must compile on the target OS.

---

## Files Changed (for Git commit)

Modified:
- `native/toupcam-addon/binding.gyp`
- `src/main/services/camera.ts`
- `package.json`
- `README.md`

Created:
- `scripts/rebuild-native.js`
- `WINDOWS_LINUX_BUILD_SETUP.md` (detailed guide)
- `MULTI_PLATFORM_QUICK_REFERENCE.md` (this file)

---

## Quick Troubleshooting

### Windows Issues
- **"Python not found"**: Install Python 3.11+ and add to PATH
- **"MSBuild not found"**: Install Visual Studio Build Tools with C++ workload
- **SmartScreen warning**: Expected for unsigned apps - click "More info" → "Run anyway"

### Linux Issues
- **"Permission denied" for camera**: Add udev rules for USB device access
- **Missing libraries**: Run `sudo apt install libglib2.0-dev libcairo2-dev`
- **AppImage won't run**: Try `./app.AppImage --no-sandbox`

---

## For More Details

📖 See [WINDOWS_LINUX_BUILD_SETUP.md](./WINDOWS_LINUX_BUILD_SETUP.md) for:
- Complete step-by-step instructions
- Verification checklists
- Technical architecture details
- Success criteria and testing process
