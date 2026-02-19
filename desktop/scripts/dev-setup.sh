#!/bin/bash

# DeepSoilAI Desktop Development Setup Script
# This script sets up the development environment for both native and containerized development

set -e

echo "🚀 Setting up DeepSoilAI Desktop Development Environment"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is installed
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        print_error "Docker is not running. Please start Docker first."
        exit 1
    fi
    
    print_success "Docker is available"
}

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    
    print_success "Node.js $(node --version) is available"
}

# Install dependencies
install_dependencies() {
    print_status "Installing npm dependencies..."
    npm install
    
    if [ $? -eq 0 ]; then
        print_success "Dependencies installed successfully"
    else
        print_error "Failed to install dependencies"
        exit 1
    fi
}

# Setup development environment
setup_dev_env() {
    print_status "Setting up development environment..."
    
    # Create necessary directories
    mkdir -p .devcontainer/cache
    mkdir -p mock-api
    mkdir -p scripts
    
    # Create .env file if it doesn't exist
    if [ ! -f .env ]; then
        cat > .env << EOF
# Development Environment Variables
NODE_ENV=development
ELECTRON_IS_DEV=true

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=deepsoilai_dev
DB_USER=dev
DB_PASSWORD=dev123

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379

# API Configuration
API_URL=http://localhost:8000

# Storage Configuration
STORAGE_URL=http://localhost:9000
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=minioadmin123
EOF
        print_success "Created .env file"
    fi
    
    # Create mock API package.json if it doesn't exist
    if [ ! -f mock-api/package.json ]; then
        cat > mock-api/package.json << EOF
{
  "name": "deepsoilai-mock-api",
  "version": "1.0.0",
  "description": "Mock API server for DeepSoilAI Desktop development",
  "main": "index.js",
  "scripts": {
    "dev": "node index.js",
    "start": "node index.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  }
}
EOF
        print_success "Created mock API package.json"
    fi
}

# Start development services
start_dev_services() {
    print_status "Starting development services..."
    
    if [ -f docker-compose.dev.yml ]; then
        docker-compose -f docker-compose.dev.yml up -d
        
        if [ $? -eq 0 ]; then
            print_success "Development services started"
            print_status "Services available at:"
            echo "  - Database: localhost:5432"
            echo "  - Redis: localhost:6379"
            echo "  - Mock API: localhost:8000"
            echo "  - Storage: localhost:9000 (console: localhost:9001)"
        else
            print_error "Failed to start development services"
            exit 1
        fi
    else
        print_warning "docker-compose.dev.yml not found, skipping service startup"
    fi
}

# Start development server
start_dev_server() {
    print_status "Starting development server..."
    
    # Check if services are ready
    if [ -f docker-compose.dev.yml ]; then
        print_status "Waiting for services to be ready..."
        sleep 10
    fi
    
    npm run dev
}

# Main function
main() {
    echo "=========================================="
    echo "DeepSoilAI Desktop Development Setup"
    echo "=========================================="
    
    # Check prerequisites
    check_node
    check_docker
    
    # Setup environment
    setup_dev_env
    
    # Install dependencies
    install_dependencies
    
    # Start services
    start_dev_services
    
    print_success "Development environment setup complete!"
    echo ""
    echo "Next steps:"
    echo "1. Run: npm run dev"
    echo "2. Open: http://localhost:3000"
    echo "3. Check services: docker-compose -f docker-compose.dev.yml ps"
    echo ""
    echo "For containerized development:"
    echo "1. Open in VS Code with Dev Containers extension"
    echo "2. Or run: docker-compose -f docker-compose.dev.yml up dev-tools"
}

# Run main function
main "$@" 