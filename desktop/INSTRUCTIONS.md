# DeepSoilAI-Desktop: Instructions Guide

This comprehensive guide provides instructions for installing, configuring, and using the DeepSoilAI-Desktop application for soil sample analysis with microscope imaging.

## Table of Contents

1. [Introduction](#introduction)
2. [System Requirements](#system-requirements)
3. [Microscope Recommendations and Requirements](#microscope-recommendations-and-requirements)
4. [Installation](#installation)
5. [Getting Started](#getting-started)
6. [Camera Setup and Calibration](#camera-setup-and-calibration)
7. [Sample Management](#sample-management)
8. [Capturing Images and Videos](#capturing-images-and-videos)
9. [Working with Slides and Frames](#working-with-slides-and-frames)
10. [Data Management](#data-management)
11. [Troubleshooting](#troubleshooting)
12. [Development Guide](#development-guide)
13. [Frequently Asked Questions](#frequently-asked-questions)

## Introduction

DeepSoilAI-Desktop is a specialized desktop application designed for soil scientists, agricultural researchers, and environmental analysts. The application connects to microscope cameras to capture high-resolution images and videos of soil samples, enabling detailed analysis of soil microbiology including bacteria counting and fungi measurement.

### Key Features

- **Professional Microscope Integration** with OMAX USB 3.0 cameras
- **Live Video Streaming** at 10 FPS with 3328×2548 resolution
- **Advanced Camera Controls** for professional image quality
- **Sample Management** with GPS coordinates and metadata
- **Slide & Frame System** for organizing samples
- **Multi-Depth Imaging** for comprehensive analysis
- **Media Management** for captured images and videos
- **Account Integration** with web and mobile platforms

## System Requirements

- **Operating System**: 
  - macOS 10.15 or later (primary target)
  - Windows 10 or later (secondary target)
- **Hardware**:
  - 8GB RAM minimum, 16GB recommended
  - 4-core CPU or better
  - 1GB free storage space for the application
  - Additional storage for sample images and videos
- **Camera**:
  - OMAX Microscope Camera (USB 3.0)
  - Or any ToupCam SDK Compatible Device
- **Connectivity**:
  - Internet connection for cloud sync features

## Microscope Recommendations and Requirements

### 1.1.1 Compound Microscope Specifications

- **Total magnification**: 40X, 100X, 250X, 400X (higher magnification is not needed)
- **Eyepieces**: Wide field WF10X (higher magnification eyepieces generally decrease resolution)
- **Objective lenses**: Achromatic DIN 4X, 10X, 40X(S)
- **Viewing head**: 45° inclined, 360° swiveling trinocular
  - Sliding adjustable interpupillary distance: 2-3/16 inch to 2-15/16 inch (55 mm to 75 mm)
  - Ocular diopter adjustable on one eye tube; dual adjustable diopters are acceptable but not required
- **Nosepiece**: Revolving quadruple (space for 4 objective lenses)
- **Focus adjustment**: Coaxial coarse and fine knobs on both sides
- **Stage**: Mechanical double layer, 4-1/2 inch × 4-15/16 inch (115 mm × 125 mm)
  - Stage X-Y stroke (travel range): 2-13/16 inch × 1-3/16 inch (70 mm × 30 mm)
- **Condenser and diaphragm**: NA 1.25 Abbe condenser with iris diaphragm
- **Transmitted (lower) illuminator**: LED, intensity adjustable
- **Power supply**: AC/DC adapter, 100V-240V (UL approved)
- **Warranty**: 5-year warranty against manufacturing defects is recommended

### 1.1.2 Additional Equipment for Biological Assessment

1. **Slides**
  - Size: 3.6 x 3.1 x 1.2 inches
2. **Coverslips**
  - Square cover glass, 18 mm × 18 mm, No. #1.5 thickness (0.17 mm / 170 µm)
  - Use #1.5 thick coverslips for biological assessments
3. **Test tubes**
  - Size: 15 ml, conical bottom, plastic, screw-top lid
  - Must include a 1 ml mark (assessment uses 1 ml of compost/material)
4. **Transfer pipettes**
  - Karter Scientific 206H2
  - 3 ml graduated transfer pipettes, Vol 7 ml, 1/2 ml graduations, 155 mm
5. **Phone imaging mount**
  - Gosky Universal Mount for holding a cell phone for microscope imaging (or better alternative)

## Installation

### macOS

1. Download the latest release `DeepSoilAI Desktop-x.x.x.dmg` from the [releases page](https://github.com/microbiogrow/DeepSoilAI-Desktop/releases)
2. Open the DMG file
3. Drag the DeepSoilAI Desktop application to your Applications folder
4. When first launching, right-click the application and select "Open" to bypass macOS security
5. Connect your microscope camera before launching the application

### Windows

1. Download the latest release `DeepSoilAI Desktop-x.x.x.exe` from the [releases page](https://github.com/microbiogrow/DeepSoilAI-Desktop/releases)
2. Run the installer and follow the on-screen instructions
3. Launch the application from the desktop shortcut or start menu
4. Connect your microscope camera before launching the application

## Getting Started

1. **Launch the application** by clicking on the DeepSoilAI Desktop icon
2. **Create an account** or **sign in** if you already have one
3. **Connect your microscope camera** if not already connected
4. The application will automatically detect and initialize the camera
5. You will be taken to the **Dashboard** with quick access to:
   - Sample management
   - Camera live view
   - Recent captures
   - Account settings

## Camera Setup and Calibration

### Initial Setup

1. Navigate to **Settings > Camera Setup**
2. Select your connected microscope camera from the dropdown list
3. Click **Initialize Camera** to start the connection

### Calibration Process

1. Go to **Tools > Calibration**
2. Place a calibration slide or ruler on your microscope
3. Follow the on-screen instructions to:
   - Set the scale (pixels to microns)
   - Adjust white balance
   - Configure exposure settings
4. Save your calibration profile for future use

### Camera Controls

Access camera controls from the **Camera** tab:
- **Exposure**: Adjust exposure time (1ms to 500ms)
- **Gain**: Fine-tune image brightness (1-100)
- **White Balance**: Set custom white balance or use auto
- **Resolution**: Select between quality levels (Standard/High/Ultra)
- **Frame Rate**: Adjust FPS for live view (5-30 FPS)

## Sample Management

### Creating a New Sample

1. Click **+ New Sample** from the dashboard
2. Enter sample details:
   - Sample name
   - Collection date
   - GPS coordinates (manual entry or automatic)
   - Sample type (soil, compost, water, etc.)
   - Notes and additional metadata
3. Click **Create Sample** to save

### Managing Samples

- View all samples in the **Samples** tab
- Use filters to sort by date, type, or location
- Click on a sample to view its slides and data
- Export sample data using **Export** button (CSV/PDF)

## Capturing Images and Videos

### Live View Mode

1. Select a sample and slide from the navigation panel
2. Click **Live View** to activate the camera feed
3. Adjust the microscope focus manually
4. Use camera controls to optimize the image

### Capturing Still Images

1. From Live View mode, click **Capture** to take a single image
2. Add optional notes or tags to the captured image
3. The image will be automatically saved to the current slide/frame

### Recording Videos

1. From Live View mode, click **Record**
2. The recording indicator will appear
3. Click **Stop** to end recording
4. Add optional notes or tags to the video
5. The video will be saved to the current slide/frame

### Multi-Depth Imaging

1. Select **Multi-Depth Capture** from the Camera tools
2. Set the starting focal depth
3. Set the ending focal depth
4. Choose the number of steps between depths
5. Click **Start** to begin the automated capture sequence

## Working with Slides and Frames

### Creating Slides

1. Select a sample from the Samples list
2. Click **+ New Slide**
3. Enter slide information:
   - Slide name/number
   - Preparation method
   - Date prepared
   - Notes
4. Click **Create Slide**

### Managing Frames

1. Select a slide from the navigation panel
2. Click **+ New Frame** to add a frame position
3. Use the grid system to navigate between frames
4. Each frame can contain multiple images and videos at different focal depths

## Data Management

### Local Storage

- All images and videos are stored locally in the application data folder
- Navigate to **Settings > Storage** to view and change storage location
- Use **Backup** feature to create a local backup of all data

### Cloud Synchronization

1. Ensure you are signed in to your account
2. Go to **Settings > Sync**
3. Enable **Auto-Sync** to automatically upload new captures
4. Click **Sync Now** for immediate synchronization
5. View sync status in the account panel

### Exporting Data

1. Select a sample, slide, or individual frame
2. Click **Export**
3. Choose from export options:
   - Individual images/videos
   - Complete sample data with metadata
   - Analysis reports
4. Select output format (JPG, PNG, MP4, CSV, PDF)
5. Choose destination location

## Troubleshooting

### Camera Connection Issues

- **Camera not detected**:
  1. Ensure the camera is properly connected to a USB 3.0 port
  2. Disconnect and reconnect the camera
  3. Restart the application
  4. Check if the camera works with the manufacturer's software

- **Poor image quality**:
  1. Check microscope focus and lighting
  2. Recalibrate white balance
  3. Adjust exposure and gain settings
  4. Ensure microscope lens is clean

### Application Performance

- **Slow performance**:
  1. Close other resource-intensive applications
  2. Check available disk space
  3. Reduce camera resolution in settings
  4. Restart the application

- **Application crashes**:
  1. Check for application updates
  2. Clear temporary files in Settings > Maintenance
  3. Reinstall the application if problems persist

## Development Guide

For developers interested in contributing to the project:

### Setting Up the Development Environment

#### Prerequisites
- Node.js (version 18 or higher)
- npm or yarn package manager
- Git for version control
- Docker (for containerized development)

#### Option 1: Native Development
```bash
# Clone the repository
git clone https://github.com/microbiogrow/DeepSoilAI-Desktop.git
cd DeepSoilAI-Desktop

# Install dependencies
npm install

# Start development server
npm run dev
```

#### Option 2: Containerized Development
```bash
# Clone the repository
git clone https://github.com/microbiogrow/DeepSoilAI-Desktop.git
cd DeepSoilAI-Desktop

# Setup with containers
chmod +x scripts/dev-setup.sh
./scripts/dev-setup.sh
```

### Building for Production

```bash
# Build for macOS
npm run build:mac

# Build for Windows
npm run build:win

# Build for all platforms
npm run build:all
```

## Frequently Asked Questions

**Q: Can I use DeepSoilAI-Desktop with any microscope?**
A: The application is optimized for OMAX USB 3.0 microscope cameras, but should work with any ToupCam SDK compatible device.

**Q: How much storage do I need for samples?**
A: Each uncompressed image is approximately 24.8MB. We recommend at least 100GB of free space for extensive sample collection.

**Q: Can I share my samples with colleagues?**
A: Yes, you can export samples and share them directly, or use the cloud sync feature to collaborate with team members who have access to the web platform.

**Q: Is my data secure in the cloud?**
A: All data is encrypted during transmission and storage. You maintain ownership of your data and can delete it at any time.

**Q: How do I update the application?**
A: The application will check for updates automatically. When an update is available, you'll be prompted to install it.

---

For additional support, please visit our [support website](https://deepsoilai.com/support) or contact support@deepsoilai.com.
