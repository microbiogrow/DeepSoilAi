# Build and Package Script with Native Module Fix
# This script ensures native modules are always built for the correct Electron version

#!/bin/bash

set -e  # Exit on any error

echo "🚀 Starting safe build and package process..."

# Get Electron version from package.json
ELECTRON_VERSION=$(node -e "console.log(require('./package.json').devDependencies.electron.replace('^', ''))")
echo "📋 Detected Electron version: $ELECTRON_VERSION"

# Get current Node.js version for comparison
NODE_VERSION=$(node --version)
echo "📋 Current Node.js version: $NODE_VERSION"

echo "⚠️  CRITICAL: Native modules will be rebuilt for Electron $ELECTRON_VERSION"
echo "   This prevents NODE_MODULE_VERSION mismatch errors in packaged app"

# Clean and rebuild native module for Electron
echo ""
echo "🧹 Cleaning native module build..."
cd native/toupcam-addon
npx node-gyp clean

echo "🔨 Rebuilding native module for Electron $ELECTRON_VERSION..."
npx node-gyp rebuild --target=$ELECTRON_VERSION --arch=arm64 --dist-url=https://electronjs.org/headers

# Check if rebuild was successful
if [ ! -f "build/Release/toupcam_addon.node" ]; then
    echo "❌ ERROR: Native module rebuild failed!"
    echo "   Expected file: build/Release/toupcam_addon.node"
    exit 1
fi

echo "✅ Native module rebuilt successfully"

# Ensure files are in correct location
echo "📁 Ensuring correct file structure..."
cd ../..

# Create correct directory if needed
mkdir -p native/toupcam-addon/build/Release

# Copy files to correct location if they're in wrong place
if [ -f "build/Release/toupcam_addon.node" ]; then
    echo "📦 Moving native module to correct location..."
    cp build/Release/toupcam_addon.node native/toupcam-addon/build/Release/
fi

# Ensure dylib is present
if [ ! -f "native/toupcam-addon/build/Release/libtoupcam.dylib" ]; then
    echo "📦 Copying dylib to correct location..."
    cp sdk/toupcam/mac/libtoupcam.dylib native/toupcam-addon/build/Release/
fi

# Fix dylib path references
echo "🔧 Fixing dylib path references..."
install_name_tool -change "@rpath/libtoupcam.dylib" "@loader_path/libtoupcam.dylib" native/toupcam-addon/build/Release/toupcam_addon.node

# Verify dylib paths
echo "🔍 Verifying dylib paths..."
DYLIB_CHECK=$(otool -L native/toupcam-addon/build/Release/toupcam_addon.node | grep libtoupcam)
if [[ $DYLIB_CHECK == *"@loader_path/libtoupcam.dylib"* ]]; then
    echo "✅ dylib path correctly set to @loader_path"
else
    echo "❌ ERROR: dylib path not correctly set!"
    echo "   Current: $DYLIB_CHECK"
    echo "   Expected: @loader_path/libtoupcam.dylib"
    exit 1
fi

# Build the application
echo ""
echo "🏗️  Building application..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ ERROR: Application build failed!"
    exit 1
fi

echo "✅ Application built successfully"

# Package the application
echo ""
echo "📦 Packaging application..."
npm run package

if [ $? -ne 0 ]; then
    echo "❌ ERROR: Application packaging failed!"
    exit 1
fi

echo ""
echo "🎉 SUCCESS! Application built and packaged with native module fix"
echo ""
echo "📋 Verification checklist:"
echo "   ✅ Native module rebuilt for Electron $ELECTRON_VERSION"
echo "   ✅ dylib paths fixed to @loader_path"
echo "   ✅ Files in correct directory structure"
echo "   ✅ Application built and packaged"
echo ""
echo "🧪 Next steps:"
echo "   1. Test the DMG file from release/ directory"
echo "   2. Verify camera shows real feed (not colored rings)"
echo "   3. Check console for '✅ REAL TOUPCAM ADDON LOADED' message"
echo ""
echo "📁 Package location: release/DeepSoilAI Desktop-1.0.0-arm64.dmg"