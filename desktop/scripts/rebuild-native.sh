#!/usr/bin/env bash

set -euo pipefail

# Detect Electron version from package.json (devDependencies.electron)
ELECTRON_VERSION=$(node -e "console.log(require('./package.json').devDependencies.electron.replace('^', ''))")

# Detect CPU architecture (arm64 on Apple Silicon, x64 on Intel)
ARCH=$(uname -m)
if [[ "$ARCH" == "arm64" ]]; then
	TARGET_ARCH="arm64"
else
	TARGET_ARCH="x64"
fi

echo "➡️  Configuring native rebuild for Electron v$ELECTRON_VERSION ($TARGET_ARCH)"

# Prefer Homebrew Python 3.11 for node-gyp to avoid distutils mismatches
PY_CANDIDATES=(
	"/opt/homebrew/opt/python@3.11/bin/python3.11"  # Brew on Apple Silicon
	"/usr/local/opt/python@3.11/bin/python3.11"     # Brew on Intel
	"$(command -v python3.11 || true)"
)

PYTHON_BIN=""
for p in "${PY_CANDIDATES[@]}"; do
	if [[ -n "$p" && -x "$p" ]]; then
		PYTHON_BIN="$p"
		break
	fi
done

if [[ -z "$PYTHON_BIN" ]]; then
	echo "⚠️  Python 3.11 not found. Attempting to use system python3; if rebuild fails, install with: brew install python@3.11"
	PYTHON_BIN=$(command -v python3 || true)
fi

if [[ -z "$PYTHON_BIN" ]]; then
	echo "❌ No suitable Python found for node-gyp. Please install python@3.11 via Homebrew."
	exit 1
fi

export npm_config_python="$PYTHON_BIN"
export npm_config_target="$ELECTRON_VERSION"
export npm_config_arch="$TARGET_ARCH"
export npm_config_target_arch="$TARGET_ARCH"
export npm_config_disturl="https://electronjs.org/headers"
export npm_config_runtime="electron"
export npm_config_build_from_source="true"

echo "📦 Using python: $PYTHON_BIN"
echo "📦 npm_config_target: $npm_config_target"
echo "📦 npm_config_arch: $npm_config_arch"

echo "🔧 Running electron-rebuild for sqlite3, better-sqlite3, canvas"
npx --yes electron-rebuild -f -w "sqlite3,better-sqlite3,canvas"

echo "✅ Native modules rebuilt for Electron v$ELECTRON_VERSION ($TARGET_ARCH)"
