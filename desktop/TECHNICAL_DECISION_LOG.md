# Technical Decision Log - DeepSoil AI Camera Integration

## 📋 Overview

This document maintains a chronological record of all major technical decisions made during the OMAX microscope camera integration project. Each decision includes context, alternatives considered, rationale, and outcomes.

---

## 🎯 Decision Record Format

For each decision:
- **Date**: When the decision was made
- **Context**: What situation prompted this decision
- **Problem**: What specific problem we were solving
- **Alternatives**: What other options were considered
- **Decision**: What we chose to do
- **Rationale**: Why we made this choice
- **Outcome**: How it worked out
- **Status**: Current status (Active, Superseded, Deprecated)

---

## 📊 Decision Records

### DR-001: Camera Access Strategy
**Date**: Initial development phase  
**Context**: Need to access OMAX microscope camera from Electron application  
**Problem**: OMAX camera is not UVC-compatible, cannot use standard web APIs  

**Alternatives Considered**:
1. Web API (`navigator.mediaDevices.getUserMedia()`)
2. OpenCV integration 
3. FFmpeg capture
4. Screen capture from ToupLite application
5. Direct SDK integration via native addon

**Decision**: Direct SDK integration via Node.js native addon  

**Rationale**:
- Web APIs failed due to non-UVC camera
**Outcome**: ✅ Successfully achieved professional-grade camera integration  
**Status**: Active

---
### DR-002: Native Addon vs External Process
**Date**: Mid-development phase  
**Context**: Deciding how to integrate ToupCam SDK with Electron  
**Problem**: Need secure, performant way to access C++ SDK from JavaScript  

**Alternatives Considered**:
1. Node.js native addon (chosen)
2. Separate native process with IPC
3. Child process execution
4. WebAssembly compilation
5. HTTP server bridge

**Decision**: Node.js native addon using NAN (Native Abstractions for Node.js)  

- **Simplicity**: Single deployment unit, no external dependencies
- **Electron Integration**: Native addons are well-supported in Electron
- **Resource Management**: Better control over SDK lifecycle

**Status**: Active

---

### DR-003: Thread Safety Architecture
**Date**: After initial segmentation faults  
**Context**: SDK callbacks were causing crashes when calling V8 functions  
**Problem**: ToupCam SDK callbacks run on vendor's internal thread, V8 is single-threaded  

**Alternatives Considered**:
1. Direct V8 calls from SDK thread (crashed)
2. `uv_async_t` with frame queue (chosen)
3. Polling-based approach
4. Separate worker thread with message passing

**Rationale**:
- **Thread Safety**: `uv_async_t` is designed for cross-thread communication in Node.js
- **Performance**: Non-blocking, allows continuous frame capture
- **V8 Compatibility**: All V8 operations happen on Node.js main thread
- **Frame Dropping**: Built-in overflow handling prevents memory issues

**Technical Implementation**:
```cpp
// Thread-safe pattern we adopted
static void __stdcall EventCallback(unsigned nEvent, void* pCallbackCtx) {
    // SDK thread - only C++ operations
    FrameData frame;
    // ... copy frame data ...
    
    std::lock_guard<std::mutex> lock(queue_mutex);
    frame_queue.push(frame);
    uv_async_send(&async_handle);  // Signal main thread
    // Node.js main thread - safe for V8 operations
    Nan::HandleScope scope;
    // ... process frame and call JavaScript ...
}
```
 
### DR-013: Restore Rich Gallery Inside Grid Browser
**Date**: 2026-01-31  
**Context**: Users preferred the previous gallery cards with thumbnail + metadata and inline organism/microscope panels. We removed the top-level Media tab but needed to preserve this experience within the Samples → Slides workflow.  
**Problem**: The EnhancedGridModal gallery lacked the richer per-media details found in the legacy Media page, causing friction when browsing slide media.

**Alternatives Considered**:
1. Keep a standalone Media page (contradicts simplified nav).  
2. Create a separate Slide Gallery page (adds route complexity).  
3. Integrate rich panels into EnhancedGridModal cards (chosen).

