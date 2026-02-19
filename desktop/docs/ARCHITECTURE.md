# DeepSoilAI-Desktop Architecture

## System Overview

DeepSoilAI-Desktop is built as a cross-platform Electron application with a React frontend, designed to integrate microscope cameras and provide comprehensive soil sample analysis capabilities.

## Technology Stack

### Core Technologies
- **Electron**: Cross-platform desktop application framework
- **React**: Frontend UI framework with TypeScript
- **Node.js**: Backend runtime for file system and native operations
- **TypeScript**: Type-safe development across the stack

### Camera Integration
- **Native Camera APIs**: Platform-specific camera access
- **OpenCV.js**: Image processing and analysis
- **WebRTC**: Real-time video streaming capabilities

### Data Management
- **SQLite**: Local database for sample and media metadata
- **File System**: Local storage for images and videos
- **Cloud Sync**: Integration with web platform APIs

## Application Architecture

### Main Process (Electron)
```
src/main/
├── index.ts              # Main process entry point
├── camera/               # Camera integration layer
│   ├── native-camera.ts  # Platform-specific camera access
│   ├── microscope.ts     # Microscope-specific controls
│   └── calibration.ts    # Calibration utilities
├── database/             # Data persistence layer
│   ├── models/           # Data models and schemas
│   ├── migrations/       # Database schema updates
│   └── queries/          # Database operations
├── services/             # Business logic services
│   ├── sample-service.ts # Sample management
│   ├── media-service.ts  # Media capture and storage
│   └── sync-service.ts   # Cloud synchronization
└── utils/                # Utility functions
```

### Renderer Process (React)
```
src/renderer/
├── components/           # React components
│   ├── camera/           # Camera-related components
│   ├── samples/          # Sample management UI
│   ├── slides/           # Slide and frame management
│   └── common/           # Shared UI components
├── pages/                # Application pages
│   ├── Dashboard.tsx     # Main dashboard
│   ├── Camera.tsx        # Camera view and controls
│   ├── Samples.tsx       # Sample management
│   └── Settings.tsx      # Application settings
├── hooks/                # Custom React hooks
├── store/                # State management
└── styles/               # Styling and themes
```

## Data Models

### Sample Model
```typescript
interface Sample {
  id: string;
  name: string;
  type: 'soil' | 'compost' | 'compost-tea' | 'vermicast';
  gpsCoordinates: {
    latitude: number;
    longitude: number;
  };
  collectionDate: Date;
  description?: string;
  slides: Slide[];
  createdAt: Date;
  updatedAt: Date;
}
```

### Slide Model
```typescript
interface Slide {
  id: string;
  sampleId: string;
  name: string;
  preparationDate: Date;
  magnification: 40 | 200 | 400; // Primary magnification
  frames: Frame[];
  metadata: {
    materialWeight: number; // grams
    dilutionVolume: number; // mL
    dropVolume: number; // μL
  };
}
```

### Frame Model
```typescript
interface Frame {
  id: string;
  slideId: string;
  position: {
    x: number; // Grid position (1-5)
    y: number; // Grid position (1-5)
  };
  images: Image[];
  videos: Video[];
  metadata: {
    focalDepth: number;
    exposure: number;
    gain: number;
  };
}
```

### Media Models
```typescript
interface Image {
  id: string;
  frameId: string;
  filePath: string;
  fileName: string;
  captureDate: Date;
  metadata: {
    focalDepth: number;
    magnification: number;
    exposure: number;
    gain: number;
    scale: number; // μm per pixel
  };
}

interface Video {
  id: string;
  frameId: string;
  filePath: string;
  fileName: string;
  duration: number;
  captureDate: Date;
  metadata: {
    fps: number;
    resolution: string;
    focalRange: {
      start: number;
      end: number;
    };
  };
}
```

## Camera Integration Architecture

