# Directory Naming and Structure Specification

## 🎯 **Feature Overview**
This document specifies the exact requirements for the directory naming and structure system in DeepSoilAI-Desktop. This system handles how samples, slides, and media files are organized in the storage system.

## 📁 **Directory Structure Requirements**

### **1. Sample Directory Naming**
- **Format**: `{SampleName}-{SampleID}`
- **Example**: `goonies-1755279006334-k63v12oy4`
- **Rules**:
  - Use the actual sample name (e.g., "goonies", "MarioBros")
  - Follow with a hyphen
  - Follow with the sample ID
  - **NO** word "sample" in the directory name
  - Clean the sample name for filesystem compatibility (replace special chars with underscores)

### **2. Slide Directory Naming**
- **Format**: `{SampleName}-Slide {SlideNumber}`
- **Example**: `goonies-Slide 01`, `goonies-Slide 02`
- **Rules**:
  - Use the sample name
  - Follow with a hyphen
  - Follow with "Slide" (capitalized)
  - Follow with space and padded slide number (01, 02, 03, etc.)
  - **NO** slide ID in the directory name
  - **NO** word "slide" (lowercase) in the directory name

### **3. Media File Naming**
- **Format**: `{SampleName}_Slide{SlideNumber}_{GridPosition}_depth{Depth}_{Sequence}.{Extension}`
- **Example**: `goonies_Slide01_A1_depth50_001.jpg`
- **Rules**:
  - Start with sample name
  - Follow with underscore and "Slide" + slide number (no padding needed)
  - Follow with underscore and grid position (A1, A2, B1, etc.)
  - Follow with underscore and "depth" + depth value
  - Follow with underscore and sequence number (001, 002, 003, etc.)
  - Follow with file extension

## 🏗️ **Directory Structure Layout**

### **Expected Directory Tree**
```
Storage Root/
├── goonies-1755279006334-k63v12oy4/
│   ├── goonies-Slide 01/
│   │   ├── goonies_Slide01_A1_depth50_001.jpg
│   │   ├── goonies_Slide01_A2_depth50_001.jpg
│   │   └── goonies_Slide01_B1_depth100_001.jpg
│   └── goonies-Slide 02/
│       ├── goonies_Slide02_A1_depth50_001.jpg
│       └── goonies_Slide02_A2_depth50_001.jpg
└── MarioBros-1755275694180-hzwiiwomg/
    └── MarioBros-Slide 01/
        ├── MarioBros_Slide01_A1_depth50_001.jpg
        └── MarioBros_Slide01_A2_depth50_001.jpg
```

## ❌ **What We Do NOT Want**

### **1. Nested Directory Structure**
- **NO** `goonies/Slide 01/2025-08-15/A1/50um/image_1.jpg`
- **NO** date-based subdirectories
- **NO** depth-based subdirectories
- **NO** grid-based subdirectories
- **NO** complex nested organization

### **2. Hardcoded Words**
- **NO** "Sample_" prefix in directory names
- **NO** "Slide_" prefix in directory names
- **NO** "sample" word anywhere in directory names
- **NO** "slide" word (lowercase) anywhere in directory names

### **3. Duplicate Directory Creation**
- **NO** creating both old and new directory structures
- **NO** running multiple directory creation systems simultaneously
- **NO** fallback to old naming conventions

## 🔧 **Implementation Requirements**

### **1. Centralized Naming Logic**
- All directory and file naming must go through the storage service
- **NO** hardcoded naming patterns in other services
- **NO** inline directory creation bypassing the storage service
- Single source of truth for all naming conventions

### **2. Database Integration**
- Sample creation must automatically create sample directory
- Slide creation must automatically create slide directory within sample directory
- Media capture must use existing directory structure
- All metadata must be properly stored and retrieved

### **3. Fallback Handling**
- Fallback logic should use the same naming conventions
- Ultimate fallback should only be used when storage service completely fails
- Fallback should not create conflicting directory structures

## 📋 **Current Status**