**Decision**: Embed `OrganismAnnotationsPanel` and `MicroscopeSettingsPanel` into expandable sections on each gallery card inside `EnhancedGridModal`.

**Rationale**:
- Consolidates browsing and frame mapping in one place.  
- Preserves grid overview with gallery-first UX.  
- Reuses existing panels and preload APIs (`getOrganismsForMedia`, `getMicroscopeSettingsForMedia`).

**Implementation**:
- Added a Details toggle per card and rendered both panels with `mediaId`.  
- Kept organisms badges visible at a glance; panels support inline edit/save.

**Outcome**: ✅ Restored the richer gallery experience within the slide grid browser while maintaining simplified navigation.  
**Status**: Active

**Outcome**: ✅ Eliminated all crashes, stable streaming for hours  
**Status**: Active

---

### DR-004: Frame Data Transfer Method
**Date**: During IPC implementation  
**Context**: Need to transfer 24.8MB frame data from main process to renderer  
**Problem**: Large binary data transfer across Electron IPC boundary  

**Alternatives Considered**:
1. Base64 encoding via IPC (chosen)
2. Shared memory
3. File system temporary files
4. HTTP streaming server
5. MessageChannel with Transferable objects

**Decision**: Base64 encoding with IPC polling  

**Rationale**:
- **IPC Compatibility**: Electron IPC handles Base64 strings efficiently
- **Simplicity**: No external dependencies or complex protocols
- **Security**: No temporary files or network exposure
- **Debugging**: Base64 data is inspectable and debuggable
- **Reliability**: String data is reliably transferred across process boundaries

**Performance Analysis**:
- Base64 encoding: ~33% size increase (24.8MB → 33.1MB)
- Transfer time: <50ms for full frame
- Memory overhead: Acceptable for 10 FPS display rate

**Outcome**: ✅ Reliable frame transfer with good performance  
**Status**: Active

---

### DR-005: Video Display Technology
**Date**: Frontend implementation phase  
**Context**: Need to display live video stream in web browser context  
**Problem**: No standard video element works with raw frame data  

**Alternatives Considered**:
1. HTML5 `<video>` element with blob URLs
2. HTML5 `<canvas>` with ImageData (chosen)
3. WebGL textures
4. SVG with base64 images
5. CSS background images

**Decision**: HTML5 Canvas with ImageData rendering  

**Rationale**:
- **Raw Data Control**: Canvas allows direct pixel manipulation
- **Color Conversion**: Easy to implement BGR→RGB conversion
- **Performance**: `putImageData()` is optimized for pixel arrays
- **Flexibility**: Future image processing capabilities (annotations, overlays)
- **Frame Rate Control**: Precise timing control over display updates

**Technical Implementation**:
```javascript
// Efficient canvas rendering approach
const imageData = new ImageData(
    new Uint8ClampedArray(width * height * 4), 
    width, 
    height
);

// BGR to RGB conversion
for (let i = 0; i < bytes.length; i += 3) {
    const rgbaIndex = (i / 3) * 4;
    imageData.data[rgbaIndex] = bytes[i + 2];     // R
    imageData.data[rgbaIndex + 1] = bytes[i + 1]; // G  
    imageData.data[rgbaIndex + 2] = bytes[i];     // B
    imageData.data[rgbaIndex + 3] = 255;          // A
}

ctx.putImageData(imageData, 0, 0);
```

**Outcome**: ✅ Smooth 10 FPS display with correct colors  
**Status**: Active

---

### DR-006: Frame Rate Strategy
**Date**: Performance optimization phase  
**Context**: Need to balance responsiveness with system performance  
**Problem**: SDK captures continuously, but UI doesn't need every frame  

**Alternatives Considered**:
1. Display every frame (would overwhelm UI)
2. Fixed 30 FPS display rate
3. Fixed 10 FPS display rate (chosen)
4. Adaptive frame rate based on performance
5. On-demand frame requests

**Decision**: 10 FPS display with latest frame strategy  

**Rationale**:
- **UI Responsiveness**: 10 FPS appears smooth for microscopy
- **Performance**: Doesn't overwhelm renderer process
- **Latest Frame Strategy**: Always show most recent data, skip intermediate frames
- **Consistent Experience**: Predictable performance across different hardware

