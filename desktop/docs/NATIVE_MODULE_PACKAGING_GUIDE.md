# Native Module Packaging Guide - CRITICAL INFORMATION

## ⚠️ CRITICAL: Node.js Version Mismatch Issue

**This document details a critical packaging issue that caused camera functionality to fail in packaged builds. READ THIS BEFORE ANY PACKAGING OPERATIONS.**

---

## Problem Summary

**Issue:** Camera feed showed colored rings (mock camera) instead of real video feed in packaged DMG.

**Root Cause:** Node.js version mismatch between development and Electron runtime environments.

**Critical Error Message:**
```
The module was compiled against a different Node.js version using NODE_MODULE_VERSION 127
(Node.js v22.x), this version of Node.js requires NODE_MODULE_VERSION 150 (Electron 45.6.1 uses Node.js v24.x).
```

---

## Technical Details

### The Problem Chain:
1. **Development Environment:** Native module compiled with system Node.js v22.x (MODULE_VERSION 127)
2. **Electron Runtime:** Uses Node.js v24.x (MODULE_VERSION 150) 
3. **Module Loading Failure:** Version mismatch prevents ToupCam native module from loading
4. **Fallback Behavior:** App falls back to mock camera implementation (colored rings)
5. **User Impact:** Real camera hardware completely non-functional in packaged app

### Version Mapping:
```
Node.js v22.x → MODULE_VERSION 127 (Development System)
Node.js v24.x → MODULE_VERSION 150 (Electron 45.6.1)
```

---

## 🚨 MANDATORY FIX PROCEDURE

### Apple Silicon Quick Fix (Preferred)

Use the automated scripts to prepare macOS and rebuild native modules for the current Electron version:

```bash
# One-time environment setup on macOS
npm run setup:mac

# Rebuild native modules for Electron (better-sqlite3 + camera addons)
npm run rebuild-native
```

If you see Python or node-gyp errors, ensure Homebrew Python 3.11 is installed and exported:

```bash
export npm_config_python="$(brew --prefix python@3.11)/bin/python3.11"
npm run rebuild-native
```

The rebuild script auto-detects Electron version from package.json and your CPU architecture (arm64/x64).

### Step 1: Clean Build Environment
```bash
cd native/toupcam-addon
npx node-gyp clean
```

### Step 2: Rebuild for Electron (CRITICAL)
```bash
npx node-gyp rebuild --target=45.6.1 --arch=arm64 --dist-url=https://electronjs.org/headers
```

**IMPORTANT:** The `--target=45.6.1` parameter MUST match your Electron version exactly.

### Step 3: Fix File Locations
The rebuild may place files in wrong directory. Ensure correct structure:
```bash
# Files should be at:
native/toupcam-addon/build/Release/toupcam_addon.node
native/toupcam-addon/build/Release/libtoupcam.dylib

# If files are in ./build/Release/, move them:
mkdir -p native/toupcam-addon/build/Release
cp build/Release/toupcam_addon.node native/toupcam-addon/build/Release/
cp sdk/toupcam/mac/libtoupcam.dylib native/toupcam-addon/build/Release/
```

### Step 4: Fix dylib Path References
```bash
install_name_tool -change "@rpath/libtoupcam.dylib" "@loader_path/libtoupcam.dylib" native/toupcam-addon/build/Release/toupcam_addon.node
```

### Step 5: Verify Fix
```bash
otool -L native/toupcam-addon/build/Release/toupcam_addon.node
```

**Expected Output:**
```
@loader_path/libtoupcam.dylib (compatibility version 1.1.0, current version 59.0.0)
/usr/lib/libc++.1.dylib (compatibility version 1.0.0, current version 2000.63.0)
/usr/lib/libSystem.B.dylib (compatibility version 1.0.0, current version 1356.0.0)
```

---

## 🔍 Diagnostic Commands

### Check Current Module Version:
```bash
# In development environment
node -e "console.log(process.versions)"

# Check what version the module was compiled for
file native/toupcam-addon/build/Release/toupcam_addon.node
```

### Check Electron Version:
```bash
grep '"electron"' package.json
```

### Test Module Loading:
```bash
node -e "try { require('./native/toupcam-addon'); console.log('✅ Module loads'); } catch(e) { console.log('❌ Module failed:', e.message); }"
```

---

## 🛠️ Prevention Strategy

### 1. Automated Build Script
Create a build script that ALWAYS rebuilds native modules for Electron:

```bash
#!/bin/bash
# scripts/build-with-native-fix.sh

echo "🔧 Building with native module fix..."

# Get Electron version
ELECTRON_VERSION=$(node -e "console.log(require('./package.json').devDependencies.electron.replace('^', ''))")
echo "📋 Detected Electron version: $ELECTRON_VERSION"

# Clean and rebuild native module
echo "🧹 Cleaning native module..."
cd native/toupcam-addon && npx node-gyp clean

echo "🔨 Rebuilding for Electron $ELECTRON_VERSION..."
npx node-gyp rebuild --target=$ELECTRON_VERSION --arch=arm64 --dist-url=https://electronjs.org/headers

# Fix paths and build app
echo "🔧 Fixing paths and building app..."
cd ../..
npm run build
npm run package
```

### 2. Package.json Integration
```json
{
  "scripts": {
    "setup:mac": "bash ./scripts/setup-macos.sh",
    "rebuild-native": "bash ./scripts/rebuild-native.sh",
    "package-safe": "./scripts/build-with-native-fix.sh"
  }
}
```

### 3. CI/CD Integration
```yaml
# .github/workflows/build.yml
- name: Rebuild Native Modules for Electron
  run: |
    cd native/toupcam-addon
    npx node-gyp rebuild --target=${{ env.ELECTRON_VERSION }} --arch=arm64 --dist-url=https://electronjs.org/headers
```

---

## ⚠️ Warning Signs

### These symptoms indicate the native module version mismatch:
- ✅ Camera works perfectly in development (`npm run dev`)
- ❌ Camera shows colored rings in packaged DMG
- ❌ Console shows "ToupCam native addon could not be loaded"
- ❌ Error mentions "NODE_MODULE_VERSION" mismatch

### Console Log Patterns:
```
❌ CRITICAL: ToupCam native addon could not be loaded from any path
✅ Real ToupCam hardware detected: [camera info]
```

---

## 📋 Checklist Before Every Package

- [ ] Electron version matches between development and packaging
- [ ] Native module rebuilt with correct `--target` parameter
- [ ] dylib paths fixed with install_name_tool
- [ ] otool verification shows `@loader_path` (not `@rpath`)
- [ ] Files in correct directory structure
- [ ] Test load in development environment first
- [ ] Package and test camera functionality in DMG

---

## 🎯 Success Criteria

**Working Package Indicators:**
- Real camera feed displays (not colored rings)
- Console shows: "✅ REAL TOUPCAM ADDON LOADED"
- Camera controls respond (zoom, focus, capture)
- No NODE_MODULE_VERSION errors in logs

---

## 📞 Emergency Recovery

If camera functionality breaks in packaging:
1. **DON'T PANIC** - This is a known, solvable issue
2. Follow the mandatory fix procedure above
3. Always check Node.js version compatibility first
4. Verify with otool before packaging
5. Test in development before packaging

---

**Last Updated:** December 6, 2026  
**Verified Working:** Electron 45.6.1 + Node.js v24.x (MODULE_VERSION 150), nan 2.30.0, C++20  
**Critical Fix Applied:** Native module rebuilt for correct Electron version