#ifndef V4L2_CAMERA_H
#define V4L2_CAMERA_H

#include <nan.h>
#include <uv.h>
#include <queue>
#include <mutex>
#include <vector>
#include <string>
#include <memory>
#include <atomic>

struct AVFFrame {
    std::vector<uint8_t> data;
    uint32_t width = 0;
    uint32_t height = 0;
    uint64_t timestamp = 0;
};

struct AVFCaptureContext {
    AVFCamera* owner = nullptr;

    // V4L2 file descriptor
    int fd = -1;

    // mmap'd buffers
    std::vector<void*> buffers;
    std::vector<size_t> bufferLengths;

    // Capture thread
    uv_thread_t captureThread;
    std::atomic<bool> threadRunning;
    std::atomic<bool> threadShouldStop;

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

    // Pixel format of the device (for conversion)
    uint32_t pixelFormat = 0;

    std::string activeDeviceId;
};

class AVFCamera : public Nan::ObjectWrap {
public:
    static void Init(v8::Local<v8::Object> exports);

    void enqueueFrame(const uint8_t* pixelData, size_t byteCount,
                      uint32_t width, uint32_t height);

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

    // V4L2 helpers
    static bool convertYUYVtoRGB24(const uint8_t* yuyv, uint8_t* rgb,
                                   uint32_t width, uint32_t height);
    static bool convertMJPEGtoRGB24(const uint8_t* jpeg, size_t jpegSize,
                                    uint8_t* rgb, uint32_t width, uint32_t height);

    static Nan::Persistent<v8::Function> constructor;
    std::unique_ptr<AVFCaptureContext> context_;
};

#endif