**Implementation Details**:
- SDK captures at maximum rate (continuous)
- Main process stores only latest frame
- Renderer polls every 100ms (10 FPS)
- Intermediate frames are automatically dropped

**Outcome**: ✅ Smooth user experience with efficient resource usage  
**Status**: Active

---

### DR-007: Memory Management Strategy
**Date**: After observing memory usage patterns  
**Context**: High-resolution frames (24.8MB each) could cause memory issues  
**Problem**: Need to prevent memory leaks and control resource usage  

**Alternatives Considered**:
1. Unlimited frame queue (could cause OOM)
2. Fixed 5-frame queue with dropping (chosen)
3. Dynamic queue size based on available memory
4. Frame compression before queuing
5. Immediate processing without queuing

**Decision**: Fixed 5-frame queue with overflow dropping  

**Rationale**:
- **Memory Bounded**: Maximum 125MB for frame queue (5 × 25MB)
- **Simple Logic**: Easy to understand and debug
- **Overflow Handling**: Graceful degradation under high load
- **Latest Data Priority**: Always prioritize newest frames

**Technical Implementation**:
```cpp
std::lock_guard<std::mutex> lock(queue_mutex);
if (frame_queue.size() < 5) {
    frame_queue.push(frame);
    uv_async_send(&async_handle);
} else {
    // Drop frame - queue is full
    std::cerr << "⚠️ Frame queue full, dropping frame." << std::endl;
}
```

**Outcome**: ✅ Stable memory usage, no memory leaks observed  
**Status**: Active

---

### DR-008: Build System Configuration
**Date**: During native addon setup  
**Context**: Need reliable cross-platform build for native addon  
**Problem**: Complex dependencies (NAN, ToupCam SDK, platform-specific settings)  

**Alternatives Considered**:
1. `node-gyp` with `binding.gyp` (chosen)
2. CMake with custom build scripts
3. Premake5 configuration
4. Direct Makefile approach
5. Webpack native compilation

**Decision**: `node-gyp` with comprehensive `binding.gyp`  

**Rationale**:
- **Electron Standard**: `node-gyp` is the standard for Electron native addons
- **NAN Integration**: Seamless integration with NAN headers
- **Platform Support**: Built-in support for macOS/Windows/Linux
- **Dependency Management**: Handles library linking and rpath configuration
- **Community Support**: Well-documented with extensive examples

**Key Configuration Elements**:
```json
{
  "libraries": [
    "<(module_root_dir)/../../sdk/toupcam/mac/libtoupcam.dylib",
    "-Wl,-rpath,@loader_path"  // Critical for runtime library discovery
  ],
  "xcode_settings": {
    "MACOSX_DEPLOYMENT_TARGET": "11.0"  // Ensures compatibility
  }
}
```

**Outcome**: ✅ Reliable builds across development machines  
**Status**: Active

---

### DR-009: Error Handling Strategy
**Date**: During integration testing  
**Context**: Need robust error handling for hardware/SDK failures  
**Problem**: Camera disconnection, SDK errors, and system issues must be handled gracefully  

**Alternatives Considered**:
1. Minimal error handling (let crashes happen)
2. Try-catch with user notifications (chosen)
3. Automatic retry mechanisms
4. Fallback to mock camera
5. Complete application restart on errors

**Decision**: Comprehensive try-catch with user-friendly error messages  

**Rationale**:
- **User Experience**: Clear error messages help users understand issues
- **Debugging**: Detailed console logs help developers diagnose problems
- **Graceful Degradation**: App continues functioning even if camera fails
- **Recovery Support**: Users can retry operations without restarting

**Implementation Examples**:
```typescript
// Graceful error handling pattern
async startCameraPreview(): Promise<boolean> {
    try {
        if (!this.nativeCamera) {
            throw new Error('Camera not connected');
        }
        
        await this.nativeCamera.startStream(/*...*/);
        this.state.isPreviewActive = true;
        return true;
        
    } catch (error) {
        console.error('❌ Failed to start camera preview:', error);
        this.state.isPreviewActive = false;
        throw error; // Re-throw for UI handling
    }
}
```

