#!/bin/sh

# Fail on any error
set -e

# =============================================================================
# Docker Entrypoint Script for Mobile App Development
# =============================================================================
# This script ensures that all dependencies are correctly installed before
# starting the Expo development server. This prevents race conditions and
# common issues related to node_modules in a Docker volume setup.

# Check if node_modules directory exists. If not, install dependencies.
if [ ! -d "node_modules" ]; then
  echo "Node modules not found. Installing dependencies..."
  npm install
else
  echo "Node modules found. Skipping installation."
fi

echo "Starting Expo development server..."

# Execute the main command (passed from docker-compose)
# Using "exec" means it replaces the shell process, which is a best practice.
exec "$@" 