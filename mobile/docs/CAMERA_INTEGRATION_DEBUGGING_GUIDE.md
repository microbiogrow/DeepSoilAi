# Camera Integration Debugging Guide

**Date:** January 2025  
**Issue:** Camera component import error blocking Phase 3 completion  
**Error**: `TypeError: Cannot read property 'default' of undefined`  
**Estimated Resolution Time:** 2-4 hours  

---

## 🚨 **Current Issue Summary**

### **Error Details**
```
ERROR: TypeError: Cannot read property 'default' of undefined
LOCATION: Camera component imports in mobile app screens
COMPONENT: UniversalCameraScreen.tsx (exists and is properly implemented)
IMPACT: Prevents camera functionality and Phase 3 completion
ROOT CAUSE: Module resolution issue with camera component imports
```

### **Affected Components**
- SoilScreen camera integration
- PlantsScreen camera integration  
- Any screen importing UniversalCameraScreen

### **Component Status**
- ✅ `UniversalCameraScreen.tsx` exists and is well-implemented
- ✅ All camera dependencies installed (expo-camera 16.1.11)
- ✅ Component has proper TypeScript interfaces and error handling
- ⚠️ Import/export issues preventing component loading

---

## 🔍 **Debugging Methodology**

### **Step 1: Verify Component Existence and Structure**

```bash
# Check if UniversalCameraScreen exists
ls -la /Users/microbiogrow/DeepSoilAi/mobile/src/components/camera/

# Verify component exports
grep -n "export" /Users/microbiogrow/DeepSoilAi/mobile/src/components/camera/UniversalCameraScreen.tsx
```

**Expected Output:**
- Component file exists
- Proper export statement found

### **Step 2: Check Import Statements in Affected Screens**

```bash
# Find all files importing UniversalCameraScreen
grep -r "UniversalCameraScreen" /Users/microbiogrow/DeepSoilAi/mobile/src/screens/

# Check import syntax in specific screens
grep -A 5 -B 5 "UniversalCameraScreen" /Users/microbiogrow/DeepSoilAi/mobile/src/screens/soil/SoilScreen.tsx
grep -A 5 -B 5 "UniversalCameraScreen" /Users/microbiogrow/DeepSoilAi/mobile/src/screens/plants/PlantsScreen.tsx
```

**Common Import Issues:**
```typescript
// WRONG - Missing file extension or incorrect path
import { UniversalCameraScreen } from '../components/camera/UniversalCameraScreen';

// WRONG - Incorrect relative path
import { UniversalCameraScreen } from '../../camera/UniversalCameraScreen';

// CORRECT - Proper import syntax
import { UniversalCameraScreen } from '../../components/camera/UniversalCameraScreen';
```

### **Step 3: Verify Export Statement in UniversalCameraScreen**

```bash
# Check the export statement at the end of the component
tail -10 /Users/microbiogrow/DeepSoilAi/mobile/src/components/camera/UniversalCameraScreen.tsx
```

**Expected Export Patterns:**
```typescript
// DEFAULT EXPORT (most common)
export default function UniversalCameraScreen({ onImageCaptured, onClose, isUploading }: UniversalCameraScreenProps) {
  // component code
}

// OR NAMED EXPORT
export function UniversalCameraScreen({ onImageCaptured, onClose, isUploading }: UniversalCameraScreenProps) {
  // component code
}

// OR EXPORT AT END
export { UniversalCameraScreen };
```

### **Step 4: Check Metro Bundler Configuration**

```bash
# Clear Metro cache
cd /Users/microbiogrow/DeepSoilAi/mobile
npx react-native start --reset-cache

# Or if using Expo
npx expo start --clear
```

### **Step 5: Verify Camera Dependencies**

```bash
# Check installed camera packages
cd /Users/microbiogrow/DeepSoilAi/mobile
npm list expo-camera
npm list expo-image-picker
npm list expo-image-manipulator
npm list expo-media-library
```

**Expected Versions:**
```json
{
  "expo-camera": "16.1.11",
  "expo-image-picker": "16.1.4",
  "expo-image-manipulator": "13.1.7", 
  "expo-media-library": "17.1.7"
}
```

### **Step 6: Test Component Isolation**

Create a minimal test to isolate the issue:

```typescript
// Create test file: src/components/camera/CameraTest.tsx
import React from 'react';
import { View, Text } from 'react-native';

// Test basic import
try {
  const UniversalCameraScreen = require('./UniversalCameraScreen');
  console.log('UniversalCameraScreen imported successfully:', !!UniversalCameraScreen);
} catch (error) {
  console.error('UniversalCameraScreen import failed:', error);
}

export function CameraTest() {
  return (
    <View>
      <Text>Camera component test</Text>
    </View>
  );
}
```

---

## 🛠️ **Common Fixes & Solutions**

### **Fix 1: Correct Import Paths**

If import paths are incorrect:

```typescript
// In affected screen files, correct the import
// From:
import { UniversalCameraScreen } from '../camera/UniversalCameraScreen';

// To:
import { UniversalCameraScreen } from '../../components/camera/UniversalCameraScreen';
```

### **Fix 2: Fix Export Statement**

If export statement is missing or incorrect:

```typescript
// In UniversalCameraScreen.tsx, ensure proper export
// Add at the end of the file if missing:
export default UniversalCameraScreen;

// OR if using named export, ensure imports match:
export { UniversalCameraScreen };
```

### **Fix 3: Resolve Circular Dependencies**

Check for circular imports:

