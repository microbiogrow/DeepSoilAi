#!/usr/bin/env node

const { spawnSync } = require('child_process');

const enable = process.env.ENABLE_EB_POSTINSTALL === '1';
if (!enable) {
  console.log('🔧 Skipping electron-builder postinstall (set ENABLE_EB_POSTINSTALL=1 to enable).');
  process.exit(0);
}

console.log('🔧 Running electron-builder install-app-deps...');
const result = spawnSync('npx', ['--yes', 'electron-builder', 'install-app-deps'], {
  stdio: 'inherit',
});
process.exit(result.status || 0);
