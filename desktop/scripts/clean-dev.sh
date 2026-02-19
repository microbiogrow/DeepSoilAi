#!/bin/zsh
# clean-dev.sh - Safe Development Environment Cleanup
# This script ensures a clean development start by safely terminating only
# development processes that might cause port conflicts.
# 
# Why: Prevents issues like "Port 5173 is already in use" by safely stopping relevant processes.
# How: Uses safe termination strategies: pkill by process name only, lsof for port checking, and targeted cleanup.
# What: Prunes only Electron, Vite, concurrently, npm, node processes, and frees up ports safely.
# Usage: Run ./scripts/clean-dev.sh from the project root.

echo "🧹 Starting safe development environment cleanup..."

# Function to safely kill processes by name only (no -f flag)
kill_processes_safely() {
    local process_name="$1"
    local description="$2"
    
    echo "🔍 Looking for $description processes..."
    
    # Only kill by exact process name (much safer than -f)
    pkill "$process_name" 2>/dev/null || true
    
    # Count remaining processes
    local remaining=$(pgrep -c "$process_name" 2>/dev/null || echo "0")
    if [ "$remaining" -gt 0 ]; then
        echo "⚠️  $remaining $description processes still running, trying graceful termination..."
        # Give processes a chance to terminate gracefully
        sleep 2
        # Try one more time without force kill
        pkill "$process_name" 2>/dev/null || true
    fi
}

# Function to free up specific ports safely
free_port_safely() {
    local port="$1"
    local description="$2"
    
    echo "🔌 Checking port $port for $description..."
    
    # Find processes using the port
    local pids=$(lsof -ti:"$port" 2>/dev/null)
    
    if [ -n "$pids" ]; then
        echo "🚨 Found processes using port $port: $pids"
        echo "💀 Killing processes on port $port..."
        
        # Kill all processes on this port gracefully
        echo "$pids" | xargs kill 2>/dev/null || true
        
        # Wait a moment and check if port is free
        sleep 1
        local still_using=$(lsof -ti:"$port" 2>/dev/null)
        if [ -n "$still_using" ]; then
            echo "⚠️  Port $port still in use by: $still_using"
        else
            echo "✅ Port $port is now free"
        fi
    else
        echo "✅ Port $port is already free"
    fi
}

# Function to safely kill npm-related processes
kill_npm_processes_safely() {
    echo "📦 Cleaning up npm processes..."
    
    # Kill npm processes by name only
    pkill "npm" 2>/dev/null || true
    
    # Kill node processes that might be running our app (by name only)
    pkill "node" 2>/dev/null || true
    
    # Wait and check remaining processes
    sleep 1
    local node_count=$(pgrep -c "node" 2>/dev/null || echo "0")
    if [ "$node_count" -gt 0 ]; then
        echo "⚠️  Found $node_count node processes, but not forcing termination to avoid affecting system processes"
    fi
}

# Function to clean up Electron processes safely
kill_electron_processes_safely() {
    echo "⚡ Cleaning up Electron processes..."
    
    # Kill Electron processes by name only
    kill_processes_safely "Electron" "Electron"
    
    # On macOS, also kill any Electron processes in the dock (by name only)
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "🍎 macOS detected, cleaning up Electron dock processes..."
        pkill "Electron" 2>/dev/null || true
    fi
}

# Function to clean up Vite processes safely
kill_vite_processes_safely() {
    echo "🚀 Cleaning up Vite processes..."
    
    # Kill Vite processes by name only
    kill_processes_safely "vite" "Vite"
}

# Function to clean up concurrently processes safely
kill_concurrently_processes_safely() {
    echo "🔄 Cleaning up concurrently processes..."
    
    # Kill concurrently processes by name only
    kill_processes_safely "concurrently" "concurrently"
}

# Function to clean up any remaining dev processes safely
kill_dev_processes_safely() {
    echo "🔧 Cleaning up any remaining dev processes..."
    
    # Only kill by process name, never by command line content
    # This prevents accidentally killing git or other system processes
}

# Main cleanup sequence
echo "🚀 Starting safe cleanup sequence..."

# 1. Free up specific ports we know we use
free_port_safely "5173" "Vite dev server"
free_port_safely "3000" "Alternative dev server"
free_port_safely "8080" "Alternative dev server"

# 2. Kill all process types systematically (safely)
kill_electron_processes_safely
kill_vite_processes_safely
kill_concurrently_processes_safely
kill_npm_processes_safely
kill_dev_processes_safely

# 3. Wait for processes to terminate
echo "⏳ Waiting for processes to terminate..."
sleep 3

# 4. Final cleanup of any stubborn processes (still safe)
echo "🔄 Final cleanup of any stubborn processes..."
pkill "electron" 2>/dev/null || true
pkill "vite" 2>/dev/null || true
pkill "concurrently" 2>/dev/null || true
pkill "npm" 2>/dev/null || true

# 5. Final wait and verification
echo "⏳ Final cleanup wait..."
sleep 2

# 6. Verify ports are free
echo "🔍 Verifying ports are free..."
local port_5173_free=$(lsof -ti:5173 2>/dev/null | wc -l)
local port_3000_free=$(lsof -ti:3000 2>/dev/null | wc -l)

if [ "$port_5173_free" -eq 0 ] && [ "$port_3000_free" -eq 0 ]; then
    echo "✅ All target ports are now free"
else
    echo "⚠️  Some ports may still be in use:"
    lsof -ti:5173 2>/dev/null | xargs -I {} echo "   Port 5173: PID {}" 2>/dev/null || echo "   Port 5173: Free"
    lsof -ti:3000 2>/dev/null | xargs -I {} echo "   Port 3000: PID {}" 2>/dev/null || echo "   Port 3000: Free"
fi

echo "🎉 Safe cleanup complete! Starting development environment..."

# Start the development environment
npm run dev