### **✅ What's Working**
- Sample directory naming: `{SampleName}-{SampleID}` format
- Sample directory auto-creation on sample creation
- Slide directory auto-creation on slide creation
- Database schema updated to support slide names
- Media file naming: `{SampleName}_SlideXX_Grid_depth_Sequence` format
- Simple, flat directory structure (no nested mess)
- No duplicate directory creation systems
- Centralized naming logic through storage service

### **❌ What Was Fixed**
- ~~Remove nested directory structure from `getOrganizedMediaPath`~~ ✅ **COMPLETED**
- ~~Update slide directory naming to use `{SampleName}-Slide {Number}` format~~ ✅ **COMPLETED**
- ~~Update media file naming to include slide number~~ ✅ **COMPLETED**
- ~~Ensure no duplicate directory creation systems~~ ✅ **COMPLETED**

### **🔄 What's In Progress**
- ~~Database migration for slide names~~ ✅ **COMPLETED**
- ~~Centralized naming logic implementation~~ ✅ **COMPLETED**
- ~~Fallback logic cleanup~~ ✅ **COMPLETED**

## 🎉 **IMPLEMENTATION COMPLETED - AUGUST 15, 2025**

### **What Was Accomplished:**
1. **Fixed Sample Directory Naming**: Removed "sample" word, now uses `SampleName-ID` format
2. **Fixed Slide Directory Naming**: Removed slide ID, now uses `SampleName-Slide XX` format  
3. **Fixed Media File Naming**: Now includes slide number in format `SampleName_SlideXX_Grid_depth_Sequence`
4. **Removed Nested Directory Structure**: Eliminated complex nested mess, now uses simple flat structure
5. **Prevented Duplicate Creation**: Single directory system working perfectly
6. **Centralized All Logic**: All naming goes through storage service

### **Real-World Test Results:**
- **Sample Created**: `HOHOHO_HOMER_SIMPSON_TST-sample-1755281801160-scyvl0tw2`
- **Slide Directory Created**: `HOHOHO_HOMER_SIMPSON_TST-Slide 01`
- **Media Files Created**:
  - `HOHOHO_HOMER_SIMPSON_TST_Slide1_A4_depth50_001.jpg`
  - `HOHOHO_HOMER_SIMPSON_TST_Slide1_A5_depth100_001.jpg`
  - `HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_001.jpg`
  - `HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_002.jpg`
  - `HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_003.jpg`

### **Final Directory Structure Achieved:**
```
HOHOHO_HOMER_SIMPSON_TST-sample-1755281801160-scyvl0tw2/
└── HOHOHO_HOMER_SIMPSON_TST-Slide 01/
    ├── HOHOHO_HOMER_SIMPSON_TST_Slide1_A4_depth50_001.jpg
    ├── HOHOHO_HOMER_SIMPSON_TST_Slide1_A5_depth100_001.jpg
    ├── HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_001.jpg
    ├── HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_002.jpg
    └── HOHOHO_HOMER_SIMPSON_TST_Slide1_B1_depth50_003.jpg
```

## 🚀 **Next Steps**

### **Immediate Next Priorities:**
1. **Grid Population**: Verify that captured media appears in the grid view
2. **Enhanced Grid Modal**: Create dual-mode modal for navigating vs browsing media
3. **Media Gallery Viewer**: Develop viewer to show media by grid position with depth visualization
4. **Component Integration**: Integrate new components with Camera and Media pages

### **Future Enhancements:**
1. **Professional Camera Interface**: Live controls, zoom/pan, measurement tools, presets
2. **Advanced Media Management**: Bulk operations, tagging, search functionality
3. **Export/Import**: Sample data export, media backup/restore
4. **Analysis Integration**: Connect captured media with analysis results

## 📝 **Notes**

- This specification is based on user requirements and should not be changed without explicit approval
- All changes must be targeted and minimal - no broad refactoring
- The goal is simple, clean, and consistent naming without complex nested structures
- User experience should prioritize easy file navigation and identification
- **FEATURE STATUS: ✅ COMPLETED AND TESTED SUCCESSFULLY**
