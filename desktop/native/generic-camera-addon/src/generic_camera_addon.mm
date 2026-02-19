// native/generic-camera-addon/src/generic_camera_addon.cpp

#include <nan.h>
#include "mac/avfoundation_camera.h"

void Init(v8::Local<v8::Object> exports) {
    #ifdef __APPLE__
        AVFCamera::Init(exports);
    #endif
}

NODE_MODULE(generic_camera_addon, Init)
