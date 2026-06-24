#!/usr/bin/env bash

set -euo pipefail

echo "🔧 macOS setup for native module builds (Electron)"

# Ensure Xcode Command Line Tools are installed
if ! xcode-select -p >/dev/null 2>&1; then
  echo "📦 Installing Xcode Command Line Tools..."
  xcode-select --install || true
  echo "➡️  Please complete the Xcode CLT install dialog, then re-run this script."
  exit 0
fi

# Ensure Homebrew exists
if ! command -v brew >/dev/null 2>&1; then
  echo "❌ Homebrew not found. Install Homebrew from https://brew.sh and re-run."
  exit 1
fi

# Install Python 3.12 for node-gyp
if ! brew list --versions python@3.12 >/dev/null 2>&1; then
  echo "📦 Installing python@3.12 via Homebrew..."
  brew install python@3.12
fi

PY_BIN="$(brew --prefix python@3.12)/bin/python3.12"
if [[ ! -x "$PY_BIN" ]]; then
  echo "❌ python3.12 not found after install. Check Homebrew and try again."
  exit 1
fi

# Recommend node-gyp and build toolchain
if ! command -v node-gyp >/dev/null 2>&1; then
  echo "📦 Installing node-gyp globally (optional)..."
  npm install -g node-gyp || true
fi

# Ensure pkg-config for canvas/sharp builds
if ! brew list --versions pkg-config >/dev/null 2>&1; then
  echo "📦 Installing pkg-config..."
  brew install pkg-config
fi

# Helpful libs for canvas/sharp
for formula in cairo pango libpng jpeg giflib; do
  if ! brew list --versions "$formula" >/dev/null 2>&1; then
    echo "📦 Installing $formula ..."
    brew install "$formula"
  fi
done

cat <<EOT
✅ macOS setup complete.

Next steps:
1) Export Python for node-gyp in your shell:
   export npm_config_python="$PY_BIN"
2) Run native rebuild:
   npm run rebuild-native

If npm install fails, try:
   npm ci
EOT
