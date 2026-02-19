#!/bin/bash

# Exit on error
set -e

echo "Creating simplified DeepSoilAI Desktop DMG package"
echo "================================================="

# Clean up previous builds
echo "Cleaning up previous builds..."
rm -rf ./dist
rm -rf ./release
rm -rf ./node_modules
npm run clean

# Install dependencies (without problematic native modules)
echo "Installing dependencies..."
npm install

# Build the application
echo "Building application..."
npm run build:main
npm run build:renderer

# Package the application
echo "Packaging application for macOS..."
NODE_ENV=production npx electron-builder --mac --publish=never

echo "Build complete! DMG file is in the release directory."
