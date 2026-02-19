#!/bin/bash

# Exit on error
set -e

echo "Fixing native modules for packaging..."

# Ensure the script is run from the project root
if [ ! -f "package.json" ]; then
    echo "Error: This script must be run from the project root directory"
    exit 1
fi

# Create directories if they don't exist
mkdir -p dist/native/toupcam-addon/build/Release

# Copy the native addon node file
echo "Copying native addon node file..."
cp -f native/toupcam-addon/build/Release/toupcam_addon.node dist/native/toupcam-addon/build/Release/

# Copy the dylib file to the same directory as the node module (critical for loading)
echo "Copying ToupCam SDK dylib file to native module directory..."
cp -f sdk/toupcam/mac/libtoupcam.dylib dist/native/toupcam-addon/build/Release/

# Also copy it to the main native directory for backup
echo "Copying ToupCam SDK dylib file to main dist directory..."
mkdir -p dist/sdk/toupcam/mac
cp -f sdk/toupcam/mac/libtoupcam.dylib dist/sdk/toupcam/mac/

# Copy the index.js file
echo "Copying native addon index.js file..."
cp -f native/toupcam-addon/index.js dist/native/toupcam-addon/

# Make sure the dylib file has the correct permissions
chmod 755 dist/native/toupcam-addon/build/Release/libtoupcam.dylib

# Fix the dylib path in the native module
echo "Fixing dylib paths in native module..."
if [ "$(uname)" == "Darwin" ]; then
    # Check current dependencies
    echo "Current dependencies before fix:"
    otool -L dist/native/toupcam-addon/build/Release/toupcam_addon.node
    
    # On macOS, use install_name_tool to update the dylib path
    # Fix both possible reference patterns
    install_name_tool -change @rpath/libtoupcam.dylib @loader_path/libtoupcam.dylib dist/native/toupcam-addon/build/Release/toupcam_addon.node 2>/dev/null || echo "No @rpath reference found"
    install_name_tool -change libtoupcam.dylib @loader_path/libtoupcam.dylib dist/native/toupcam-addon/build/Release/toupcam_addon.node 2>/dev/null || echo "No direct reference found"
    
    echo "Dependencies after fix:"
    otool -L dist/native/toupcam-addon/build/Release/toupcam_addon.node
    echo "Fixed dylib path in toupcam_addon.node on macOS"
fi

echo "✅ Native modules fixed successfully!"
