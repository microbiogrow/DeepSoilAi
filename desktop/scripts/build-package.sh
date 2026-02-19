#!/bin/bash

# Exit on error
set -e

echo "Building DeepSoilAI Desktop DMG package"
echo "======================================="

# Clean up previous builds
echo "Cleaning up previous builds..."
rm -rf ./dist
rm -rf ./release
npm run clean

# Install dependencies (include optional dependencies)
echo "Installing dependencies..."
npm install

# Build the application
echo "Building application..."
npm run build:main
npm run build:renderer

# Copy required files for packaging
mkdir -p ./dist/native
if [ -d "./native/toupcam/build/Release" ]; then
  echo "Copying native modules..."
  cp -R ./native/toupcam/build/Release ./dist/native/toupcam
fi

# Package the application
echo "Packaging application for macOS..."
npx electron-builder --mac --publish=never

echo "Build complete! DMG file is in the release directory."
