# DeepSoilAI-Desktop

A cross-platform desktop application for soil sample analysis using microscope imaging and AI-powered organism detection.

## Overview

DeepSoilAI-Desktop is a specialized desktop application designed for soil scientists, agricultural researchers, and environmental analysts. The application connects to microscope cameras to capture high-resolution images and videos of soil samples, enabling detailed analysis of soil microbiology including bacteria counting and fungi measurement.

## Key Features

### Core Functionality
- **🔬 Professional Microscope Integration**: Direct SDK integration with OMAX USB 3.0 microscope cameras
- **📹 Live Video Streaming**: Real-time 10 FPS display at 3328×2548 resolution (8.5 megapixels)
- **🎛️ Advanced Camera Controls**: Professional exposure, gain, and image quality settings
- **📊 Sample Management**: Create and organize soil samples with GPS coordinates and metadata
- **🎞️ Slide & Frame System**: Organize samples into slides with up to 25 frames per slide
- **🔍 Multi-Depth Imaging**: Capture images at different focal depths for comprehensive analysis
- **💾 Media Management**: Store and organize captured images and videos with proper scaling
- **🔄 Account Integration**: Sync with web and mobile platforms for unified experience

### Advanced Features
- **🎯 Zero External Dependencies**: No ToupLite or additional software required
- **⚡ High Performance**: Thread-safe native addon with sub-100ms latency
- **🔒 Secure Integration**: Direct hardware access without security warnings
- **🛠️ Microscope Calibration**: Tools for proper microscope setup and calibration
- **📸 Real-time Capture**: Live viewing and instant image capture capabilities
- **🤖 Automated Workflow**: Streamlined process for creating samples, slides, and frames
- **🚀 Future-Ready**: Architecture designed for future automated slide movement systems

## 🎯 Current Status: CAMERA FEED WORKING

**Major Milestone Achieved**: Camera feed is now fully functional with live streaming from ToupCam hardware.

### ✅ Core Functionality Verified
- **Live Camera Feed**: ToupCam SDK integration working perfectly
- **Frame Processing**: 8.5MP → optimized preview rendering  
- **IPC Communication**: Frontend ↔ Backend frame callback registration
- **Hardware Support**: 3328x2548 pixel capture at 25MB per frame

### 🛡️ Robustness Features
- **Connection Health Monitoring**: Real-time frame reception tracking
- **Automatic Recovery**: Reliable callback registration on preview activation
- **Error Prevention**: Enhanced validation and status verification
- **Performance Monitoring**: Frame rate and connection stability indicators

This application features a **groundbreaking professional microscope camera integration**:

### Technical Achievements
- **Direct SDK Integration**: Native C++ addon using ToupCam SDK
- **Thread-Safe Architecture**: Robust streaming without crashes or memory leaks
- **Professional Quality**: Full 8.5 megapixel capture capability
- **Real-Time Performance**: Live video at 10 FPS with optimized frame transfer
- **Cross-Process Security**: Secure IPC communication between main and renderer processes

### Supported Hardware
- **OMAX Microscope Cameras** (USB 3.0) - Primary target
- **ToupCam SDK Compatible Devices** - Any camera supported by ToupTek SDK
- **Professional Microscopy Equipment** - Laboratory-grade image quality

### Performance Specifications
- **Resolution**: 3328×2548 pixels (8.5 megapixels)
- **Frame Rate**: Continuous capture, 10 FPS display
- **Latency**: <100ms end-to-end
- **Memory Usage**: <125MB for frame buffering
- **Frame Size**: ~24.8MB per uncompressed frame

📖 **For detailed technical information**, see:
- [Camera Integration Documentation](./CAMERA_INTEGRATION_DOCUMENTATION.md)
- [Technical Decision Log](./TECHNICAL_DECISION_LOG.md)

## Technical Architecture

### Cross-Platform Support

**Status:** Multi-platform build configuration complete (February 15, 2026)

| Platform | Status | Installer Type | Architecture |
|----------|--------|----------------|--------------|
| **macOS** | ✅ Production Ready | DMG | x64, arm64 |
| **Windows** | 🟡 Ready for Build | NSIS (.exe) | x64 |
| **Linux** | 🟡 Ready for Build | AppImage | x64 |

- **Framework**: Electron 45.6.1 (Node 24) with React/TypeScript
- **Camera Integration**: Native C++ addon (ToupCam SDK) with platform-specific compilation
- **Build System**: electron-builder 26 with multi-platform configuration
- **Secrets**: OS-encrypted store via Electron `safeStorage` (no `keytar`)
- **Updates**: electron-updater against the public `DeepSoilAI-ProLab-Releases` repo
- **Current Development**: macOS (complete and tested)
- **Next Steps**: Windows and Linux compilation on target hardware