**Outcome**: ✅ Stable application with helpful error messages  
**Status**: Active

---

### DR-011: Secondary Storage Location
**Date**: August 15, 2025
**Context**: Users requested the ability to save media to an external drive or a secondary location for backup purposes. The primary storage location is fixed to the user's application support directory to prevent accidental modification of application data.
**Problem**: The application only supported a single, primary storage location, which made it difficult for users to manage their data and create backups.

**Alternatives Considered**:
1.  **Symbolic Links:** Users could manually create symbolic links to other locations. This was deemed too complex for non-technical users.
2.  **Export Feature:** An export feature already exists, but it's a manual process and doesn't provide real-time backup.
3.  **Cloud Sync:** A cloud sync feature is planned, but it's not yet implemented and doesn't address the need for local backups.
4.  **Secondary Storage Location:** Add a new setting to allow users to specify a secondary storage location. This was the chosen solution.

**Decision**: Add a new, optional setting for a secondary storage location. When configured, the application will save a copy of all captured media to this location in real-time. The primary storage location is no longer user-configurable.

**Rationale**:
-   **User-Friendly:** Provides a simple and intuitive way for users to create backups.
-   **Real-time:** Backups are created automatically in real-time, without any user intervention.
-   **Flexible:** Users can choose any location for their backups, including external drives and network shares.
-   **Non-destructive:** The primary storage location is unaffected, ensuring that the application continues to function correctly.

**Outcome**: ✅ Successfully implemented the secondary storage location feature.
**Status**: Active

---

### DR-010: Security and Quarantine Handling
**Date**: During macOS testing  
**Context**: macOS security systems flagging SDK libraries as potentially harmful  
**Problem**: "Apple could not verify ... is free of malware" warnings  

**Alternatives Considered**:
1. Code signing certificates (expensive, complex)
2. User manual quarantine removal (chosen)
3. Alternative SDK libraries
4. Sandboxed execution environment
5. Distribution through Mac App Store

**Decision**: Document manual quarantine removal process  

**Rationale**:
- **Cost Effective**: No expensive certificates required
- **Developer Control**: Complete control over library versions
- **Transparency**: Users understand what they're approving
- **Flexibility**: Easy to update SDK versions

**Implementation**:
```bash
# User runs these commands once
xattr -d com.apple.quarantine sdk/toupcam/mac/libtoupcam.dylib
xattr -d com.apple.quarantine native/toupcam-addon/build/Release/toupcam_addon.node
```

**Outcome**: ✅ No security warnings after initial setup  
**Status**: Active

---

## 📈 Decision Impact Analysis

### High-Impact Decisions
1. **DR-003 (Thread Safety)**: Eliminated crashes, enabled stable streaming
2. **DR-002 (Native Addon)**: Achieved professional-grade performance
3. **DR-005 (Canvas Display)**: Enabled real-time video with color accuracy

### Medium-Impact Decisions
4. **DR-004 (Base64 Transfer)**: Reliable IPC with acceptable performance
5. **DR-006 (Frame Rate)**: Balanced responsiveness with efficiency
6. **DR-007 (Memory Management)**: Prevented resource exhaustion

### Low-Impact Decisions
7. **DR-008 (Build System)**: Standard approach, worked as expected
8. **DR-009 (Error Handling)**: Improved debugging and user experience
9. **DR-010 (Security)**: One-time setup, minimal ongoing impact

---

## 🔄 Decision Evolution

### Superseded Decisions
- **Original Approach**: Screen capture from ToupLite → **Superseded by DR-001**
- **Direct V8 Calls**: From SDK callbacks → **Superseded by DR-003**

### Future Decision Points
- **Cross-Platform Support**: When adding Windows/Linux support
- **Multi-Camera**: If multiple cameras need simultaneous access
- **Real-time Processing**: If image processing pipeline is added
- **Performance Optimization**: If higher frame rates are required

---

## 📚 Lessons Learned

