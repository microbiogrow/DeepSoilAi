#include <nan.h>
#include <toupcam.h>
#include <iostream>
#include <thread>
#include <memory>

// Global camera handle and callback
HToupcam g_hcam = NULL;
Nan::Persistent<v8::Function> g_callback;
void* g_pImageData = NULL;
unsigned g_width = 0, g_height = 0;

// Event callback function - called by ToupCam SDK when image is ready
// This is called from a different thread, so we need to be very careful with V8 operations
static void __stdcall EventCallback(unsigned nEvent, void* pCallbackCtx) {
    if (TOUPCAM_EVENT_IMAGE == nEvent && !g_callback.IsEmpty()) {
        // Simple approach: just count frames for now to avoid V8 thread issues
        // We'll implement proper image passing in a thread-safe way later
        static unsigned frameCount = 0;
        frameCount++;
        
        // Just get the image info (don't pass data yet)
        ToupcamFrameInfoV4 info = { 0 };
        HRESULT hr = Toupcam_PullImageV4(g_hcam, g_pImageData, 0, 24, 0, &info);
        
        if (SUCCEEDED(hr)) {
            std::cout << "📸 Frame " << frameCount << ": " << info.v3.width << "x" << info.v3.height 
                      << ", timestamp: " << info.v3.timestamp << std::endl;
        }
        
        // TODO: Implement proper thread-safe callback mechanism
        // For now, this proves the streaming works without crashing
    }
}

// Open camera and get basic info
NAN_METHOD(OpenCamera) {
    std::cout << "🔍 ToupCam: Opening camera..." << std::endl;
    
    // Open the first available camera
    g_hcam = Toupcam_Open(NULL);
    if (NULL == g_hcam) {
        std::cout << "❌ ToupCam: No camera found or open failed" << std::endl;
        return Nan::ThrowError("No ToupCam camera found");
    }
    
    // Get camera dimensions
    HRESULT hr = Toupcam_get_Size(g_hcam, (int*)&g_width, (int*)&g_height);
    if (FAILED(hr)) {
        std::cout << "❌ ToupCam: Failed to get camera size" << std::endl;
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
        return Nan::ThrowError("Failed to get camera dimensions");
    }
    
    // Allocate image buffer (24-bit RGB)
    size_t bufferSize = TDIBWIDTHBYTES(24 * g_width) * g_height;
    g_pImageData = malloc(bufferSize);
    if (NULL == g_pImageData) {
        std::cout << "❌ ToupCam: Failed to allocate image buffer" << std::endl;
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
        return Nan::ThrowError("Failed to allocate image buffer");
    }
    
    std::cout << "✅ ToupCam: Camera opened successfully - " << g_width << "x" << g_height << std::endl;
    
    // Return camera info
    v8::Local<v8::Object> result = Nan::New<v8::Object>();
    Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New<v8::Number>(g_width));
    Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New<v8::Number>(g_height));
    Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New<v8::Boolean>(true));
    
    info.GetReturnValue().Set(result);
}

// Start live image streaming with callback
NAN_METHOD(StartStream) {
    if (NULL == g_hcam) {
        return Nan::ThrowError("Camera not opened. Call openCamera() first.");
    }
    
    if (info.Length() < 1 || !info[0]->IsFunction()) {
        return Nan::ThrowError("Callback function required");
    }
    
    // Store the callback function
    g_callback.Reset(info[0].As<v8::Function>());
    
    std::cout << "📹 ToupCam: Starting live stream..." << std::endl;
    
    // Start pull mode with our callback
    HRESULT hr = Toupcam_StartPullModeWithCallback(g_hcam, EventCallback, NULL);
    if (FAILED(hr)) {
        std::cout << "❌ ToupCam: Failed to start camera stream" << std::endl;
        return Nan::ThrowError("Failed to start camera stream");
    }
    
    std::cout << "✅ ToupCam: Live stream started successfully" << std::endl;
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(true));
}

// Stop the camera stream
NAN_METHOD(StopStream) {
    if (g_hcam) {
        std::cout << "🛑 ToupCam: Stopping stream..." << std::endl;
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
    }
    
    if (g_pImageData) {
        free(g_pImageData);
        g_pImageData = NULL;
    }
    
    // Clear the callback
    g_callback.Reset();
    
    std::cout << "✅ ToupCam: Stream stopped and resources cleaned up" << std::endl;
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(true));
}

// Get camera control values (exposure, gain, etc.)
NAN_METHOD(GetExposure) {
    if (NULL == g_hcam) {
        return Nan::ThrowError("Camera not opened");
    }
    
    unsigned exposure = 0;
    HRESULT hr = Toupcam_get_ExpoTime(g_hcam, &exposure);
    if (SUCCEEDED(hr)) {
        info.GetReturnValue().Set(Nan::New<v8::Number>(exposure));
    } else {
        return Nan::ThrowError("Failed to get exposure time");
    }
}

// Set camera exposure time (in microseconds)
NAN_METHOD(SetExposure) {
    if (NULL == g_hcam) {
        return Nan::ThrowError("Camera not opened");
    }
    
    if (info.Length() < 1 || !info[0]->IsNumber()) {
        return Nan::ThrowError("Exposure time (number) required");
    }
    
    unsigned exposure = info[0]->NumberValue(Nan::GetCurrentContext()).FromJust();
    HRESULT hr = Toupcam_put_ExpoTime(g_hcam, exposure);
    
    info.GetReturnValue().Set(Nan::New<v8::Boolean>(SUCCEEDED(hr)));
}

// Initialize the addon
NAN_MODULE_INIT(InitAll) {
    std::cout << "🚀 ToupCam Native Addon: Initializing..." << std::endl;
    
    // Export functions to JavaScript
    Nan::Set(target, Nan::New<v8::String>("openCamera").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(OpenCamera)).ToLocalChecked());
    
    Nan::Set(target, Nan::New<v8::String>("startStream").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(StartStream)).ToLocalChecked());
    
    Nan::Set(target, Nan::New<v8::String>("stopStream").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(StopStream)).ToLocalChecked());
        
    Nan::Set(target, Nan::New<v8::String>("getExposure").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(GetExposure)).ToLocalChecked());
        
    Nan::Set(target, Nan::New<v8::String>("setExposure").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(SetExposure)).ToLocalChecked());
    
    std::cout << "✅ ToupCam Native Addon: Initialized successfully" << std::endl;
}

NODE_MODULE(toupcam_addon, InitAll)
