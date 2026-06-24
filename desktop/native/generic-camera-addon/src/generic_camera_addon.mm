// native/generic-camera-addon/src/generic_camera_addon.cpp

#include <nan.h>

#if defined(__APPLE__)
  #include "mac/avfoundation_camera.h"
#elif defined(_WIN32)
  #include "win/dshow_camera.h"
#elif defined(__linux__)
  #include "linux/v4l2_camera.h"
#endif

void Init(v8::Local<v8::Object> exports) {
    #if defined(__APPLE__) || defined(_WIN32) || defined(__linux__)
        AVFCamera::Init(exports);
    #endif
}

NODE_MODULE(generic_camera_addon, Init)
