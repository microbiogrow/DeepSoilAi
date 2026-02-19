#!/bin/bash

# Exit on error
set -e

echo "Creating DeepSoilAI Desktop DMG package (Two-Step Process)"
echo "========================================================"

# Step 1: Build the application...
echo "Step 1: Building the application..."
NODE_ENV=production npm run build:main
NODE_ENV=production npm run build:renderer
echo "✅ Application built successfully"# Exit on error
set -e

echo "Creating DeepSoilAI Desktop DMG package (Two-Step Process)"
echo "========================================================"

# Step 1: Build the JavaScript app without packaging
echo "Step 1: Building the application..."
npm run build:main
npm run build:renderer
echo "✅ Application built successfully"

# Run the fix-native-modules script
chmod +x ./scripts/fix-native-modules.sh
echo "Fixing native modules for packaging..."
./scripts/fix-native-modules.sh
echo "✅ Native modules fixed for packaging"

# Clean up any previous packaging remnants
echo "Cleaning up previous packaging artifacts..."
./scripts/clean-packaging.sh

# Step 2: Package the app without rebuilding native modules
echo "Step 2: Packaging application as DMG..."
echo "Creating a specialized electron-builder config for packaging only"

# Create a temporary electron-builder config
cat > electron-builder-pack-only.json << EOF
{
  "appId": "com.deepsoilai.desktop",
  "productName": "DeepSoilAI Desktop",
  "directories": {
    "output": "release"
  },
  "files": [
    "dist/**/*",
    "package.json"
  ],
  "extraResources": [
    {
      "from": "dist/native/toupcam-addon/build/Release",
      "to": "native/toupcam-addon/build/Release",
      "filter": ["*.node", "*.dylib"]
    },
    {
      "from": "dist/native/toupcam-addon",
      "to": "native/toupcam-addon",
      "filter": ["index.js"]
    },
    {
      "from": "dist/sdk/toupcam/mac",
      "to": "sdk/toupcam/mac",
      "filter": ["*.dylib"]
    }
  ],
  "asar": true,
  "npmRebuild": false,
  "buildDependenciesFromSource": false,
  "asarUnpack": [
    "native/**/*",
    "sdk/**/*",
    "node_modules/better-sqlite3/**/*",
    "node_modules/sqlite3/**/*",
    "node_modules/sharp/**/*",
    "node_modules/@ffmpeg-installer/**/*"
  ],
  "mac": {
    "category": "public.app-category.science",
    "target": [
      {
        "target": "dmg",
        "arch": [
          "x64",
          "arm64"
        ]
      }
    ]
  },
  "dmg": {
    "format": "ULFO",
    "window": {
      "width": 540,
      "height": 380
    }
  }
}
EOF

# Run electron-builder with our special config
echo "Packaging app with electron-builder..."
NODE_ENV=production npx electron-builder --config electron-builder-pack-only.json --mac --publish=never

# Clean up
rm electron-builder-pack-only.json
echo "✅ Packaging complete! DMG file is in the release directory."