📖 **For build instructions**, see [WINDOWS_LINUX_BUILD_SETUP.md](./WINDOWS_LINUX_BUILD_SETUP.md)

### Data Structure
```
Sample (GPS location, collection date, sample type)
├── Slide 1 (prepared sample material)
│   ├── Frame 1 (400X magnification)
│   │   ├── Image 1 (focal depth 1)
│   │   ├── Image 2 (focal depth 2)
│   │   └── Video 1 (depth scan)
│   ├── Frame 2
│   └── ... (up to 25 frames)
├── Slide 2
└── ...
```

### Integration Points
- **Web Platform**: Sample data sync and AI analysis results
- **Mobile App**: Field data collection and sample tracking
- **Cloud Storage**: Media backup and analysis processing
- **AI Services**: Bacteria counting and fungi measurement

## Development Roadmap

### Phase 1: Foundation ✅ **COMPLETED**
- [x] Project setup and development environment
- [x] Basic UI framework and navigation
- [x] **Camera integration and real-time viewing** ⭐
- [x] Sample and slide creation system
- [x] Basic media capture and storage

### Phase 2: Core Features (Weeks 5-8)
- [ ] Frame management system
- [ ] Multi-depth image capture
- [ ] Microscope calibration tools
- [ ] Account integration and sync
- [ ] Media organization and metadata

### Phase 3: Advanced Features (Weeks 9-12)
- [ ] Automated workflow optimization
- [ ] Advanced camera controls
- [ ] Export and sharing capabilities
- [ ] Performance optimization
- [ ] Cross-platform testing

### Phase 4: Future-Ready (Weeks 13-16)
- [ ] Automated slide movement preparation
- [ ] Advanced analysis integration
- [ ] Plugin system for extensibility
- [ ] Comprehensive testing and documentation

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Git
- macOS 10.15+ (for initial development)

### Installation
```bash
# Clone the repository
git clone [repository-url]
cd DeepSoilAI-Desktop

# Install dependencies
npm install

# Start development server
npm run dev
```

### Auth Setup (Supabase)
- Copy [.env.example](.env.example) to `.env.local` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Restart the dev server so `import.meta.env` picks up the variables.
- In Supabase Auth settings, add a redirect for the desktop deep link: `deepsoilai://auth-callback`.
- Optional: set `VITE_API_BASE_URL` for renderer fetches; defaults to `http://localhost:8800/api/v1` in Monitoring.
- For the Electron main process, provide `API_BASE` via your shell when starting dev (e.g., `API_BASE=http://localhost:8800/api/v1 npm run dev`).

### API Docs (Swagger)
- Serve local API docs with `npm run docs:serve` and open http://localhost:8808.
- The UI reads the combined spec from [docs/sync.openapi.bundle.yaml](docs/sync.openapi.bundle.yaml).

### Building for Production

**macOS (Ready):**
```bash
npm run build:mac
# Output: release/DeepSoilAI-Desktop-[version].dmg
```

**Windows (Requires Windows machine):**
```bash
npm run build:win
# Output: release/DeepSoilAI-Desktop-Setup-[version].exe
# Must be run on Windows due to native camera addon compilation
```

**Linux (Requires Linux machine):**
```bash
npm run build:linux
# Output: release/DeepSoilAI-Desktop-[version].AppImage
# Must be run on Linux due to native camera addon compilation
```

**All Platforms (when available):**
```bash
npm run build:all
# Builds Mac + Windows + Linux (each on respective platform)
```

⚠️ **Note**: Windows and Linux builds require native compilation on their respective platforms due to the custom ToupCam camera C++ addon. See [WINDOWS_LINUX_BUILD_SETUP.md](./WINDOWS_LINUX_BUILD_SETUP.md) for detailed instructions.

## Project Structure

```
DeepSoilAI-Desktop/
├── src/
│   ├── main/                 # Electron main process
│   ├── renderer/             # React application
│   ├── shared/               # Shared utilities and types
│   └── assets/               # Static assets
├── electron/                 # Electron configuration
├── docs/                     # Documentation
├── scripts/                  # Build and deployment scripts
└── tests/                    # Test files
```

## Contributing

Please read our [Contributing Guidelines](CONTRIBUTING.md) before submitting pull requests.

## License

[License information to be added]

## Support

For support and questions, please refer to our [Documentation](docs/) or contact the development team. 