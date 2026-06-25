#!/usr/bin/env node

/**
 * Cross-platform native module rebuild script for Electron
 * Works on macOS, Windows, and Linux
 * 
 * This script:
 * 1. Detects the Electron version from package.json
 * 2. Determines current platform and architecture
 * 3. Rebuilds native modules (better-sqlite3, sqlite3, sharp, canvas, toupcam-addon)
 * 4. Copies platform-specific ToupCam library to the correct location
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Color output helpers
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, colors.green);
}

function logWarning(message) {
  log(`⚠️  ${message}`, colors.yellow);
}

function logError(message) {
  log(`❌ ${message}`, colors.red);
}

function logInfo(message) {
  log(`➡️  ${message}`, colors.cyan);
}

// Get project root
const projectRoot = path.resolve(__dirname, '..');

// Read package.json to get Electron version
const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
const electronVersion = packageJson.devDependencies.electron.replace('^', '').replace('~', '');

// Detect platform and architecture
const platform = process.platform; // 'darwin', 'win32', 'linux'
const arch = process.arch; // 'x64', 'arm64', 'ia32', etc.

logInfo(`Configuring native rebuild for Electron v${electronVersion} (${platform} ${arch})`);

// Determine Python executable (primarily for Windows/Linux, macOS handled below)
let pythonExecutable = 'python3';

if (platform === 'win32') {
  // On Windows, try 'python' first (Python 3 is typically just 'python')
  try {
    execSync('python --version', { stdio: 'ignore' });
    pythonExecutable = 'python';
  } catch {
    try {
      execSync('python3 --version', { stdio: 'ignore' });
      pythonExecutable = 'python3';
    } catch {
      logError('Python not found. Please install Python 3.x from https://www.python.org/');
      process.exit(1);
    }
  }
} else if (platform === 'darwin') {
  // On macOS, prefer a Homebrew-installed Python with setuptools available.
  // Try recent versions in descending order.
  const homebrewPaths = [
    '/opt/homebrew/opt/python@3.14/bin/python3.14', // Apple Silicon, recent
    '/opt/homebrew/opt/python@3.13/bin/python3.13',
    '/opt/homebrew/opt/python@3.12/bin/python3.12',
    '/usr/local/opt/python@3.14/bin/python3.14',    // Intel, recent
    '/usr/local/opt/python@3.13/bin/python3.13',
    '/usr/local/opt/python@3.12/bin/python3.12',
  ];
  
  let found = false;
  for (const pythonPath of homebrewPaths) {
    if (fs.existsSync(pythonPath)) {
      pythonExecutable = pythonPath;
      found = true;
      break;
    }
  }
  
  if (!found) {
    logWarning('No Homebrew Python found. Using system python3.');
    logWarning('If rebuild fails, try: brew install python@3.13');
  }
}

logInfo(`Using Python: ${pythonExecutable}`);

// Python 3.12+ removed distutils from stdlib. The bundled node-gyp inside
// electron-rebuild still imports it. Install setuptools for whatever Python
// we're using so distutils is available.
logInfo('Ensuring Python setuptools is available...');
try {
  execSync(`"${pythonExecutable}" -m pip install setuptools --quiet --break-system-packages`, {
    cwd: projectRoot,
    stdio: 'pipe'
  });
  logSuccess('Python setuptools confirmed');
} catch {
  // retry without --break-system-packages (older pip or venv)
  try {
    execSync(`"${pythonExecutable}" -m pip install setuptools --quiet`, {
      cwd: projectRoot,
      stdio: 'pipe'
    });
    logSuccess('Python setuptools confirmed');
  } catch {
    logWarning('pip install setuptools failed — distutils may be unavailable');
    logWarning('Try: pip3 install setuptools');
  }
}

// Set environment variables for electron-rebuild
const env = {
  ...process.env,
  npm_config_python: pythonExecutable,
  npm_config_target: electronVersion,
  npm_config_arch: arch,
  npm_config_target_arch: arch,
  npm_config_disturl: 'https://electronjs.org/headers',
  npm_config_runtime: 'electron',
  npm_config_build_from_source: 'true'
};

// Run electron-rebuild (use locally installed binary)
logInfo('Running electron-rebuild...');
try {
  // On Windows, execSync defaults to cmd.exe which can't resolve .bin shims.
  // Use bash if available (Git Bash on GitHub Actions), fallback to .cmd.
  const isWindows = platform === 'win32';
  const binName = isWindows ? 'electron-rebuild.cmd' : 'electron-rebuild';
  const electronRebuildPath = path.join(projectRoot, 'node_modules', '.bin', binName);
  execSync(`"${electronRebuildPath}" -f`, {
    cwd: projectRoot,
    env: env,
    stdio: 'inherit',
    shell: isWindows ? 'bash' : true
  });
  logSuccess('electron-rebuild completed successfully');
} catch (error) {
  logError('electron-rebuild failed');
  process.exit(1);
}

// Copy ToupCam library to the addon build directory
logInfo('Copying ToupCam library to addon build directory...');

let sourceLibPath;
let targetLibName;
let sdkLibPath;

switch (platform) {
  case 'darwin':
    targetLibName = 'libtoupcam.dylib';
    sdkLibPath = path.join(projectRoot, 'sdk', 'toupcam', 'mac', targetLibName);
    break;
  case 'win32':
    targetLibName = 'toupcam.dll';
    sdkLibPath = path.join(projectRoot, 'sdk', 'toupcam', 'win', 'x64', targetLibName);
    break;
  case 'linux':
    targetLibName = 'libtoupcam.so';
    sdkLibPath = path.join(projectRoot, 'sdk', 'toupcam', 'linux', 'x64', targetLibName);
    break;
  default:
    logError(`Unsupported platform: ${platform}`);
    process.exit(1);
}

const addonBuildDir = path.join(projectRoot, 'native', 'toupcam-addon', 'build', 'Release');
const targetLibPath = path.join(addonBuildDir, targetLibName);

// Check if SDK library exists
if (!fs.existsSync(sdkLibPath)) {
  if (process.env.CI) {
    // In CI the dylib is downloaded from the sdk-assets GitHub Release before this
    // script runs. If it's still missing, warn but don't abort — the DMG will be
    // produced without camera support. Fix by uploading to the sdk-assets release.
    logWarning(`ToupCam SDK library not found at: ${sdkLibPath}`);
    logWarning('DMG will be built without ToupCam camera support.');
    logWarning('Upload the dylib to the sdk-assets GitHub Release to fix this.');
    logSuccess('Native module rebuild complete (no ToupCam SDK).');
    process.exit(0);
  }
  logError(`ToupCam SDK library not found at: ${sdkLibPath}`);
  logError('Please ensure the ToupCam SDK is properly installed in the sdk/ directory');
  process.exit(1);
}

// Check if build directory exists
if (!fs.existsSync(addonBuildDir)) {
  logWarning(`Addon build directory not found: ${addonBuildDir}`);
  logWarning('Creating directory...');
  fs.mkdirSync(addonBuildDir, { recursive: true });
}

// Copy library
try {
  fs.copyFileSync(sdkLibPath, targetLibPath);
  logSuccess(`Copied ${targetLibName} to addon build directory`);
} catch (error) {
  logError(`Failed to copy ToupCam library: ${error.message}`);
  process.exit(1);
}

// Verify the library was copied
if (fs.existsSync(targetLibPath)) {
  logSuccess(`Verified ${targetLibName} exists at: ${targetLibPath}`);
} else {
  logError(`Failed to verify ${targetLibName} at: ${targetLibPath}`);
  process.exit(1);
}

logSuccess('Native module rebuild complete!');
logInfo(`Platform: ${platform} ${arch}`);
logInfo(`Electron: v${electronVersion}`);
logInfo(`ToupCam library: ${targetLibName}`);
