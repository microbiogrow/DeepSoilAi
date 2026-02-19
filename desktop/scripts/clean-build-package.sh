#!/bin/bash

# This script performs a clean build and package process with additional cleanup

echo "Performing clean build and package process"
echo "=========================================="

# Clean up previous builds
echo "Step 1: Cleaning up previous builds..."
rm -rf dist
rm -rf release
rm -rf ./node_modules/.cache

# Clean electron-builder cache
echo "Step 2: Cleaning electron-builder cache..."
rm -rf ~/Library/Caches/electron-builder
rm -rf ./.electron-builder

# Kill any stray hdiutil processes
echo "Step 3: Killing any stray hdiutil processes..."
pgrep -f hdiutil && pkill -f hdiutil || true

# Run the cleanup script
echo "Step 4: Running cleanup script..."
./scripts/clean-packaging.sh

# Re-run the build process
echo "Step 5: Building and packaging application..."
npm run build && NODE_ENV=production ./scripts/two-step-package.sh

echo "Build and package process completed!"
