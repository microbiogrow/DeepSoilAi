#ifndef DSHOW_CAMERA_H
#define DSHOW_CAMERA_H

#include <nan.h>
#include <uv.h>
#include <queue>
#include <mutex>
#include <vector>
#include <string>
#include <memory>

#include <dshow.h>
#include <strmif.h>

struct AVFFrame {
    std::vector<uint8_t> data;
    uint32_t width = 0;
    uint32_t height = 0;
    uint64_t timestamp = 0;
};

struct AVFCaptureContext {
    AVFCamera* owner = nullptr;

    // DirectShow graph objects
    IGraphBuilder* graph = nullptr;
    IMediaControl* mediaControl = nullptr;
    IMediaEventEx* mediaEvent = nullptr;
    IBaseFilter* sourceFilter = nullptr;
    IBaseFilter* sampleGrabberFilter = nullptr;
    ISampleGrabber* sampleGrabber = nullptr;

    Nan::Persistent<v8::Function> frameCallback;
    uv_async_t asyncHandle;
    bool asyncInitialized = false;

    std::mutex frameMutex;
    std::queue<AVFFrame> frameQueue;
    AVFFrame latestFrame;
    bool hasLatestFrame = false;
    bool streaming = false;
    uint32_t width = 0;
    uint32_t height = 0;

    // Device info cached from enumeration
    std::string activeDeviceId;
};

class AVFCamera : public Nan::ObjectWrap {
public:
    static void Init(v8::Local<v8::Object> exports);

    void enqueueFrame(const uint8_t* pixelData, uint32_t width, uint32_t height);

private:
    explicit AVFCamera();
    ~AVFCamera();

    static void New(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void Detect(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void Open(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void Close(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void StartStream(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void StopStream(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void CaptureStill(const Nan::FunctionCallbackInfo<v8::Value>& info);

    bool openDevice(const std::string& deviceId, std::string& errorMessage);
    void cleanupSession();
    static void HandleAsync(uv_async_t* handle);

    // DirectShow helper
    static std::string BSTRToUTF8(BSTR bstr);
    static std::string GetDevicePath(IMoniker* moniker);

    static Nan::Persistent<v8::Function> constructor;
    std::unique_ptr<AVFCaptureContext> context_;
};

#endif
