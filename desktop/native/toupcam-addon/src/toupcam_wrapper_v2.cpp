#include <nan.h>
#include <toupcam.h>
#include <iostream>
#include <thread>
#include <queue>
#include <mutex>
#include <fstream>
#include <string>
#include <uv.h>

// Global camera handle and state
HToupcam g_hcam = NULL;
Nan::Persistent<v8::Function> g_callback;
void* g_pImageData = NULL;
int g_width = 0, g_height = 0;

// Frame data structure for thread-safe transfer
struct FrameData {
    std::vector<unsigned char> data;
    unsigned width;
    unsigned height;
    unsigned timestamp;
};

// Async handle for thread-safe callbacks
uv_async_t async_handle;
std::queue<FrameData> frame_queue;
std::mutex queue_mutex;

// Event callback function - called by ToupCam SDK when image is ready
// This is called from a different thread, so we need to be very careful with V8 operations
static void __stdcall EventCallback(unsigned nEvent, void* pCallbackCtx) {
    if (TOUPCAM_EVENT_IMAGE == nEvent) {
        ToupcamFrameInfoV4 info = { 0 };
        // rowPitch = -1 requests a tightly packed buffer (width * 3 per row).
        HRESULT hr = Toupcam_PullImageV4(g_hcam, g_pImageData, 0, 24, -1, &info);
        
        if (SUCCEEDED(hr)) {
            // Tightly packed 24-bit RGB (3 bytes per pixel, no row padding)
            size_t imageSize = static_cast<size_t>(info.v3.width) * info.v3.height * 3;
            
            // Copy image data and metadata to a new FrameData object
            FrameData frame;
            frame.width = info.v3.width;
            frame.height = info.v3.height;
            frame.timestamp = info.v3.timestamp;
            frame.data.resize(imageSize);
            memcpy(frame.data.data(), g_pImageData, imageSize);

            // Push to queue and signal Node.js main thread
            std::lock_guard<std::mutex> lock(queue_mutex);
            if (frame_queue.size() < 5) { // Limit queue size to prevent memory issues
                frame_queue.push(frame);
                uv_async_send(&async_handle); // Signal the main thread
            } else {
                std::cerr << "⚠️ Frame queue full, dropping frame." << std::endl;
            }
        }
    }
}

// Async callback (runs on Node.js main thread)
static void AsyncCallback(uv_async_t* handle) {
    Nan::HandleScope scope;
    
    std::lock_guard<std::mutex> lock(queue_mutex);
    
    while (!frame_queue.empty()) {
        FrameData frame = frame_queue.front();
        frame_queue.pop();

        if (!g_callback.IsEmpty()) {
            // Create result object with frame data
            v8::Local<v8::Object> result = Nan::New<v8::Object>();
            v8::Local<v8::Object> buffer = Nan::CopyBuffer((char*)frame.data.data(), frame.data.size()).ToLocalChecked();
            
            Nan::Set(result, Nan::New("data").ToLocalChecked(), buffer);
            Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New<v8::Number>(frame.width));
            Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New<v8::Number>(frame.height));
            Nan::Set(result, Nan::New("timestamp").ToLocalChecked(), Nan::New<v8::Number>(frame.timestamp));

            // Call JavaScript callback
            v8::Local<v8::Function> callback = Nan::New(g_callback);
            const unsigned argc = 1;
            v8::Local<v8::Value> argv[argc] = { result };
            
            Nan::MakeCallback(Nan::GetCurrentContext()->Global(), callback, argc, argv);
        }
    }
}

// Enumerate connected ToupCam cameras
NAN_METHOD(Enumerate) {
    ToupcamDeviceV2 devices[TOUPCAM_MAX];
    unsigned count = Toupcam_EnumV2(devices);

    v8::Local<v8::Array> result = Nan::New<v8::Array>(count);
    for (unsigned i = 0; i < count; ++i) {
        std::string id;
        std::string displayName;
#if defined(_WIN32)
        std::wstring wideId(devices[i].id);
        std::wstring wideName(devices[i].displayname);
        id.assign(wideId.begin(), wideId.end());
        displayName.assign(wideName.begin(), wideName.end());
#else
        id.assign(devices[i].id);
        displayName.assign(devices[i].displayname);
#endif

        v8::Local<v8::Object> device = Nan::New<v8::Object>();
        Nan::Set(device, Nan::New("id").ToLocalChecked(), Nan::New(id).ToLocalChecked());
        Nan::Set(device, Nan::New("displayname").ToLocalChecked(), Nan::New(displayName).ToLocalChecked());
        Nan::Set(result, i, device);
    }

    info.GetReturnValue().Set(result);
}

