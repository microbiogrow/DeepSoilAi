# 🚨 EMERGENCY: Camera Not Working in Packaged App

## Quick Diagnosis
**Problem:** Camera shows colored rings instead of real feed in DMG
**Cause:** Node.js version mismatch (99% of time)

## 60-Second Fix
```bash
# 1. Rebuild native module for Electron
cd native/toupcam-addon && npx node-gyp clean
npx node-gyp rebuild --target=26.3.0 --arch=arm64 --dist-url=https://electronjs.org/headers

# 2. Fix file locations
cd ../.. && mkdir -p native/toupcam-addon/build/Release
cp build/Release/toupcam_addon.node native/toupcam-addon/build/Release/ 2>/dev/null || true
cp sdk/toupcam/mac/libtoupcam.dylib native/toupcam-addon/build/Release/

# 3. Fix dylib path
install_name_tool -change "@rpath/libtoupcam.dylib" "@loader_path/libtoupcam.dylib" native/toupcam-addon/build/Release/toupcam_addon.node

# 4. Repackage
npm run build && npm run package
```

## Or Use Safe Script
```bash
./scripts/safe-build-and-package.sh
```

## Verify Fix Worked
- DMG shows real camera feed (not colored rings)
- Console: "✅ REAL TOUPCAM ADDON LOADED"

## Full Documentation
- `docs/NATIVE_MODULE_PACKAGING_GUIDE.md` - Complete guide
- `docs/CRITICAL_ISSUE_RESOLUTION_LOG.md` - What happened and why

---
**Updated:** Oct 16, 2025 | **Status:** ✅ RESOLVED