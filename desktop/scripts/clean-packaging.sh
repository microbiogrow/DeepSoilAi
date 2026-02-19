#!/bin/bash

# Clean up temporary files and directories
rm -rf release/mac
rm -rf release/*.dmg
rm -rf release/*.blockmap

# Clean electron-builder cache
rm -rf ~/Library/Caches/electron-builder
rm -rf ./.electron-builder

# Clean temporary system folders that might be locked
find /private/var/folders -name "t-*" -type d 2>/dev/null | grep -v "t-bQ9Stk" | xargs rm -rf 2>/dev/null || true

# Kill any stray hdiutil processes
pgrep -f hdiutil && pkill -f hdiutil || true

# Wait a moment to ensure processes are terminated
sleep 2

echo "Cleanup completed, ready for packaging"