### Camera Abstraction Layer
```typescript
interface CameraInterface {
  // Camera discovery and connection
  getAvailableCameras(): Promise<CameraDevice[]>;
  connect(cameraId: string): Promise<void>;
  disconnect(): Promise<void>;
  
  // Real-time viewing
  startPreview(): Promise<void>;
  stopPreview(): Promise<void>;
  
  // Image capture
  captureImage(): Promise<ImageData>;
  captureVideo(duration: number): Promise<VideoData>;
  
  // Camera controls
  setExposure(value: number): Promise<void>;
  setGain(value: number): Promise<void>;
  setFocus(value: number): Promise<void>;
  
  // Microscope-specific
  setMagnification(mag: number): Promise<void>;
  calibrateScale(referenceSize: number): Promise<void>;
}
```

### Platform-Specific Implementation
- **macOS**: AVFoundation framework
- **Windows**: DirectShow/Media Foundation
- **Linux**: V4L2 (Video4Linux2)

## Database Schema

### Core Tables
```sql
-- Samples table
CREATE TABLE samples (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  collection_date TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Slides table
CREATE TABLE slides (
  id TEXT PRIMARY KEY,
  sample_id TEXT NOT NULL,
  name TEXT NOT NULL,
  preparation_date TEXT NOT NULL,
  magnification INTEGER NOT NULL,
  material_weight REAL,
  dilution_volume REAL,
  drop_volume REAL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (sample_id) REFERENCES samples(id)
);

-- Frames table
CREATE TABLE frames (
  id TEXT PRIMARY KEY,
  slide_id TEXT NOT NULL,
  position_x INTEGER NOT NULL,
  position_y INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (slide_id) REFERENCES slides(id)
);

-- Images table
CREATE TABLE images (
  id TEXT PRIMARY KEY,
  frame_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  capture_date TEXT NOT NULL,
  focal_depth REAL,
  magnification INTEGER,
  exposure REAL,
  gain REAL,
  scale REAL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (frame_id) REFERENCES frames(id)
);

-- Videos table
CREATE TABLE videos (
  id TEXT PRIMARY KEY,
  frame_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  duration REAL,
  capture_date TEXT NOT NULL,
  fps REAL,
  resolution TEXT,
  focal_range_start REAL,
  focal_range_end REAL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (frame_id) REFERENCES frames(id)
);
```

## File Storage Structure

```
~/DeepSoilAI/
├── samples/
│   ├── {sample-id}/
│   │   ├── metadata.json
│   │   ├── slides/
│   │   │   ├── {slide-id}/
│   │   │   │   ├── metadata.json
│   │   │   │   ├── frames/
│   │   │   │   │   ├── {frame-id}/
│   │   │   │   │   │   ├── images/
│   │   │   │   │   │   │   ├── {image-id}.jpg
│   │   │   │   │   │   │   └── metadata.json
│   │   │   │   │   │   └── videos/
│   │   │   │   │   │       ├── {video-id}.mp4
│   │   │   │   │   │       └── metadata.json
│   │   │   │   │   └── ...
│   │   │   │   └── ...
│   │   │   └── ...
│   │   └── ...
│   └── ...
├── settings/
│   ├── camera-config.json
│   ├── microscope-calibration.json
│   └── user-preferences.json
└── temp/
    └── capture-cache/
```

## Security Considerations

### Data Protection
- Local encryption for sensitive sample data
- Secure cloud sync with authentication
- GDPR compliance for user data

### Camera Access
- Permission-based camera access
- Secure camera driver integration
- Fallback mechanisms for camera failures

## Performance Optimization

### Image Processing
- Lazy loading for large image collections
- Thumbnail generation for quick preview
- Background processing for heavy operations

### Memory Management
- Efficient image caching strategies
- Automatic cleanup of temporary files
- Memory leak prevention in camera operations

## Future Extensibility

### Plugin System
- Modular architecture for third-party integrations
- API endpoints for external analysis tools
- Custom workflow support

### Automation Preparation
- Event-driven architecture for automated slide movement
- Standardized frame positioning system
- Integration points for hardware control

## Testing Strategy

### Unit Testing
- Component testing with Jest and React Testing Library
- Service layer testing with mocked dependencies
- Database operation testing

### Integration Testing
- Camera integration testing
- File system operation testing
- Cross-platform compatibility testing

### End-to-End Testing
- Complete workflow testing
- Performance testing under load
- User experience testing 