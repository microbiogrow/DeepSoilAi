# Development Guide

## Getting Started

### Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (version 18 or higher)
- **npm** or **yarn** package manager
- **Git** for version control
- **Docker** (for containerized development)
- **VS Code** with Dev Containers extension (optional)
- **macOS** (for initial development)

### Development Options

We support two development approaches:

#### **Option 1: Native Development (Recommended for Initial Development)**

```bash
# Simple setup
npm install
npm run dev
```

**Pros:**
- ✅ Faster development cycle
- ✅ Easier debugging of Electron issues
- ✅ Direct access to camera APIs
- ✅ Better performance for image processing
- ✅ Simpler setup

**Cons:**
- ❌ Platform-specific setup
- ❌ Harder to standardize across team

#### **Option 2: Containerized Development (Recommended for Team Development)**

```bash
# Setup with containers
chmod +x scripts/dev-setup.sh
./scripts/dev-setup.sh
```

**Pros:**
- ✅ Consistent environment across team
- ✅ Easier onboarding for new developers
- ✅ Reproducible builds
- ✅ Isolated dependencies

**Cons:**
- ❌ More complex setup
- ❌ Potential performance overhead
- ❌ GUI challenges in containers

### Installation

#### **Native Development Setup**

1. **Clone the repository**
   ```bash
   git clone [repository-url]
   cd DeepSoilAI-Desktop
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

#### **Containerized Development Setup**

1. **Clone the repository**
   ```bash
   git clone [repository-url]
   cd DeepSoilAI-Desktop
   ```

2. **Run setup script**
   ```bash
   chmod +x scripts/dev-setup.sh
   ./scripts/dev-setup.sh
   ```

3. **Start development with services**
   ```bash
   # Start all services
   docker-compose -f docker-compose.dev.yml up -d
   
   # Start development server
   npm run dev
   ```

#### **VS Code Dev Containers**

1. **Install Dev Containers extension**
   - Open VS Code
   - Install "Dev Containers" extension

2. **Open in container**
   - Open the project in VS Code
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
   - Select "Dev Containers: Reopen in Container"

3. **Development environment is ready**
   - All dependencies are installed
   - Development services are available
   - Extensions are configured

### Development Commands

#### **Native Development**
```bash
# Start development server
npm run dev

# Build for production
npm run build:mac
npm run build:win
npm run build:all

# Testing
npm test
npm run test:watch
npm run test:coverage

# Code quality
npm run lint
npm run lint:fix
npm run format
npm run type-check
```

#### **Containerized Development**
```bash
# Start all services
docker-compose -f docker-compose.dev.yml up -d

# Start development server in container
docker-compose -f docker-compose.dev.yml up dev-tools

# View logs
docker-compose -f docker-compose.dev.yml logs -f

# Stop services
docker-compose -f docker-compose.dev.yml down

# Rebuild containers
docker-compose -f docker-compose.dev.yml build --no-cache
```

### Development Services

When using containerized development, the following services are available:

#### **Database (PostgreSQL)**
- **URL**: `localhost:5432`
- **Database**: `deepsoilai_dev`
- **Username**: `dev`
- **Password**: `dev123`

#### **Redis (Caching)**
- **URL**: `localhost:6379`
- **Purpose**: Session management, caching

#### **Mock API Server**
- **URL**: `http://localhost:8000`
- **Purpose**: Development API endpoints

#### **Storage (MinIO)**
- **URL**: `http://localhost:9000`
- **Console**: `http://localhost:9001`
- **Access Key**: `minioadmin`
- **Secret Key**: `minioadmin123`

### Environment Configuration

#### **Environment Variables**
Create a `.env` file in the root directory:

```env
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
```

#### **Development Scripts**

```bash
# Quick setup (native)
npm run setup:dev

# Quick setup (containerized)
./scripts/dev-setup.sh

# Start services only
docker-compose -f docker-compose.dev.yml up -d

# Stop services
docker-compose -f docker-compose.dev.yml down

# Reset development environment
npm run reset:dev
```

## Project Structure

```
DeepSoilAI-Desktop/
├── .devcontainer/           # VS Code Dev Container configuration
│   └── devcontainer.json
├── scripts/                 # Development scripts
│   └── dev-setup.sh
├── mock-api/               # Mock API server for development
│   ├── package.json
│   └── index.js
├── docker-compose.dev.yml  # Development services
├── src/                    # Application source code
├── docs/                   # Documentation
└── tests/                  # Test files
```

## Development Workflow

### **Phase 1: Native Development (Weeks 1-4)**

1. **Start with native development**
   ```bash
   npm install
   npm run dev
   ```

2. **Focus on core functionality**
   - Camera integration
   - Basic UI components
   - Database setup
   - File system operations

3. **Test frequently**
   ```bash
   npm test
   npm run lint
   ```

### **Phase 2: Add Containerization (Weeks 5-8)**

1. **Add development services**
   ```bash
   docker-compose -f docker-compose.dev.yml up -d
   ```

2. **Integrate with services**
   - Database operations
   - API integration
   - File storage

