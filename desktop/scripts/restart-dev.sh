#!/bin/bash

# Stop any running Electron processes
echo "Stopping any running Electron processes..."
killall -9 Electron > /dev/null 2>&1
killall -9 electron > /dev/null 2>&1

# Clear any previous build artifacts
echo "Clearing previous build artifacts..."
rm -rf ./dist
rm -rf ./.vite
rm -rf ./out

# Start the app in development mode
echo "Starting the app in development mode..."
npm run dev
