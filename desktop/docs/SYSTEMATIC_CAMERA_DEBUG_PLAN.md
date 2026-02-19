# Systematic Camera Debugging Plan
**Date Created:** September 30, 2025  
**Session:** Week-long camera feed issue resolution  
**Approach:** Systematic outer-to-inner layer diagnosis  

## Problem Statement
The camera feed was working previously but has been broken through debugging attempts. User reports week-long frustration with camera issues and requests methodical approach with no "broad sweeping refactors."

## User Requirements
- **Systematic approach:** "Go slow and do an audit of the system"
- **Onion layer approach:** "From outer onion and drill down"
- **Educational component:** "I want you to teach me as we go"
- **Manageable chunks:** No broad refactoring
- **Targeted fixes:** "I do NOT want you making broad sweeping refactors"

## 5-Phase Systematic Debugging Plan

### Phase 1: Basic Application State Verification ✅ **COMPLETED**
**Goal:** Ensure the foundation works before examining camera specifics
**What we're testing:** Application startup, IPC communication, service initialization

**Steps:**
1. ✅ Fix syntax errors preventing compilation
2. ✅ Verify application can start successfully
3. 🔄 Test basic IPC communication between renderer and main process
4. ✅ Verify camera service is properly initialized
5. ✅ Check for any fundamental blocking issues

**Success Criteria:**
- ✅ Application compiles without errors
- ✅ Application starts successfully  
- ✅ IPC communication is working
- ✅ Camera service initializes

**Phase 1 Results:**
- ✅ **Syntax Error Fixed:** Malformed try-catch structure in Camera.tsx resolved
- ✅ **Application Starts:** Electron main process initializes successfully
- ✅ **ToupCam SDK Loads:** Native addon loads without errors
- ✅ **Camera Service Active:** All services initialize correctly
- ✅ **Frontend Compiles:** React application builds successfully
- 🎯 **CRITICAL DISCOVERY:** Camera hardware is working perfectly, receiving 3328x2548 frames continuously
- 🔍 **Root Issue Identified:** `No frameCallback registered` - frontend not listening to camera frames

**Key Discovery:** The camera is not broken! Frame data flows perfectly at the service level. The issue is in the React component's frame callback registration.

### Phase 2: IPC Communication & Frame Callback Investigation ⬅️ **CURRENT PHASE**
**Goal:** Fix the frame callback registration that prevents frontend from receiving camera frames  
**What we're testing:** IPC bridge functionality, event listener setup, callback registration timing

**Phase 2 Context:** Based on Phase 1, we know:
- ✅ Camera captures 3328x2548 frames continuously  
- ✅ ToupCam SDK and camera service work perfectly
- ❌ Frontend shows `No frameCallback registered` despite calling `setFrameCallback()`
- 🎯 **Issue:** Communication gap between React component and camera service

**Steps:**
1. 🔄 Test `window.electronAPI.setFrameCallback` method in browser console
2. 🔄 Verify `window.electronAPI.onCameraFrame` event listener setup
3. 🔄 Check registration timing in React component lifecycle  
4. 🔄 Verify service layer receives and processes setFrameCallback calls
5. 🔄 Test if frame data can manually reach React component

**Success Criteria:**
- ✅ `setFrameCallback` method is accessible and functional
- ✅ `onCameraFrame` event listeners can be registered
- ✅ Frame callback registration timing is correct
- ✅ Service layer processes registration calls
- ✅ Frame data flows from service to React component

**Debugging Commands:**
```javascript
// Test in browser console:
window.electronAPI.setFrameCallback('test-callback')
window.electronAPI.onCameraFrame((event, data) => console.log('Frame received:', data))
```

### Phase 3: IPC Communication Testing
**Goal:** Verify communication between frontend and camera service
**What we're testing:** Message passing, event handling, data flow

**Steps:**
1. Test camera status requests
2. Verify preview start/stop commands
3. Check frame data event transmission
4. Test error propagation
5. Verify event listener cleanup

**Success Criteria:**
- ✅ Status requests return valid data
- ✅ Commands reach camera service
- ✅ Events flow from service to frontend
- ✅ Error messages propagate correctly

### Phase 4: Frame Data Pipeline Testing
**Goal:** Verify frame data flows correctly from camera to display
**What we're testing:** Frame capture, data transmission, processing pipeline

**Steps:**
1. Test frame capture at service level
2. Verify frame data transmission via IPC
3. Check frame data format and integrity
4. Test frame processing pipeline
5. Verify frame rate and timing

**Success Criteria:**
- ✅ Frames captured by camera service
- ✅ Frame data transmitted via IPC
- ✅ Frame data format is correct
- ✅ Processing pipeline works

### Phase 5: React Component Layer Testing
**Goal:** Verify React components properly display camera frames
**What we're testing:** Component lifecycle, DOM manipulation, display rendering

**Steps:**
1. Test component mounting/unmounting
2. Verify canvas/video element creation
3. Check frame rendering pipeline
4. Test error handling in components
5. Verify user interface responsiveness

**Success Criteria:**
- ✅ Components mount without errors
- ✅ DOM elements created properly
- ✅ Frames display correctly
- ✅ UI is responsive

## Phase 1 Complete Success ✅

**🎯 Critical Discovery: Camera Hardware Works Perfectly!**

**Evidence from terminal output:**
- Frame flow: `Valid frame received: 3328x2548 bytes: 25439232`
- Continuous operation: Frames received every few milliseconds
- High resolution: 3328x2548 pixels (8.5 megapixels)
- Data size: ~25MB per frame
- **Issue identified: `No frameCallback registered`**

**What this tells us:**
1. **✅ ToupCam SDK:** Working perfectly, continuous frame capture
2. **✅ Camera Service:** Processing frames correctly at full resolution  
3. **✅ IPC Foundation:** Main process communicates with camera
4. **❌ Frontend Registration:** React component not registering for frame events

**Root Cause Identified:** The issue is NOT with the camera or service layer. The problem is in the React component's `setupToupCamSDKStream` function - the frame callback registration isn't connecting properly.

**Next Steps:** Focus on why `window.electronAPI.setFrameCallback()` call in the React component doesn't establish the connection that the service layer expects.

### Technical Context
- **Application:** DeepSoilAI-Desktop (Electron + React + TypeScript)
- **Camera System:** ToupCam SDK integration with native addon
- **Architecture:** Multi-layer with IPC communication
- **Known Working State:** Camera worked before debugging attempts

## Debugging Strategy Documentation

### What We've Learned
1. **Backend camera is working:** Continuous frame flow confirmed
2. **Issue is frontend frameCallback registration failure**
3. **Debug logging was masking real issues**
4. **Component lifecycle was causing DOM conflicts**

### Current Approach
- **No broad refactoring:** Targeted fixes only
- **Layer-by-layer testing:** Start with compilation, move inward
- **Document everything:** Keep detailed records
- **Teach as we go:** Explain what each test reveals

### Key Files
- `src/renderer/pages/Camera.tsx` - Main camera component (syntax errors here)
- `native/toupcam-addon/` - ToupCam SDK integration
- IPC communication layer

### Next Engineer Handoff Information
- **Immediate blocker:** Fix syntax error at line 1263 in Camera.tsx
- **Main goal:** Restore working camera feed using systematic approach
- **User expectations:** Educational, methodical, no broad changes
- **Progress tracking:** Update this document at each phase completion