```bash
# Use madge to detect circular dependencies
npm install -g madge
cd /Users/microbiogrow/DeepSoilAi/mobile
madge --circular src/
```

### **Fix 4: TypeScript Configuration**

Check `tsconfig.json` module resolution:

```json
{
  "compilerOptions": {
    "moduleResolution": "node",
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "resolveJsonModule": true
  }
}
```

### **Fix 5: Metro Configuration**

Check `metro.config.js` for proper resolver settings:

```javascript
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure proper file extensions
config.resolver.sourceExts.push('tsx', 'ts');

module.exports = config;
```

---

## 🧪 **Testing & Validation**

### **Test 1: Component Import Test**

```typescript
// Create a simple test component to verify import
import React from 'react';
import { View, Text, Button } from 'react-native';
import { UniversalCameraScreen } from '../../components/camera/UniversalCameraScreen';

export function CameraImportTest() {
  const [showCamera, setShowCamera] = React.useState(false);

  if (showCamera) {
    return (
      <UniversalCameraScreen
        onImageCaptured={(uri) => {
          console.log('Image captured:', uri);
          setShowCamera(false);
        }}
        onClose={() => setShowCamera(false)}
      />
    );
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>Camera Import Test</Text>
      <Button title="Test Camera" onPress={() => setShowCamera(true)} />
    </View>
  );
}
```

### **Test 2: Development Server Restart**

```bash
# Stop development server
# Ctrl+C to stop if running

# Clear all caches
cd /Users/microbiogrow/DeepSoilAi/mobile
rm -rf node_modules/.cache
npx expo start --clear

# Or for React Native CLI
npx react-native start --reset-cache
```

### **Test 3: Device Testing**

Once imports are fixed, test on physical device:

```bash
# Start with tunnel for device testing
cd /Users/microbiogrow/DeepSoilAi/mobile
npx expo start --tunnel

# Scan QR code with Expo Go app
# Test camera permissions and functionality
```

---

## 📋 **Debugging Checklist**

### **Pre-Debug Checklist**
- [ ] UniversalCameraScreen.tsx file exists in correct location
- [ ] All camera dependencies are installed
- [ ] No TypeScript compilation errors
- [ ] Metro bundler is running without errors

### **Import/Export Debug Checklist**
- [ ] Import paths are correct in all affected screens
- [ ] Export statement exists in UniversalCameraScreen.tsx
- [ ] Import and export syntax match (default vs named)
- [ ] No circular dependencies detected

### **Configuration Debug Checklist**
- [ ] tsconfig.json has proper module resolution settings
- [ ] metro.config.js includes .tsx/.ts extensions
- [ ] package.json has all required camera dependencies
- [ ] No conflicting dependency versions

### **Runtime Debug Checklist**
- [ ] Metro cache cleared and server restarted
- [ ] Component can be imported in isolation
- [ ] Camera permissions work on physical device
- [ ] Basic camera functionality operational

---

## 🎯 **Success Criteria**

### **Phase 1: Import Resolution (Hours 1-2)**
- [ ] UniversalCameraScreen imports without errors
- [ ] No "Cannot read property 'default' of undefined" errors
- [ ] Component renders without crashing
- [ ] TypeScript compilation passes

### **Phase 2: Basic Functionality (Hours 3-4)**
- [ ] Camera component displays on screen
- [ ] Camera permissions request works
- [ ] Basic camera view is visible
- [ ] Component can be dismissed/closed

### **Phase 3: Full Functionality (Hours 5-6)**
- [ ] Image capture functionality works
- [ ] Gallery selection works
- [ ] Image preview and manipulation work
- [ ] Integration with soil/plant screens works

---

## ⚠️ **Escalation Path**

### **If Issue Not Resolved in 4 Hours**
1. **Document all attempted fixes** in detail
2. **Create minimal reproduction case** 
3. **Consider alternative camera implementation**
4. **Evaluate hybrid approach** (copy working components to mobile-v2)

### **If Issue Not Resolved in 8 Hours**
1. **Invoke decision record review**
2. **Consider switching to hybrid approach**
3. **Preserve current work by copying to mobile-v2**
4. **Rebuild camera integration cleanly**

---

## 📞 **Support Resources**

### **Documentation References**
- [Expo Camera Documentation](https://docs.expo.dev/versions/latest/sdk/camera/)
- [React Native Module Resolution](https://reactnative.dev/docs/typescript#module-resolution)
- [Metro Bundler Configuration](https://docs.expo.dev/guides/customizing-metro/)

### **Community Resources**
- [Expo Forums - Camera Issues](https://forums.expo.dev/c/help/camera)
- [React Native GitHub Issues](https://github.com/facebook/react-native/issues)
- [Stack Overflow - Expo Camera](https://stackoverflow.com/questions/tagged/expo-camera)

---

## 📝 **Debugging Log Template**

```
=== Camera Integration Debugging Session ===
Date: [DATE]
Start Time: [TIME]
Issue: Camera component import error

== Attempted Fixes ==
1. [TIME] - [ACTION TAKEN] - [RESULT]
2. [TIME] - [ACTION TAKEN] - [RESULT]
3. [TIME] - [ACTION TAKEN] - [RESULT]

== Resolution ==
Root Cause: [DESCRIPTION]
Solution: [DESCRIPTION]
Time to Resolution: [HOURS]
End Time: [TIME]

== Lessons Learned ==
- [LESSON 1]
- [LESSON 2]
- [PREVENTION STRATEGY]
```

---

*This debugging guide provides a systematic approach to resolving the camera integration issue while maintaining clear escalation paths if the problem proves more complex than anticipated.*