3. **Set up CI/CD**
   - GitHub Actions
   - Automated testing
   - Build pipelines

### **Phase 3: Team Standardization (Weeks 9-12)**

1. **Standardize development environment**
   - Dev Containers for all developers
   - Consistent tooling
   - Automated setup

2. **Cross-platform testing**
   - Windows compatibility
   - Linux testing
   - Automated builds

## Debugging

### **Native Development Debugging**

#### **Electron Debugging**
- Use DevTools for renderer process debugging
- Use console.log for main process debugging
- Check the main process logs in terminal

#### **React Debugging**
- Use React DevTools extension
- Use browser DevTools for renderer debugging
- Check component state and props

### **Containerized Development Debugging**

#### **Container Debugging**
```bash
# View container logs
docker-compose -f docker-compose.dev.yml logs -f dev-tools

# Access container shell
docker-compose -f docker-compose.dev.yml exec dev-tools sh

# Check service health
docker-compose -f docker-compose.dev.yml ps
```

#### **Service Debugging**
```bash
# Database debugging
docker-compose -f docker-compose.dev.yml exec database psql -U dev -d deepsoilai_dev

# Redis debugging
docker-compose -f docker-compose.dev.yml exec redis redis-cli

# API debugging
docker-compose -f docker-compose.dev.yml logs -f api-mock
```

## Performance Optimization

### **Native Development**
- Direct access to system resources
- Better performance for image processing
- Faster file system operations
- Lower memory overhead

### **Containerized Development**
- Resource isolation
- Consistent performance across environments
- Easy scaling of services
- Better resource management

### Safe start and performance monitoring (recommended during camera work)

Use this flow to prevent runaway CPU/memory when developing camera preview.

1. Prepare
   - Close heavy apps; plug in power.
   - Open Activity Monitor (CPU and Memory tabs). Set View → Update Frequency → Very Often.

2. Start clean
   ```bash
   # Make script executable once
   chmod +x scripts/clean-dev.sh

   # Kill stale Electron/Vite processes and start dev
   ./scripts/clean-dev.sh
   ```

3. Connect and open preview
   - In Settings, connect the camera.
   - Navigate to the Camera page; preview should auto-start.

4. Recommended dev preview settings (safer defaults)
   - Resolution: 960×720
   - Frame rate: ~5 FPS (minFrameInterval ≈ 200 ms)
   - Where to change: `src/renderer/pages/Camera.tsx` inside the preview setup (e.g., `setupToupCamSDKStream`). Look for preview width/height and `minFrameInterval` constants and lower them during development to reduce load.

5. What to watch
   - CPU: Electron + renderer should stabilize well below 40–50% combined under idle preview.
   - Memory: Should plateau (no continuous climb). Check Memory Pressure graph stays green.
   - Logs: Frame render messages should appear at a steady cadence (not spamming every few ms).

6. If usage spikes or climbs continuously
   - Stop preview in-app or disconnect the camera.
   - Quit Electron (Cmd+Q).
   - Lower preview resolution again (e.g., 800×600) and/or increase `minFrameInterval` (e.g., 250–333 ms).
   - Restart using `./scripts/clean-dev.sh`.

## Security Considerations

### **Native Development**
- Direct access to system APIs
- Camera and file system permissions
- Network access controls
- Data encryption

### **Containerized Development**
- Container isolation
- Network security
- Volume permissions
- Service authentication

## Troubleshooting

### **Common Issues**

#### **Native Development Issues**
```bash
# Clear cache
npm run clean
rm -rf node_modules
npm install

# Reset Electron
rm -rf ~/.electron
npm run dev

# Check permissions
chmod +x scripts/dev-setup.sh
```

#### **Containerized Development Issues**
```bash
# Rebuild containers
docker-compose -f docker-compose.dev.yml build --no-cache

# Reset volumes
docker-compose -f docker-compose.dev.yml down -v
docker-compose -f docker-compose.dev.yml up -d

# Check service health
docker-compose -f docker-compose.dev.yml ps
```

#### **Camera Issues**
- Check camera permissions
- Verify camera drivers
- Test with different camera types
- Check platform-specific requirements

#### **Database Issues**
- Check connection settings
- Verify database is running
- Check port conflicts
- Reset database if needed

### **Getting Help**
- Check the documentation
- Search existing issues
- Create a detailed bug report
- Contact the development team

## Best Practices

### **Development Workflow**
1. **Start with native development** for initial prototyping
2. **Add containerization** once core features are stable
3. **Use Dev Containers** for team standardization
4. **Test frequently** on both native and containerized environments

### **Code Quality**
- Follow TypeScript best practices
- Use proper error handling
- Write comprehensive tests
- Maintain documentation

### **Performance**
- Monitor resource usage
- Optimize image processing
- Use efficient database queries
- Implement proper caching

### **Security**
- Validate all inputs
- Handle errors securely
- Implement proper permissions
- Use secure communication

## Conclusion

The hybrid approach provides the best of both worlds:
- **Native development** for rapid prototyping and debugging
- **Containerized development** for team consistency and deployment

Start with native development to get the core functionality working, then add containerization for team standardization and deployment automation. 