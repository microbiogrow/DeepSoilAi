#ifndef AVFOUNDATION_CAMERA_H
#define AVFOUNDATION_CAMERA_H

#include <nan.h>
#include <uv.h>
#include <queue>
#include <mutex>
#include <vector>
#include <string>
#include <memory>

#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>

@class FrameCaptureDelegate;
class AVFCamera;

struct AVFFrame {
    std::vector<uint8_t> data;
    uint32_t width = 0;
    uint32_t height = 0;
    uint64_t timestamp = 0;
};

struct AVFCaptureContext {
    AVFCamera* owner = nullptr;
    AVCaptureSession *session = nil;
    AVCaptureDevice *device = nil;
    AVCaptureDeviceInput *input = nil;
    AVCaptureVideoDataOutput *output = nil;
    FrameCaptureDelegate *delegate = nil;
    dispatch_queue_t captureQueue = nil;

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
};

class AVFCamera : public Nan::ObjectWrap {
public:
    static void Init(v8::Local<v8::Object> exports);

    void enqueueFrame(CVPixelBufferRef pixelBuffer, CMTime timestamp);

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
    static void GetExposure(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void SetExposure(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void GetGain(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void SetGain(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void GetWhiteBalance(const Nan::FunctionCallbackInfo<v8::Value>& info);
    static void SetWhiteBalance(const Nan::FunctionCallbackInfo<v8::Value>& info);

    bool openDevice(const std::string& deviceId, std::string& errorMessage);
    void cleanupSession();
    bool ensurePermission(std::string& errorMessage);
    static void HandleAsync(uv_async_t* handle);

    static Nan::Persistent<v8::Function> constructor;
    std::unique_ptr<AVFCaptureContext> context_;
};

#endif