#!/bin/zsh
# kill-all.sh - Safely Kill All Development Processes
# This script kills all development-related processes without starting anything new.
# Useful when you just want to clean up without starting the dev environment.
# 
# Usage: Run ./scripts/kill-all.sh from the project root.

echo "💀 Safely killing all development processes..."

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
        echo "⚠️  $remaining $description processes still running, using force kill..."
        pkill -9 "$process_name" 2>/dev/null || true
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
        
        # Kill all processes on this port
        echo "$pids" | xargs kill -9 2>/dev/null || true
        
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

# Main cleanup sequence
echo "🚀 Starting safe cleanup sequence..."

# 1. Free up specific ports we know we use
free_port_safely "5173" "Vite dev server"
free_port_safely "3000" "Alternative dev server"
free_port_safely "8080" "Alternative dev server"

# 2. Kill all process types systematically (safely)
echo "⚡ Cleaning up Electron processes..."
kill_processes_safely "Electron" "Electron"

echo "🚀 Cleaning up Vite processes..."
kill_processes_safely "vite" "Vite"

echo "🔄 Cleaning up concurrently processes..."
kill_processes_safely "concurrently" "concurrently"

echo "📦 Cleaning up npm processes..."
pkill "npm" 2>/dev/null || true
pkill "node" 2>/dev/null || true

echo "🔧 Cleaning up any remaining dev processes..."
# Only kill by process name, never by command line content
# This prevents accidentally killing git or other system processes

# 3. Wait for processes to terminate
echo "⏳ Waiting for processes to terminate..."
sleep 3

# 4. Force kill any stubborn processes (still safe)
echo "💀 Force killing any stubborn processes..."
pkill -9 "electron" 2>/dev/null || true
pkill -9 "vite" 2>/dev/null || true
pkill -9 "concurrently" 2>/dev/null || true
pkill -9 "npm" 2>/dev/null || true
pkill -9 "node" 2>/dev/null || true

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

echo "🎉 Safe cleanup complete!"