### Technical Insights
1. **V8 Thread Safety**: Always use async patterns for cross-thread V8 operations
2. **SDK Integration**: Vendor callbacks often run on different threads
3. **Memory Management**: High-resolution image data requires careful resource planning
4. **IPC Performance**: Base64 encoding is acceptable for reasonable data sizes

### Process Insights
1. **Incremental Testing**: Test each layer independently before integration
2. **Documentation**: Complex technical decisions need thorough documentation
3. **Error Handling**: Invest in good error messages early in development
4. **Platform Testing**: macOS security features can impact deployment

### Development Velocity
- **Research Phase**: Understanding the problem space was critical
- **Prototyping**: Standalone tests validated approaches quickly
- **Integration**: Systematic integration prevented regression issues
- **Documentation**: Writing decisions down improved code maintainability

---

## 🎉 Phase 4 Completion - August 11, 2025

### **Decision Record: Service Architecture Finalization**

**Date**: August 11, 2025  
**Context**: Phase 4 implementation with critical bug fixes and architecture improvements  
**Problem**: Multiple service instantiation causing IPC conflicts, storage location bugs, UI accessibility issues  

**Alternatives Considered**:
1. Service registry pattern
2. Singleton pattern
3. Constructor dependency injection
4. Factory pattern

**Decision**: Implemented constructor dependency injection with proper service initialization order

**Rationale**: 
- Eliminates service duplication and IPC conflicts
- Makes dependencies explicit and testable
- Follows established software engineering principles
- Enables proper error handling and state management

**Implementation**:
```typescript
// Service initialization order in main/index.ts
storageService = new StorageService();
cameraService = new CameraSDKService(storageService);
mediaCaptureService = new MediaCaptureService(storageService);
```

**Outcome**: ✅ **SUCCESS**
- All IPC handler conflicts resolved
- Storage location configuration working correctly
- Image and video capture functioning properly
- UI accessibility issues fixed

**Status**: **Active** - Production ready architecture

### **Decision Record: Image Processing Implementation**

**Date**: August 11, 2025  
**Context**: Need for RGB24 to standard image format conversion  
**Problem**: Raw camera data needed processing for standard image formats (JPEG/PNG/TIFF)  

**Alternatives Considered**:
1. Canvas API (browser-based)
2. Jimp (pure JavaScript)
3. Sharp (native C++)
4. GraphicsMagick (command-line)
5. fluent-ffmpeg (deprecated)

**Decision**: Sharp library for high-performance image processing

**Rationale**:
- Native C++ performance for large images (24MB raw frames)
- Multiple format support (JPEG, PNG, TIFF)
- Active maintenance and community support
- Memory-efficient streaming processing

**Implementation**:
```typescript
const sharpImage = sharp(imageData.data, {
  raw: { width: imageData.width, height: imageData.height, channels: 3 }
});
await sharpImage.jpeg({ quality: 95 }).toFile(filepath);
```

**Outcome**: ✅ **SUCCESS**
- High-quality image conversion working
- Support for multiple output formats
- Performance targets met (2-3 seconds for high-res capture)
- Memory usage optimized

**Status**: **Active** - Production ready

### **Decision Record: Video Recording Strategy**

**Date**: August 11, 2025  
**Context**: Implement video recording for microscope analysis  
**Problem**: Choose between real-time encoding vs frame-by-frame capture  

**Alternatives Considered**:
1. Real-time MP4/WebM encoding
2. Frame capture with post-processing
3. Individual JPEG frames with metadata
4. Raw RGB24 data streaming

**Decision**: Frame-by-frame JPEG capture with structured metadata

**Rationale**:
- Simpler implementation without complex video dependencies
- Higher quality preservation (no encoding artifacts)
- Easy debugging and frame inspection
- Flexible post-processing options

**Implementation**:
```typescript
// Video recording: 100 frames at 10 FPS
for (let i = 0; i < frameCount; i++) {
  const frameJpeg = await sharp(frameData).jpeg({ quality: 75 }).toBuffer();
  await fs.writeFile(`frame_${i.toString().padStart(3, '0')}.jpg`, frameJpeg);
}
```