// Open camera
NAN_METHOD(OpenCamera) {
    std::cout << "🔍 Opening ToupCam camera..." << std::endl;

    const char* camId = NULL;
    if (info.Length() > 0 && info[0]->IsString()) {
        v8::String::Utf8Value utf8(info.GetIsolate(), info[0]);
        camId = *utf8;
    }

    // Open the requested camera (or the first available camera when camId is NULL)
    g_hcam = Toupcam_Open(camId);
    
    if (g_hcam == NULL) {
        std::cerr << "❌ ToupCam: Failed to open camera" << std::endl;
        v8::Local<v8::Object> result = Nan::New<v8::Object>();
        Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New(false));
        Nan::Set(result, Nan::New("error").ToLocalChecked(), Nan::New("Failed to open camera").ToLocalChecked());
        info.GetReturnValue().Set(result);
        return;
    }

    // Get camera resolution
    HRESULT hr = Toupcam_get_Size(g_hcam, &g_width, &g_height);
    if (FAILED(hr)) {
        std::cerr << "❌ ToupCam: Failed to get camera size" << std::endl;
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
        v8::Local<v8::Object> result = Nan::New<v8::Object>();
        Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New(false));
        Nan::Set(result, Nan::New("error").ToLocalChecked(), Nan::New("Failed to get camera size").ToLocalChecked());
        info.GetReturnValue().Set(result);
        return;
    }

    // Normalize the output format before allocating/streaming so the frame
    // layout is identical on macOS, Windows and Linux:
    //   RGB24 pixel order, RGB byte order, top-down rows.
    HRESULT optRgb = Toupcam_put_Option(g_hcam, TOUPCAM_OPTION_RGB, 0);
    HRESULT optByteOrder = Toupcam_put_Option(g_hcam, TOUPCAM_OPTION_BYTEORDER, 0);
    HRESULT optUpsideDown = Toupcam_put_Option(g_hcam, TOUPCAM_OPTION_UPSIDE_DOWN, 0);
    std::cout << "🔧 ToupCam options: rgb=" << (long)optRgb
              << " byteorder=" << (long)optByteOrder
              << " upsidedown=" << (long)optUpsideDown << std::endl;

    // Allocate image buffer (tightly packed 24-bit RGB)
    size_t imageSize = static_cast<size_t>(g_width) * g_height * 3;
    g_pImageData = malloc(imageSize);
    
    if (g_pImageData == NULL) {
        std::cerr << "❌ ToupCam: Failed to allocate image buffer" << std::endl;
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
        v8::Local<v8::Object> result = Nan::New<v8::Object>();
        Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New(false));
        Nan::Set(result, Nan::New("error").ToLocalChecked(), Nan::New("Failed to allocate image buffer").ToLocalChecked());
        info.GetReturnValue().Set(result);
        return;
    }

    std::cout << "✅ ToupCam: Camera opened successfully - " << g_width << "x" << g_height << std::endl;
    
    v8::Local<v8::Object> result = Nan::New<v8::Object>();
    Nan::Set(result, Nan::New("success").ToLocalChecked(), Nan::New(true));
    Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New<v8::Number>(g_width));
    Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New<v8::Number>(g_height));
    
    info.GetReturnValue().Set(result);
}

// Start streaming
NAN_METHOD(StartStream) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    if (info.Length() < 1 || !info[0]->IsFunction()) {
        Nan::ThrowError("Callback function required");
        return;
    }

    // Store the callback
    g_callback.Reset(info[0].As<v8::Function>());

    std::cout << "📹 ToupCam: Starting live stream with thread-safe callbacks..." << std::endl;

    // Start pull mode with callback
    HRESULT hr = Toupcam_StartPullModeWithCallback(g_hcam, EventCallback, NULL);
    
    if (FAILED(hr)) {
        std::cerr << "❌ ToupCam: Failed to start stream" << std::endl;
        Nan::ThrowError("Failed to start stream");
        return;
    }

    std::cout << "✅ ToupCam: Live stream started successfully" << std::endl;
    info.GetReturnValue().Set(Nan::New(true));
}

// Stop streaming and close camera
NAN_METHOD(StopStream) {
    std::cout << "🛑 ToupCam: Stopping stream..." << std::endl;
    
    if (g_hcam != NULL) {
        Toupcam_Stop(g_hcam);
        Toupcam_Close(g_hcam);
        g_hcam = NULL;
    }

    if (g_pImageData != NULL) {
        free(g_pImageData);
        g_pImageData = NULL;
    }

    // Clear callback
    g_callback.Reset();
    
    // Clear frame queue
    std::lock_guard<std::mutex> lock(queue_mutex);
    while (!frame_queue.empty()) {
        frame_queue.pop();
    }

    std::cout << "✅ ToupCam: Stream stopped and resources cleaned up" << std::endl;
    info.GetReturnValue().Set(Nan::New(true));
}

// Get exposure time
NAN_METHOD(GetExposure) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    unsigned exposureTime = 0;
    HRESULT hr = Toupcam_get_ExpoTime(g_hcam, &exposureTime);
    
    if (FAILED(hr)) {
        Nan::ThrowError("Failed to get exposure time");
        return;
    }

    info.GetReturnValue().Set(Nan::New<v8::Number>(exposureTime));
}

// Set exposure time
NAN_METHOD(SetExposure) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    if (info.Length() < 1 || !info[0]->IsNumber()) {
        Nan::ThrowError("Exposure time (number) required");
        return;
    }

    unsigned exposureTime = Nan::To<uint32_t>(info[0]).FromJust();
    HRESULT hr = Toupcam_put_ExpoTime(g_hcam, exposureTime);
    
    if (FAILED(hr)) {
        info.GetReturnValue().Set(Nan::New(false));
        return;
    }

    info.GetReturnValue().Set(Nan::New(true));
}

// Capture high-resolution still image using Toupcam_Snap
NAN_METHOD(CaptureStillImage) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    // Use highest resolution for still capture (typically index 0)
    HRESULT hr = Toupcam_Snap(g_hcam, 0);
    
    if (FAILED(hr)) {
        std::cerr << "❌ ToupCam: Failed to capture still image" << std::endl;
        info.GetReturnValue().Set(Nan::New(false));
        return;
    }

    std::cout << "📸 ToupCam: Still image capture initiated" << std::endl;
    info.GetReturnValue().Set(Nan::New(true));
}

// Get still resolution information
NAN_METHOD(GetStillResolution) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    int width, height;
    HRESULT hr = Toupcam_get_StillResolution(g_hcam, 0, &width, &height);
    
    if (FAILED(hr)) {
        Nan::ThrowError("Failed to get still resolution");
        return;
    }

    v8::Local<v8::Object> result = Nan::New<v8::Object>();
    Nan::Set(result, Nan::New("width").ToLocalChecked(), Nan::New<v8::Number>(width));
    Nan::Set(result, Nan::New("height").ToLocalChecked(), Nan::New<v8::Number>(height));
    
    info.GetReturnValue().Set(result);
}

// Get number of available still resolutions
NAN_METHOD(GetStillResolutionCount) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    HRESULT count = Toupcam_get_StillResolutionNumber(g_hcam);
    
    if (FAILED(count)) {
        Nan::ThrowError("Failed to get still resolution count");
        return;
    }

    info.GetReturnValue().Set(Nan::New<v8::Number>(count));
}

// Save current frame data to file (for video recording)
NAN_METHOD(SaveCurrentFrame) {
    if (g_hcam == NULL) {
        Nan::ThrowError("Camera not opened");
        return;
    }

    if (info.Length() < 1 || !info[0]->IsString()) {
        Nan::ThrowError("File path (string) required");
        return;
    }

    // Get the latest frame from our current frame data
    std::lock_guard<std::mutex> lock(queue_mutex);
    
    if (g_pImageData == nullptr || g_width == 0 || g_height == 0) {
        Nan::ThrowError("No frame data available");
        return;
    }

    // Convert V8 string to std::string
    v8::String::Utf8Value utf8_value(info.GetIsolate(), info[0]);
    std::string filePath(*utf8_value);

    try {
        // Tightly packed 24-bit RGB frame
        size_t imageSize = static_cast<size_t>(g_width) * g_height * 3;
        
        // Write raw frame data to file (can be converted to various formats later)
        std::ofstream file(filePath, std::ios::binary);
        if (!file.is_open()) {
            Nan::ThrowError("Failed to open file for writing");
            return;
        }
        
        file.write(static_cast<const char*>(g_pImageData), imageSize);
        file.close();
        
        std::cout << "💾 ToupCam: Frame saved to " << filePath << " (" << imageSize << " bytes)" << std::endl;
        info.GetReturnValue().Set(Nan::New(true));
        
    } catch (const std::exception& e) {
        std::string errorMsg = "Failed to save frame: ";
        errorMsg += e.what();
        Nan::ThrowError(errorMsg.c_str());
    }
}

// Module initialization
NAN_MODULE_INIT(InitAll) {
    std::cout << "🚀 ToupCam Native Addon V2: Initializing with thread-safe streaming..." << std::endl;
    
    // Initialize async handle for thread-safe callbacks
    uv_async_init(uv_default_loop(), &async_handle, AsyncCallback);
    
    // Export functions
    Nan::Set(target, Nan::New("enumerate").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(Enumerate)).ToLocalChecked());

    Nan::Set(target, Nan::New("openCamera").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(OpenCamera)).ToLocalChecked());
    
    Nan::Set(target, Nan::New("startStream").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(StartStream)).ToLocalChecked());
    
    Nan::Set(target, Nan::New("stopStream").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(StopStream)).ToLocalChecked());
    
    Nan::Set(target, Nan::New("getExposure").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(GetExposure)).ToLocalChecked());
    
    Nan::Set(target, Nan::New("setExposure").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(SetExposure)).ToLocalChecked());
    
    // Capture functions
    Nan::Set(target, Nan::New("captureStillImage").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(CaptureStillImage)).ToLocalChecked());
        
    Nan::Set(target, Nan::New("getStillResolution").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(GetStillResolution)).ToLocalChecked());
        
    Nan::Set(target, Nan::New("getStillResolutionCount").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(GetStillResolutionCount)).ToLocalChecked());
        
    Nan::Set(target, Nan::New("saveCurrentFrame").ToLocalChecked(),
        Nan::GetFunction(Nan::New<v8::FunctionTemplate>(SaveCurrentFrame)).ToLocalChecked());
    
    std::cout << "✅ ToupCam Native Addon V2: Initialized successfully with capture functions" << std::endl;
}

NODE_MODULE(toupcam_addon, InitAll)