**Outcome**: ✅ **SUCCESS**
- Video recording working (10 FPS, configurable duration)
- Individual frames easily accessible for analysis
- Metadata generation for video sessions
- Path for future MP4 encoding established

**Status**: **Active** - With enhancement path for real-time encoding

---

## 📊 Phase 4 Final Status

### **Completed Objectives**:
- ✅ Camera interface optimization
- ✅ Advanced capture features (image + video)
- ✅ Storage management system
- ✅ UI/UX improvements and accessibility fixes
- ✅ Error handling and debugging improvements
- ✅ Performance optimization

### **Technical Achievements**:
- Single-click capture working (no more multiple captures)
- User-configured storage locations respected
- All UI dropdowns readable and accessible
- Comprehensive error handling and logging
- Production-ready service architecture
- High-performance image processing pipeline

### **Performance Metrics**:
- Live stream: 3328x2548 @ ~24.8MB per frame
- Image capture: 2-3 seconds for high-resolution JPEG
- Video recording: 10 FPS with 100 frames in 10 seconds
- Memory usage: Stable with no leaks detected

### **Code Quality Improvements**:
- Dependency injection pattern established
- Comprehensive logging with visual indicators
- Consistent error handling across all services
- Type-safe interfaces and proper TypeScript usage
- Modular and extensible architecture

**Status**: **Phase 4 COMPLETED** - Ready for production deployment

---

*Decision log maintained by: Development Team*  
*Last updated: August 2025*  
*Total decisions tracked: 13*

### **📚 Additional Documentation**

- See `docs/PHASE_4_IMPLEMENTATION_REPORT.md` for detailed implementation report
- See `docs/TECHNICAL_DECISIONS_PHASE_4.md` for comprehensive technical decision context
- See `CAMERA_INTEGRATION_DOCUMENTATION.md` for detailed camera setup procedures
- See `ARCHITECTURE.md` for overall system design
- See `DEVELOPMENT.md` for development setup instructions

---

### DR-012: TypeScript Project References and Main Build Layout
**Date**: 2026-01-29  
**Context**: TS6059 occurred because `src/shared/**/*` was included in the main tsconfig while `rootDir` was `src/main`. We also wanted deterministic builds and packaging-friendly output.  
**Problem**: Main needed to compile against shared without violating `rootDir`, and we wanted clean emission targets and guardrails against brittle alias imports in the main process.

**Alternatives Considered**:
1. Broaden `rootDir` to `src` and keep a single project (quick fix).  
2. Split shared into its own project and make main reference it (chosen).  
3. Monorepo/workspaces with separate packages (heavier lift right now).

**Decision**: Adopt TypeScript project references.

**Implementation**:
- Added `tsconfig.shared.json` with `composite: true`, `rootDir: src/shared`, `outDir: dist/shared`, declarations enabled.  
- Updated `tsconfig.main.json` to `rootDir: src/main`, include only `src/main/**/*`, and `references: [{ path: "./tsconfig.shared.json" }]`.  
- Switched scripts to `tsc -b` so shared builds before main.  
- Added `tsconfig.build.json` solution file referencing shared then main.  
- Removed main path aliases to shared (`@/shared/*`, `@/types/*`, `@/utils/*`) to avoid runtime alias resolution pitfalls.  
- ESLint override blocks alias imports from main (`no-restricted-imports`) to encourage relative imports.

**Rationale**:
- Deterministic layered builds (shared → main) with clean `dist` layout.  
- Prevents `rootDir` mismatches and keeps artifacts out of `src`.  
- Reduces risk of runtime import resolution issues in Electron main.

**Outcome**: ✅ Stable dev/build flows; clean packaging targets (`dist/main`, `dist/shared`); guardrails in place.  
**Status**: Active

#### Addendum (Renderer Alias Cleanup)
To prevent accidental bundling of Electron main modules into the renderer, we removed renderer aliases that pointed to `src/main` (`@/services`, `@/database`) in both `vite.config.ts` and `tsconfig.json`. Renderer now only aliases `src`, `src/renderer`, and `src/shared` areas. This keeps process boundaries clean and avoids subtle runtime issues.
